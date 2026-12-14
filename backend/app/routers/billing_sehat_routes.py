from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.auth import require_role
from app.database import get_db
from app.models import (
    Appointment,
    BedBookingHistory,
    Doctor,
    Invoice,
    LabReport,
    Patient,
    Prescription,
    SehatCardDisease,
    User,
    WardBed,
)
from app.schemas import GenerateInvoiceRequest

router = APIRouter(prefix="/api", tags=["Billing & Sehat Card Coverage"])


@router.get("/sehat-card/diseases")
def list_approved_sehat_diseases(db: Session = Depends(get_db)) -> dict[str, Any]:
    """Return ONLY officially approved & active Sehat Sahulat Card diseases/procedures."""
    rows = (
        db.query(SehatCardDisease)
        .filter(SehatCardDisease.is_active.is_(True))
        .order_by(SehatCardDisease.department.asc(), SehatCardDisease.disease_or_operation_name.asc())
        .all()
    )
    return {
        "count": len(rows),
        "approved_diseases": [
            {
                "id": d.id,
                "disease_or_operation_name": d.disease_or_operation_name,
                "department": d.department,
                "coverage_limit": float(d.coverage_limit),
            }
            for d in rows
        ],
    }


@router.get("/billing/mr/{mr_number}")
def lookup_patient_by_mr_number(
    mr_number: str,
    current_user: User = Depends(require_role("admin", "receptionist", "doctor")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    normalized_mr = mr_number.strip().upper()
    patient = (
        db.query(Patient)
        .options(joinedload(Patient.user))
        .filter(func.upper(Patient.mr_number) == normalized_mr)
        .first()
    )
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No patient record found for MR Number '{normalized_mr}'",
        )

    latest_appointment = (
        db.query(Appointment)
        .options(joinedload(Appointment.doctor).joinedload(Doctor.user))
        .filter(Appointment.patient_id == patient.id)
        .order_by(Appointment.appointment_date.desc(), Appointment.id.desc())
        .first()
    )

    latest_bed_history = (
        db.query(BedBookingHistory)
        .options(joinedload(BedBookingHistory.bed))
        .filter(BedBookingHistory.patient_id == patient.id)
        .order_by(BedBookingHistory.admit_time.desc())
        .first()
    )

    estimated_bed_charges = Decimal("0.00")
    if latest_bed_history is not None and latest_bed_history.bed is not None:
        end_dt = latest_bed_history.discharge_time or datetime.now(timezone.utc).replace(tzinfo=None)
        days_stayed = max(1, (end_dt.date() - latest_bed_history.admit_time.date()).days or 1)
        estimated_bed_charges = latest_bed_history.bed.daily_charge * days_stayed

    lab_reports = (
        db.query(LabReport)
        .options(joinedload(LabReport.machine))
        .filter(LabReport.patient_id == patient.id)
        .all()
    )
    estimated_lab_charges = sum(
        (lr.machine.fee for lr in lab_reports if lr.machine is not None),
        Decimal("0.00"),
    )

    previous_invoices = (
        db.query(Invoice)
        .filter(Invoice.patient_id == patient.id)
        .order_by(Invoice.id.desc())
        .limit(10)
        .all()
    )

    dispensed_prescriptions = (
        db.query(Prescription)
        .join(Appointment, Prescription.appointment_id == Appointment.id)
        .filter(
            Appointment.patient_id == patient.id,
            Prescription.dispense_status.in_(["dispensed", "partial_external"]),
        )
        .all()
    )
    dispensed_pharmacy_charges = sum(
        (rx.pharmacy_bill_amount for rx in dispensed_prescriptions),
        Decimal("0.00"),
    )

    consultation_fee = (
        latest_appointment.doctor.consultation_fee
        if latest_appointment and latest_appointment.doctor
        else Decimal("0.00")
    )

    return {
        "patient": {
            "id": patient.id,
            "mr_number": patient.mr_number,
            "name": patient.user.name if patient.user else "Patient",
            "dob": patient.dob.isoformat(),
            "phone": patient.user.phone if patient.user else "",
            "city": patient.city,
            "cnic": patient.cnic,
            "blood_group": patient.blood_group,
            "payment_mode": patient.payment_mode,
            "sehat_card_active": patient.sehat_card_active,
            "sehat_card_remarks": patient.sehat_card_remarks,
        },
        "clinical_context": {
            "latest_appointment_id": latest_appointment.id if latest_appointment else None,
            "doctor_name": (
                latest_appointment.doctor.user.name
                if latest_appointment and latest_appointment.doctor and latest_appointment.doctor.user
                else None
            ),
            "department": latest_appointment.doctor.department if latest_appointment and latest_appointment.doctor else None,
            "disease_name": latest_bed_history.disease_name if latest_bed_history else None,
            "bed_number": latest_bed_history.bed.bed_number if latest_bed_history and latest_bed_history.bed else None,
            "admit_date": latest_bed_history.admit_time.isoformat() if latest_bed_history else None,
            "discharge_date": (
                latest_bed_history.discharge_time.isoformat()
                if latest_bed_history and latest_bed_history.discharge_time
                else None
            ),
            "bed_status": latest_bed_history.status if latest_bed_history else None,
        },
        "suggested_charges": {
            "consultation_fee": float(consultation_fee),
            "bed_charges": float(estimated_bed_charges),
            "machine_lab_charges": float(estimated_lab_charges),
            "pharmacy_charges": float(dispensed_pharmacy_charges),
        },
        "previous_invoices": [
            {
                "id": inv.id,
                "payment_mode": inv.payment_mode,
                "total_amount": float(inv.total_amount),
                "payment_status": inv.payment_status,
                "closing_date": inv.closing_date.isoformat(),
                "treatment_description": inv.treatment_description,
            }
            for inv in previous_invoices
        ],
    }


@router.post("/billing/generate", status_code=status.HTTP_201_CREATED)
def generate_invoice(
    payload: GenerateInvoiceRequest,
    current_user: User = Depends(require_role("admin", "receptionist")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    patient = (
        db.query(Patient)
        .options(joinedload(Patient.user))
        .filter(Patient.id == payload.patient_id)
        .first()
    )
    if patient is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    effective_pharmacy_charges = payload.pharmacy_charges
    if effective_pharmacy_charges == Decimal("0.00") and payload.appointment_id is not None:
        appt_rxs = (
            db.query(Prescription)
            .filter(
                Prescription.appointment_id == payload.appointment_id,
                Prescription.dispense_status.in_(["dispensed", "partial_external"]),
            )
            .all()
        )
        effective_pharmacy_charges = sum(
            (rx.pharmacy_bill_amount for rx in appt_rxs),
            Decimal("0.00"),
        )

    total_amount = (
        payload.consultation_fee
        + payload.bed_charges
        + payload.machine_lab_charges
        + effective_pharmacy_charges
    )

    if total_amount <= Decimal("0.00"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invoice total amount must be greater than PKR 0.00",
        )

    sehat_disease_name = None
    if payload.payment_mode == "sehat_card":
        if not patient.sehat_card_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Sehat Card is not activated for this patient. "
                    "Admin approval is required before billing on Sehat Card."
                ),
            )
        if not payload.sehat_card_cnic:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="sehat_card_cnic is required for Sehat Card billing",
            )
        if payload.sehat_disease_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="sehat_disease_id from approved Sehat Card list is required",
            )

        approved_disease = (
            db.query(SehatCardDisease)
            .filter(
                SehatCardDisease.id == payload.sehat_disease_id,
                SehatCardDisease.is_active.is_(True),
            )
            .first()
        )
        if approved_disease is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Selected procedure/disease is not covered under active Sehat Card list",
            )
        if total_amount > approved_disease.coverage_limit:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Invoice total (PKR {total_amount:,.2f}) exceeds Sehat Card coverage limit "
                    f"of PKR {approved_disease.coverage_limit:,.2f} for {approved_disease.disease_or_operation_name}"
                ),
            )
        sehat_disease_name = approved_disease.disease_or_operation_name

    invoice = Invoice(
        patient_id=patient.id,
        appointment_id=payload.appointment_id,
        payment_mode=payload.payment_mode,
        sehat_card_cnic=payload.sehat_card_cnic if payload.payment_mode == "sehat_card" else None,
        treatment_description=payload.treatment_description,
        consultation_fee=payload.consultation_fee,
        bed_charges=payload.bed_charges,
        machine_lab_charges=payload.machine_lab_charges,
        pharmacy_charges=effective_pharmacy_charges,
        total_amount=total_amount,
        payment_status=payload.payment_status,
        closing_date=date.today(),
    )
    db.add(invoice)
    db.commit()
    db.refresh(invoice)

    return {
        "invoice_id": invoice.id,
        "mr_number": patient.mr_number,
        "patient_name": patient.user.name if patient.user else "Patient",
        "payment_mode": invoice.payment_mode,
        "sehat_card_cnic": invoice.sehat_card_cnic,
        "sehat_covered_procedure": sehat_disease_name,
        "treatment_description": invoice.treatment_description,
        "consultation_fee": float(invoice.consultation_fee),
        "bed_charges": float(invoice.bed_charges),
        "machine_lab_charges": float(invoice.machine_lab_charges),
        "pharmacy_charges": float(invoice.pharmacy_charges),
        "total_amount": float(invoice.total_amount),
        "payment_status": invoice.payment_status,
        "closing_date": invoice.closing_date.isoformat(),
    }
