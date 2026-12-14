from datetime import date
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_doctor, require_role
from app.database import get_db
from app.models import (
    Appointment,
    DiagnosticMachine,
    Doctor,
    DoctorAssistant,
    Patient,
    PharmacyInventory,
    Prescription,
    User,
)
from app.schemas import AssistantWebhookRequest, DoctorLeaveRequest, PrescribeRequest
from app.services.ai_agents import (
    generate_busy_assistant_reply,
    generate_doctor_leave_message,
)
from app.services.whatsapp import send_medicine_timetable_whatsapp, send_whatsapp_message

router = APIRouter(prefix="/api", tags=["Doctors & AI Agents"])


def _build_specialization_templates(department: str, specialization: str) -> dict[str, Any]:
    """Return specialization-tailored clinical quick tests, machines, and diagnoses."""
    combined = f"{department} {specialization}".lower()

    if "cardio" in combined:
        return {
            "profile_key": "Cardiology",
            "quick_tests": ["ECG", "Echocardiography", "Troponin-I", "Lipid Profile"],
            "primary_machines": ["ECG", "CT Angiography"],
            "quick_diagnoses": ["Hypertension", "Angina", "Acute Myocardial Infarction"],
        }
    if "ortho" in combined:
        return {
            "profile_key": "Orthopedics",
            "quick_tests": ["Digital X-Ray", "MRI Spine", "Vitamin D3", "Calcium"],
            "primary_machines": ["X-Ray", "MRI"],
            "quick_diagnoses": ["Hairline Fracture", "Osteoarthritis", "Lumbar Disc Slip"],
        }
    if "pediatr" in combined or "paediatr" in combined or "neonat" in combined:
        return {
            "profile_key": "Pediatrics",
            "quick_tests": ["CBC", "Blood Sugar", "Chest X-Ray"],
            "primary_machines": ["X-Ray", "Ultrasound"],
            "quick_diagnoses": ["Seasonal Viral Fever", "Pediatric Asthma", "Dehydration"],
        }
    return {
        "profile_key": "General Medicine",
        "quick_tests": ["CBC", "LFT", "RFT", "HbA1c"],
        "primary_machines": ["Ultrasound", "X-Ray"],
        "quick_diagnoses": ["Typhoid Fever", "Dengue Fever", "Type 2 Diabetes"],
    }


