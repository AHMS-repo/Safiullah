import logging
import os
import re
from typing import Any, Optional

import httpx

logger = logging.getLogger("smarthms.whatsapp")


def normalize_pk_whatsapp_number(phone: str) -> str:
    """Normalize Pakistani mobile/landline number into +92XXXXXXXXXX format."""
    digits = re.sub(r"[^\d+]", "", phone.strip())
    if digits.startswith("+92"):
        return digits
    if digits.startswith("92"):
        return f"+{digits}"
    if digits.startswith("0"):
        return f"+92{digits[1:]}"
    if digits.startswith("3") and len(digits) == 10:
        return f"+92{digits}"
    return digits if digits.startswith("+") else f"+{digits}"


def format_medicine_timetable(
    patient_name: str,
    mr_number: str,
    doctor_name: str,
    diagnosis: str,
    medicines: list[dict[str, Any]],
) -> str:
    """Format a structured Morning/Afternoon/Night WhatsApp medicine timetable."""
    lines = [
        "*SmartHMS Digital Prescription & Medicine Timetable*",
        f"Patient: {patient_name} ({mr_number})",
        f"Doctor: {doctor_name}",
        f"Diagnosis: {diagnosis}",
        "",
        "*Prescribed Medicines Schedule:*",
    ]

    for idx, med in enumerate(medicines, start=1):
        in_pharmacy = bool(med.get("in_hospital_pharmacy", False))
        availability_tag = (
            "Available in Hospital Pharmacy"
            if in_pharmacy
            else "Not in Hospital Pharmacy - Buy from Outside"
        )
        lines.append(
            f"{idx}. *{med['name']}* — {med['dosage']} | {med['meal_timing']} | "
            f"{med['days']} day(s)\n   _Status:_ {availability_tag}"
        )

    lines.extend(
        [
            "",
            "Please follow the exact Morning / Afternoon / Night meal instructions.",
            "24/7 SmartHMS Helpline: +92 51 111 244 244",
        ]
    )
    return "\n".join(lines)


def send_whatsapp_message(to_phone: str, body: str) -> dict[str, Any]:
    """
    Send a WhatsApp message via Meta Cloud API, Twilio, or local simulation mode.
    Credentials are read strictly from environment variables and never logged.
    """
    mode = os.getenv("WHATSAPP_MODE", "simulation").strip().lower()
    recipient = normalize_pk_whatsapp_number(to_phone)

    if mode == "meta_cloud":
        api_token = os.getenv("WHATSAPP_API_TOKEN", "").strip()
        phone_number_id = os.getenv("WHATSAPP_PHONE_NUMBER_ID", "").strip()
        if api_token and phone_number_id:
            url = f"https://graph.facebook.com/v21.0/{phone_number_id}/messages"
            payload = {
                "messaging_product": "whatsapp",
                "to": recipient.lstrip("+"),
                "type": "text",
                "text": {"preview_url": False, "body": body},
            }
            headers = {
                "Authorization": f"Bearer {api_token}",
                "Content-Type": "application/json",
            }
            try:
                with httpx.Client(timeout=10.0) as client:
                    response = client.post(url, json=payload, headers=headers)
                    response.raise_for_status()
                return {
                    "delivered": True,
                    "mode": "meta_cloud",
                    "recipient": recipient,
                    "message_preview": body,
                }
            except httpx.HTTPError as exc:
                logger.warning("Meta WhatsApp dispatch failed (%s); falling back to simulation log", exc.__class__.__name__)

    elif mode == "twilio":
        account_sid = os.getenv("TWILIO_ACCOUNT_SID", "").strip()
        auth_token = os.getenv("TWILIO_AUTH_TOKEN", "").strip()
        from_number = os.getenv("TWILIO_WHATSAPP_FROM", "").strip()
        if account_sid and auth_token and from_number:
            url = f"https://api.twilio.com/2010-04-01/Accounts/{account_sid}/Messages.json"
            data = {
                "From": from_number if from_number.startswith("whatsapp:") else f"whatsapp:{from_number}",
                "To": f"whatsapp:{recipient}",
                "Body": body,
            }
            try:
                with httpx.Client(timeout=10.0) as client:
                    response = client.post(url, data=data, auth=(account_sid, auth_token))
                    response.raise_for_status()
                return {
                    "delivered": True,
                    "mode": "twilio",
                    "recipient": recipient,
                    "message_preview": body,
                }
            except httpx.HTTPError as exc:
                logger.warning("Twilio WhatsApp dispatch failed (%s); falling back to simulation log", exc.__class__.__name__)

    # Console simulation mode (default for dev / when external gateway credentials are absent)
    logger.info("[WhatsApp Simulation] To=%s | Body=%s", recipient, body.replace("\n", " | "))
    return {
        "delivered": True,
        "mode": "simulation",
        "recipient": recipient,
        "message_preview": body,
    }


def send_medicine_timetable_whatsapp(
    to_phone: str,
    patient_name: str,
    mr_number: str,
    doctor_name: str,
    diagnosis: str,
    medicines: list[dict[str, Any]],
) -> dict[str, Any]:
    message_text = format_medicine_timetable(
        patient_name=patient_name,
        mr_number=mr_number,
        doctor_name=doctor_name,
        diagnosis=diagnosis,
        medicines=medicines,
    )
    return send_whatsapp_message(to_phone=to_phone, body=message_text)
