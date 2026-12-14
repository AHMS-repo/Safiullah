from datetime import date
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_role
from app.database import get_db
from app.models import Appointment, Doctor, Patient, User
from app.schemas import BookAppointmentRequest

router = APIRouter(prefix="/api/appointments", tags=["Appointments & OPD Queue"])


@router.post("/book", status_code=status.HTTP_201_CREATED)
def book_appointment(
    payload: BookAppointmentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    # Lock doctor row to serialize token assignment for (doctor_id, appointment_date)
    doctor = (
        db.query(Doctor)
        .options(joinedload(Doctor.user))
        .filter(Doctor.id == payload.doctor_id)
        .with_for_update()
        .first()
    )
    if doctor is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Selected doctor was not found",
        )
    if doctor.is_on_leave:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Selected doctor is currently marked on leave",
        )

    # Resolve target patient securely (patients may only book for themselves)
    if current_user.role == "patient":
        patient = (
            db.query(Patient)
            .options(joinedload(Patient.user))
            .filter(Patient.user_id == current_user.id)
            .first()
        )
        if patient is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Patient profile not found for this account",
            )
    else:
        if payload.patient_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="patient_id is required when staff books an appointment",
            )
        patient = (
            db.query(Patient)
            .options(joinedload(Patient.user))
            .filter(Patient.id == payload.patient_id)
            .first()
        )
        if patient is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Target patient was not found",
            )

    # Strict FCFS token assignment ordered chronologically by booked_at (walk-ins never skip online)
    max_token = (
        db.query(func.coalesce(func.max(Appointment.token_number), 0))
        .filter(
            Appointment.doctor_id == doctor.id,
            Appointment.appointment_date == payload.appointment_date,
        )
        .scalar()
    )
    next_token = int(max_token or 0) + 1

    appointment = Appointment(
        patient_id=patient.id,
        doctor_id=doctor.id,
        appointment_date=payload.appointment_date,
        booking_type=payload.booking_type,
        token_number=next_token,
        status="waiting",
    )
    db.add(appointment)
    db.commit()
    db.refresh(appointment)

    return {
        "id": appointment.id,
        "patient_id": appointment.patient_id,
        "patient_name": patient.user.name if patient.user else "Patient",
        "mr_number": patient.mr_number,
        "doctor_id": doctor.id,
        "doctor_name": doctor.user.name if doctor.user else "Doctor",
        "department": doctor.department,
        "appointment_date": appointment.appointment_date.isoformat(),
        "booking_type": appointment.booking_type,
        "booked_at": appointment.booked_at.isoformat(),
        "token_number": appointment.token_number,
        "status": appointment.status,
    }


@router.get("/queue/{doctor_id}")
def get_live_queue(
    doctor_id: int,
    appointment_date: Optional[date] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    target_date = appointment_date or date.today()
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

    rows = (
        db.query(Appointment)
        .options(joinedload(Appointment.patient).joinedload(Patient.user))
        .filter(
            Appointment.doctor_id == doctor_id,
            Appointment.appointment_date == target_date,
        )
        .order_by(Appointment.token_number.asc(), Appointment.booked_at.asc())
        .all()
    )

    current_token = next((r.token_number for r in rows if r.status == "in_progress"), None)
    queue_items = [
        {
            "appointment_id": r.id,
            "token_number": r.token_number,
            "patient_id": r.patient_id,
            "patient_name": r.patient.user.name if r.patient and r.patient.user else "Patient",
            "mr_number": r.patient.mr_number if r.patient else None,
            "booking_type": r.booking_type,
            "booked_at": r.booked_at.isoformat(),
            "status": r.status,
        }
        for r in rows
    ]

    return {
        "doctor_id": doctor.id,
        "doctor_name": doctor.user.name if doctor.user else "Doctor",
        "department": doctor.department,
        "is_on_leave": doctor.is_on_leave,
        "appointment_date": target_date.isoformat(),
        "current_token": current_token,
        "total_tokens": len(queue_items),
        "queue": queue_items,
    }


@router.patch("/{appointment_id}/next")
def advance_queue_token(
    appointment_id: int,
    current_user: User = Depends(require_role("doctor", "receptionist", "admin")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    target = (
        db.query(Appointment)
        .filter(Appointment.id == appointment_id)
        .with_for_update()
        .first()
    )
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found",
        )

    if current_user.role == "doctor":
        doc = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
        if doc is None or target.doctor_id != doc.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Doctors may only advance tokens in their own OPD queue",
            )

    # Complete any currently active consultation in this doctor's same-day queue
    active_rows = (
        db.query(Appointment)
        .filter(
            Appointment.doctor_id == target.doctor_id,
            Appointment.appointment_date == target.appointment_date,
            Appointment.status == "in_progress",
        )
        .all()
    )
    for active in active_rows:
        active.status = "completed"
        db.add(active)

    # If target was waiting, promote it; if target was just completed, auto-promote next waiting token
    promoted = None
    if target.status == "waiting":
        target.status = "in_progress"
        db.add(target)
        promoted = target
    else:
        next_waiting = (
            db.query(Appointment)
            .filter(
                Appointment.doctor_id == target.doctor_id,
                Appointment.appointment_date == target.appointment_date,
                Appointment.status == "waiting",
            )
            .order_by(Appointment.token_number.asc(), Appointment.booked_at.asc())
            .first()
        )
        if next_waiting is not None:
            next_waiting.status = "in_progress"
            db.add(next_waiting)
            promoted = next_waiting

    db.commit()
    if promoted is not None:
        db.refresh(promoted)

    return {
        "message": "OPD queue advanced",
        "completed_previous_count": len(active_rows),
        "now_serving": (
            {
                "appointment_id": promoted.id,
                "token_number": promoted.token_number,
                "status": promoted.status,
            }
            if promoted is not None
            else None
        ),
    }