@router.get("/doctor/my-dashboard")
def get_my_doctor_dashboard(
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Strictly isolated dashboard for the authenticated doctor only."""
    doctor = (
        db.query(Doctor)
        .options(joinedload(Doctor.user), joinedload(Doctor.assistants))
        .filter(Doctor.id == current_doctor.id)
        .first()
    )
    if doctor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Doctor not found")

    assistant = doctor.assistants[0] if doctor.assistants else None
    today = date.today()
    today_appointments = (
        db.query(Appointment)
        .filter(
            Appointment.doctor_id == doctor.id,
            Appointment.appointment_date == today,
        )
        .order_by(Appointment.token_number.asc(), Appointment.booked_at.asc())
        .all()
    )

    waiting_count = sum(1 for a in today_appointments if a.status == "waiting")
    completed_count = sum(1 for a in today_appointments if a.status == "completed")
    in_progress_token = next(
        (a.token_number for a in today_appointments if a.status == "in_progress"),
        None,
    )

    templates = _build_specialization_templates(doctor.department, doctor.specialization)

    return {
        "doctor_id": doctor.id,
        "name": doctor.user.name if doctor.user else "Doctor",
        "department": doctor.department,
        "specialization": doctor.specialization,
        "consultation_fee": float(doctor.consultation_fee),
        "available_days": doctor.available_days,
        "timings": doctor.timings,
        "is_on_leave": doctor.is_on_leave,
        "assistant": (
            {
                "name": assistant.name,
                "phone": assistant.phone,
                "shift_timings": assistant.shift_timings,
                "is_busy": assistant.is_busy,
            }
            if assistant is not None
            else None
        ),
        "today_queue_summary": {
            "appointment_date": today.isoformat(),
            "total_today": len(today_appointments),
            "waiting_count": waiting_count,
            "completed_count": completed_count,
            "in_progress_token": in_progress_token,
        },
        "clinical_templates": templates,
    }


@router.get("/doctor/queue")
def get_my_doctor_queue(
    appointment_date: Optional[date] = Query(default=None),
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Strictly isolated OPD queue filtered by authenticated doctor_id == current_doctor.id."""
    target_date = appointment_date or date.today()
    rows = (
        db.query(Appointment)
        .options(joinedload(Appointment.patient).joinedload(Patient.user))
        .filter(
            Appointment.doctor_id == current_doctor.id,
            Appointment.appointment_date == target_date,
        )
        .order_by(Appointment.token_number.asc(), Appointment.booked_at.asc())
        .all()
    )

    current_token = next((r.token_number for r in rows if r.status == "in_progress"), None)
    return {
        "doctor_id": current_doctor.id,
        "department": current_doctor.department,
        "specialization": current_doctor.specialization,
        "appointment_date": target_date.isoformat(),
        "current_token": current_token,
        "total_tokens": len(rows),
        "queue": [
            {
                "appointment_id": r.id,
                "token_number": r.token_number,
                "patient_id": r.patient_id,
                "mr_number": r.patient.mr_number if r.patient else None,
                "patient_name": r.patient.user.name if r.patient and r.patient.user else "Patient",
                "booking_type": r.booking_type,
                "booked_at": r.booked_at.isoformat(),
                "status": r.status,
            }
            for r in rows
        ],
    }


@router.get("/doctors")
def list_doctors(db: Session = Depends(get_db)) -> dict[str, Any]:
    doctors = (
        db.query(Doctor)
        .options(joinedload(Doctor.user), joinedload(Doctor.assistants))
        .order_by(Doctor.id.asc())
        .all()
    )
    items = []
    for doc in doctors:
        assistant = doc.assistants[0] if doc.assistants else None
        items.append(
            {
                "id": doc.id,
                "name": doc.user.name if doc.user else "Doctor",
                "department": doc.department,
                "specialization": doc.specialization,
                "consultation_fee": float(doc.consultation_fee),
                "available_days": doc.available_days,
                "timings": doc.timings,
                "is_on_leave": doc.is_on_leave,
                "assistant": (
                    {
                        "id": assistant.id,
                        "name": assistant.name,
                        "phone": assistant.phone,
                        "shift_timings": assistant.shift_timings,
                        "is_busy": assistant.is_busy,
                    }
                    if assistant
                    else None
                ),
            }
        )
    return {"doctors": items}


@router.post("/doctor/prescribe", status_code=status.HTTP_201_CREATED)
def prescribe_and_notify(
    payload: PrescribeRequest,
    current_user: User = Depends(require_role("doctor", "admin")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    appointment = (
        db.query(Appointment)
        .options(
            joinedload(Appointment.patient).joinedload(Patient.user),
            joinedload(Appointment.doctor).joinedload(Doctor.user),
        )
        .filter(Appointment.id == payload.appointment_id)
        .first()
    )
    if appointment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found",
        )

    if current_user.role == "doctor":
        doc = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
        if doc is None or appointment.doctor_id != doc.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Doctors may only prescribe for their own appointments",
            )

    inventory_items = db.query(PharmacyInventory).all()
    enriched_medicines: list[dict[str, Any]] = []

    for med in payload.medicines:
        search_key = med.name.strip().lower()
        matched = next(
            (
                inv
                for inv in inventory_items
                if search_key in inv.medicine_name.lower()
                or search_key in inv.generic_name.lower()
                or inv.medicine_name.lower() in search_key
            ),
            None,
        )
        in_hospital = bool(matched is not None and matched.in_stock and matched.stock_quantity > 0)
        enriched_medicines.append(
            {
                "name": med.name,
                "dosage": med.dosage,
                "meal_timing": med.meal_timing,
                "days": med.days,
                "in_hospital_pharmacy": in_hospital,
                "pharmacy_status": (
                    "Available in Hospital Pharmacy"
                    if in_hospital
                    else "Not in Hospital Pharmacy - Buy from Outside"
                ),
                "unit_price": float(matched.unit_price) if in_hospital and matched else None,
            }
        )

    patient_user = appointment.patient.user if appointment.patient else None
    doctor_user = appointment.doctor.user if appointment.doctor else None
    patient_phone = patient_user.phone if patient_user else ""
    patient_name = patient_user.name if patient_user else "Patient"
    mr_number = appointment.patient.mr_number if appointment.patient else "MR-0000"
    doctor_name = doctor_user.name if doctor_user else "Doctor"

    wa_dispatch: dict[str, Any] = {"delivered": False, "mode": "skipped"}
    if patient_phone:
        wa_dispatch = send_medicine_timetable_whatsapp(
            to_phone=patient_phone,
            patient_name=patient_name,
            mr_number=mr_number,
            doctor_name=doctor_name,
            diagnosis=payload.diagnosis,
            medicines=enriched_medicines,
        )

    prescription = Prescription(
        appointment_id=appointment.id,
        diagnosis=payload.diagnosis,
        medicines_json=enriched_medicines,
        whatsapp_sent=bool(wa_dispatch.get("delivered", False)),
    )
    db.add(prescription)
    db.commit()
    db.refresh(prescription)

    return {
        "prescription_id": prescription.id,
        "appointment_id": appointment.id,
        "patient_name": patient_name,
        "mr_number": mr_number,
        "diagnosis": prescription.diagnosis,
        "medicines": enriched_medicines,
        "whatsapp_sent": prescription.whatsapp_sent,
        "whatsapp_dispatch": wa_dispatch,
    }


@router.post("/ai/doctor-leave/{doctor_id}")
def trigger_doctor_leave_agent(
    doctor_id: int,
    payload: DoctorLeaveRequest,
    current_user: User = Depends(require_role("doctor", "admin")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    doctor = (
        db.query(Doctor)
        .options(joinedload(Doctor.user))
        .filter(Doctor.id == doctor_id)
        .first()
    )
    if doctor is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor not found",
        )

    if current_user.role == "doctor" and doctor.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Doctors may only mark leave for their own profile",
        )

    doctor.is_on_leave = True
    db.add(doctor)

    today = date.today()
    booked_today = (
        db.query(Appointment)
        .options(joinedload(Appointment.patient).joinedload(Patient.user))
        .filter(
            Appointment.doctor_id == doctor.id,
            Appointment.appointment_date == today,
            Appointment.status.in_(["waiting", "in_progress"]),
        )
        .order_by(Appointment.token_number.asc())
        .all()
    )

    doctor_name = doctor.user.name if doctor.user else "Doctor"
    notifications = []
    for appt in booked_today:
        patient_user = appt.patient.user if appt.patient else None
        if patient_user is None:
            continue
        msg = generate_doctor_leave_message(
            doctor_name=doctor_name,
            department=doctor.department,
            reason=payload.reason,
            reschedule_date=payload.reschedule_date,
            patient_name=patient_user.name,
            token_number=appt.token_number,
        )
        wa_result = send_whatsapp_message(to_phone=patient_user.phone, body=msg)
        notifications.append(
            {
                "appointment_id": appt.id,
                "token_number": appt.token_number,
                "patient_name": patient_user.name,
                "mr_number": appt.patient.mr_number if appt.patient else None,
                "delivered": wa_result.get("delivered", False),
                "message": msg,
            }
        )

    db.commit()

    return {
        "doctor_id": doctor.id,
        "doctor_name": doctor_name,
        "is_on_leave": doctor.is_on_leave,
        "notified_count": len(notifications),
        "notifications": notifications,
    }


@router.post("/ai/assistant-webhook")
def busy_assistant_auto_responder(
    payload: AssistantWebhookRequest,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    doctor = (
        db.query(Doctor)
        .options(joinedload(Doctor.user), joinedload(Doctor.assistants))
        .filter(Doctor.id == payload.doctor_id)
        .first()
    )
    if doctor is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor not found",
        )

    assistant = (
        db.query(DoctorAssistant)
        .filter(DoctorAssistant.doctor_id == doctor.id)
        .order_by(DoctorAssistant.id.asc())
        .first()
    )
    if assistant is None or not assistant.is_busy:
        return {
            "auto_replied": False,
            "assistant_busy": False,
            "assistant_name": assistant.name if assistant else None,
            "message": "Doctor assistant is available to respond directly.",
        }

    today = date.today()
    in_progress_appt = (
        db.query(Appointment)
        .filter(
            Appointment.doctor_id == doctor.id,
            Appointment.appointment_date == today,
            Appointment.status == "in_progress",
        )
        .first()
    )
    current_token = in_progress_appt.token_number if in_progress_appt else None

    machines = db.query(DiagnosticMachine).order_by(DiagnosticMachine.id.asc()).all()
    machine_list = [
        {
            "machine_name": m.machine_name,
            "room_no": m.room_no,
            "fee": float(m.fee),
            "is_available": m.is_available,
        }
        for m in machines
    ]

    reply_text = generate_busy_assistant_reply(
        doctor_name=doctor.user.name if doctor.user else "Doctor",
        department=doctor.department,
        assistant_name=assistant.name,
        current_token=current_token,
        consultation_fee=doctor.consultation_fee,
        machines=machine_list,
        incoming_message=payload.incoming_message,
    )
    wa_dispatch = send_whatsapp_message(to_phone=payload.patient_phone, body=reply_text)

    return {
        "auto_replied": True,
        "assistant_busy": True,
        "assistant_name": assistant.name,
        "current_token": current_token,
        "consultation_fee": float(doctor.consultation_fee),
        "reply_text": reply_text,
        "whatsapp_dispatch": wa_dispatch,
    }
