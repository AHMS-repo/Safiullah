import logging
import os
from datetime import date
from typing import Any, Optional

logger = logging.getLogger("smarthms.ai_agents")


def _call_gemini(prompt: str) -> Optional[str]:
    """Invoke Gemini API if GEMINI_API_KEY is configured; otherwise return None for template fallback."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None

    try:
        from google import genai  # type: ignore

        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
        )
        text = getattr(response, "text", None)
        if isinstance(text, str) and text.strip():
            return text.strip()
    except Exception as exc:
        logger.warning("Gemini API unavailable (%s); using bilingual fallback template", exc.__class__.__name__)
    return None


def generate_doctor_leave_message(
    doctor_name: str,
    department: str,
    reason: Optional[str],
    reschedule_date: Optional[date],
    patient_name: str,
    token_number: int,
) -> str:
    """
    AI Agent 1: Doctor Leave / Delay Notifier.
    Drafts a polite bilingual English + Roman Urdu apology and reschedule alert.
    """
    reschedule_label = (
        reschedule_date.strftime("%d %b %Y")
        if reschedule_date is not None
        else "the next available OPD slot"
    )
    reason_text = reason or "an urgent clinical schedule change"

    prompt = (
        "You are a courteous Pakistani tertiary-care hospital patient coordinator for SmartHMS. "
        "Write a short, respectful WhatsApp message in English followed by a brief Roman Urdu summary "
        "(max 5 lines total, no markdown code blocks). "
        f"Inform patient {patient_name} (Token #{token_number}) that {doctor_name} ({department}) "
        f"is unavailable today due to {reason_text}. "
        f"Their priority token will be accommodated on {reschedule_label}, or they may call 051-111-244-244."
    )

    ai_text = _call_gemini(prompt)
    if ai_text:
        return ai_text

    return (
        f"Dear {patient_name}, we sincerely apologize: {doctor_name} ({department}) is on urgent leave today "
        f"due to {reason_text}. Your Token #{token_number} has been prioritized for {reschedule_label}. "
        f"Muaziz mareez, {doctor_name} aaj clinic mein mojood nahi hain; aapka token #{token_number} "
        f"{reschedule_label} par shift kar diya gaya hai. Helpline: +92 51 111 244 244."
    )


def generate_busy_assistant_reply(
    doctor_name: str,
    department: str,
    assistant_name: str,
    current_token: Optional[int],
    consultation_fee: Any,
    machines: list[dict[str, Any]],
    incoming_message: str,
) -> str:
    """
    AI Agent 2: Busy-Assistant Auto-Responder.
    Checks live OPD token, consultation fee, and diagnostic machine fees when assistant is busy.
    """
    token_status = (
        f"Token #{current_token} is currently inside the consultation room"
        if current_token is not None
        else "the OPD queue is starting shortly (next token #1)"
    )
    fee_str = f"PKR {float(consultation_fee):,.0f}"

    machine_lines = []
    for m in machines[:5]:
        avail_label = "Available" if m.get("is_available", True) else "Under Maintenance"
        machine_lines.append(
            f"{m['machine_name']} (Room {m['room_no']}): PKR {float(m['fee']):,.0f} [{avail_label}]"
        )
    machines_summary = "; ".join(machine_lines) if machine_lines else "Standard diagnostic services available at reception"

    prompt = (
        "You are the SmartHMS AI Clinic Desk responder replying on behalf of a busy doctor's assistant. "
        "Keep the reply concise, polite, and factual in English + brief Roman Urdu. Do not invent facts. "
        f"Doctor: {doctor_name} ({department}). Assistant: {assistant_name} (currently busy with OPD patients). "
        f"Live Queue Status: {token_status}. Consultation Fee: {fee_str}. "
        f"Diagnostic Machines & Fees: {machines_summary}. "
        f"Patient inquiry: \"{incoming_message}\". "
        "Answer their question clearly using only the data above."
    )

    ai_text = _call_gemini(prompt)
    if ai_text:
        return ai_text

    return (
        f"Assalam-o-Alaikum! {assistant_name} (Assistant to {doctor_name}, {department}) is currently busy "
        f"with OPD patients. Live Queue Update: {token_status}. "
        f"Consultation Fee: {fee_str}. "
        f"Diagnostic Tests: {machines_summary}. "
        "Mazeed madad ke liye hospital reception desk (051-111-244-244) par rabta karein."
    )
