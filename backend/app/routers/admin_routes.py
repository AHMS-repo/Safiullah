from collections import defaultdict
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.auth import hash_password, require_role
from app.database import get_db
from app.models import Appointment, Doctor, DoctorAssistant, Invoice, Patient, User, WardBed
from app.schemas import AdminCreateDoctorRequest, SehatCardToggleRequest

router = APIRouter(prefix="/api/admin", tags=["Admin Analytics & Closing Statements"])


@router.get("/monthly-charts")
def get_monthly_analytics_charts(
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """
    Strictly restricted to 'admin' role (403 Forbidden for doctors, receptionists, patients).
    Returns monthly revenue bar series & department-wise patient pie series.
    """
    invoices = db.query(Invoice).order_by(Invoice.closing_date.asc()).all()
    monthly_totals: dict[str, dict[str, Decimal]] = defaultdict(
        lambda: {"self_pay": Decimal("0.00"), "sehat_card": Decimal("0.00"), "total": Decimal("0.00")}
    )
    for inv in invoices:
        month_key = inv.closing_date.strftime("%Y-%m")
        monthly_totals[month_key]["total"] += inv.total_amount
        if inv.payment_mode == "sehat_card":
            monthly_totals[month_key]["sehat_card"] += inv.total_amount
        else:
            monthly_totals[month_key]["self_pay"] += inv.total_amount

    monthly_revenue = [
        {
            "month": month_key,
            "self_pay_revenue": float(vals["self_pay"]),
            "sehat_card_revenue": float(vals["sehat_card"]),
            "total_revenue": float(vals["total"]),
        }
        for month_key, vals in sorted(monthly_totals.items())
    ]

    appointments = (
        db.query(Appointment)
        .options(joinedload(Appointment.doctor))
        .all()
    )
    dept_counts: dict[str, int] = defaultdict(int)
    for appt in appointments:
        dept = appt.doctor.department if appt.doctor else "General"
        dept_counts[dept] += 1

    total_appts = len(appointments)
    department_patients = [
        {
            "department": dept,
            "patient_count": count,
            "share_percentage": round((count / total_appts) * 100, 1) if total_appts > 0 else 0.0,
        }
        for dept, count in sorted(dept_counts.items(), key=lambda x: (-x[1], x[0]))
    ]

    total_patients = db.query(Patient).count()
    beds = db.query(WardBed).all()
    total_beds = len(beds)
    occupied_beds = sum(1 for b in beds if b.status == "occupied")
    bed_occupancy_pct = round((occupied_beds / total_beds) * 100, 1) if total_beds > 0 else 0.0

    return {
        "kpis": {
            "total_patients": total_patients,
            "total_appointments": total_appts,
            "total_revenue": float(sum((inv.total_amount for inv in invoices), Decimal("0.00"))),
            "bed_occupancy_percentage": bed_occupancy_pct,
        },
        "monthly_revenue_bar": monthly_revenue,
        "department_patients_pie": department_patients,
    }


@router.get("/closing-statement")
def get_closing_statement(
    period: Literal["day", "month"] = Query(default="day"),
    target_date: Optional[date] = Query(default=None),
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """
    Strictly restricted to 'admin' role (403 Forbidden for all non-admin roles).
    Returns Day-End or Month-End financial closing statement separating Cash (Self-Pay) vs Sehat Card.
    """
    ref_date = target_date or date.today()
    invoices = db.query(Invoice).order_by(Invoice.closing_date.desc(), Invoice.id.desc()).all()

    if period == "day":
        filtered = [inv for inv in invoices if inv.closing_date == ref_date]
        period_label = ref_date.isoformat()
    else:
        filtered = [
            inv
            for inv in invoices
            if inv.closing_date.year == ref_date.year and inv.closing_date.month == ref_date.month
        ]
        period_label = ref_date.strftime("%Y-%m")

    self_pay_total = sum(
        (inv.total_amount for inv in filtered if inv.payment_mode == "self_pay"),
        Decimal("0.00"),
    )
    sehat_card_total = sum(
        (inv.total_amount for inv in filtered if inv.payment_mode == "sehat_card"),
        Decimal("0.00"),
    )
    paid_total = sum(
        (inv.total_amount for inv in filtered if inv.payment_status == "paid"),
        Decimal("0.00"),
    )
    unpaid_total = sum(
        (inv.total_amount for inv in filtered if inv.payment_status == "unpaid"),
        Decimal("0.00"),
    )
    grand_total = self_pay_total + sehat_card_total

    return {
        "period_type": period,
        "period_label": period_label,
        "invoice_count": len(filtered),
        "cash_self_pay_total": float(self_pay_total),
        "sehat_card_total": float(sehat_card_total),
        "paid_total": float(paid_total),
        "unpaid_receivable_total": float(unpaid_total),
        "grand_total": float(grand_total),
        "invoices": [
            {
                "invoice_id": inv.id,
                "patient_id": inv.patient_id,
                "payment_mode": inv.payment_mode,
                "sehat_card_cnic": inv.sehat_card_cnic,
                "treatment_description": inv.treatment_description,
                "total_amount": float(inv.total_amount),
                "payment_status": inv.payment_status,
                "closing_date": inv.closing_date.isoformat(),
            }
            for inv in filtered
        ],
    }


@router.post("/doctors", status_code=status.HTTP_201_CREATED)
def admin_create_doctor(
    payload: AdminCreateDoctorRequest,
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Strictly admin-only: provision unique doctor login credentials, profile, and assistant."""
    normalized_email = payload.email.strip().lower()
    existing_user = db.query(User).filter(func.lower(User.email) == normalized_email).first()
    if existing_user is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists",
        )

    doctor_user = User(
        name=payload.name,
        email=normalized_email,
        password_hash=hash_password(payload.password),
        role="doctor",
        phone=payload.phone,
    )
    db.add(doctor_user)
    db.flush()

    doctor = Doctor(
        user_id=doctor_user.id,
        department=payload.department,
        specialization=payload.specialization,
        consultation_fee=payload.consultation_fee,
        available_days=payload.available_days,
        timings=payload.timings,
        is_on_leave=False,
    )
    db.add(doctor)
    db.flush()

    assistant = DoctorAssistant(
        doctor_id=doctor.id,
        name=payload.assistant_name,
        phone=payload.assistant_phone,
        cnic=payload.assistant_cnic,
        shift_timings=payload.assistant_shift_timings,
        is_busy=False,
    )
    db.add(assistant)
    db.commit()
    db.refresh(doctor)
    db.refresh(assistant)

    return {
        "message": "Doctor account and linked assistant created successfully",
        "doctor": {
            "id": doctor.id,
            "user_id": doctor_user.id,
            "name": doctor_user.name,
            "email": doctor_user.email,
            "phone": doctor_user.phone,
            "department": doctor.department,
            "specialization": doctor.specialization,
            "consultation_fee": float(doctor.consultation_fee),
            "available_days": doctor.available_days,
            "timings": doctor.timings,
        },
        "assistant": {
            "id": assistant.id,
            "name": assistant.name,
            "phone": assistant.phone,
            "cnic": assistant.cnic,
            "shift_timings": assistant.shift_timings,
        },
    }


@router.get("/patients/sehat-card-status")
def list_patients_sehat_card_status(
    search: Optional[str] = Query(default=None, max_length=60),
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Strictly admin-only: inspect patient Sehat Card activation status (searchable by MR or CNIC)."""
    query = db.query(Patient).options(joinedload(Patient.user))
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            Patient.mr_number.ilike(pattern) | Patient.cnic.ilike(pattern)
        )

    patients = query.order_by(Patient.id.asc()).all()
    return {
        "count": len(patients),
        "patients": [
            {
                "id": p.id,
                "mr_number": p.mr_number,
                "name": p.user.name if p.user else "Patient",
                "cnic": p.cnic,
                "city": p.city,
                "payment_mode": p.payment_mode,
                "sehat_card_active": p.sehat_card_active,
                "sehat_card_approved_by": p.sehat_card_approved_by,
                "sehat_card_updated_at": (
                    p.sehat_card_updated_at.isoformat() if p.sehat_card_updated_at else None
                ),
                "sehat_card_remarks": p.sehat_card_remarks,
            }
            for p in patients
        ],
    }


@router.patch("/patients/{patient_id}/sehat-card-toggle")
def toggle_patient_sehat_card(
    patient_id: int,
    payload: SehatCardToggleRequest,
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Strictly admin-only: activate or deactivate Sehat Card eligibility for a patient."""
    patient = (
        db.query(Patient)
        .options(joinedload(Patient.user))
        .filter(Patient.id == patient_id)
        .first()
    )
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient record not found",
        )

    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
    patient.sehat_card_active = payload.is_active
    patient.sehat_card_approved_by = current_user.id
    patient.sehat_card_updated_at = now_utc
    if payload.remarks is not None:
        patient.sehat_card_remarks = payload.remarks

    db.add(patient)
    db.commit()
    db.refresh(patient)

    return {
        "message": (
            f"Sehat Card {'activated' if patient.sehat_card_active else 'deactivated'} "
            f"for {patient.mr_number}"
        ),
        "patient": {
            "id": patient.id,
            "mr_number": patient.mr_number,
            "name": patient.user.name if patient.user else "Patient",
            "cnic": patient.cnic,
            "sehat_card_active": patient.sehat_card_active,
            "sehat_card_approved_by": patient.sehat_card_approved_by,
            "sehat_card_updated_at": patient.sehat_card_updated_at.isoformat(),
            "sehat_card_remarks": patient.sehat_card_remarks,
        },
    }
