from datetime import datetime, timezone
from decimal import Decimal
import re
from typing import Any, Optional

from fastapi import APIRouter, Body, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_role
from app.database import get_db
from app.models import (
    Appointment,
    DiagnosticMachine,
    Doctor,
    LabReport,
    Patient,
    PharmacyInventory,
    Prescription,
    User,
)
from app.schemas import (
    DispensePrescriptionRequest,
    MachineCreateUpdate,
    PharmacyCreateUpdate,
    PharmacyInventoryPatchRequest,
    sanitize_clean_text,
)

router = APIRouter(prefix="/api", tags=["Pharmacy, Diagnostics & Lab Reports"])


class LabReportCreateRequest(BaseModel):
    appointment_id: int = Field(..., gt=0)
    patient_id: int = Field(..., gt=0)
    machine_id: Optional[int] = Field(default=None, gt=0)
    test_name: str = Field(..., min_length=2, max_length=150)
    status: str = Field(default="completed", pattern="^(pending|completed)$")
    result_summary: Optional[str] = Field(default=None, max_length=2000)
    report_file_url: Optional[str] = Field(default=None, max_length=255)

    @field_validator("test_name", "result_summary", "report_file_url", mode="before")
    @classmethod
    def clean_lab_fields(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_clean_text(v)


def _match_inventory_item(
    medicine_name: str,
    inventory_items: list[PharmacyInventory],
) -> Optional[PharmacyInventory]:
    key = medicine_name.strip().lower()
    if not key:
        return None
    return next(
        (
            inv
            for inv in inventory_items
            if key in inv.medicine_name.lower()
            or key in inv.generic_name.lower()
            or inv.medicine_name.lower() in key
        ),
        None,
    )


def _estimate_dispense_quantity(
    med_item: dict[str, Any],
    overrides: Optional[dict[str, int]] = None,
) -> int:
    med_name = str(med_item.get("name", "")).strip()
    if overrides and med_name in overrides and overrides[med_name] > 0:
        return int(overrides[med_name])

    explicit_qty = med_item.get("quantity")
    if isinstance(explicit_qty, int) and explicit_qty > 0:
        return explicit_qty

    days = max(1, int(med_item.get("days", 1) or 1))
    dosage_str = str(med_item.get("dosage", ""))
    dose_match = re.search(r"(\d+)\s*-\s*(\d+)\s*-\s*(\d+)", dosage_str)
    if dose_match:
        daily_doses = sum(int(dose_match.group(i)) for i in (1, 2, 3))
        if daily_doses > 0:
            return daily_doses * days
    return days


# ---------------------------------------------------------------------------
# Clinical Pharmacist Dashboard, Live Check & Dispensing Queue
# ---------------------------------------------------------------------------
@router.get("/pharmacy/check")
def doctor_live_pharmacy_check(
    search: Optional[str] = Query(default=None, max_length=150),
    names: Optional[str] = Query(default=None, max_length=500),
    current_user: User = Depends(require_role("doctor", "pharmacist", "admin")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Accessible to doctors, pharmacists, and admins for live stock checks while prescribing."""
    inventory_items = db.query(PharmacyInventory).order_by(PharmacyInventory.medicine_name.asc()).all()

    if names:
        requested = [n.strip() for n in names.split(",") if n.strip()]
        results = []
        for med_name in requested:
            matched = _match_inventory_item(med_name, inventory_items)
            available = bool(matched is not None and matched.in_stock and matched.stock_quantity > 0)
            results.append(
                {
                    "requested_name": med_name,
                    "in_hospital_pharmacy": available,
                    "status_label": (
                        "Hospital Pharmacy mein Available"
                        if available
                        else "Mojood Nahi — Bahar se Mangwayein"
                    ),
                    "matched_medicine": matched.medicine_name if matched else None,
                    "stock_quantity": matched.stock_quantity if matched else 0,
                    "unit_price": float(matched.unit_price) if matched else None,
                }
            )
        return {"checked_count": len(results), "results": results}

    filtered = inventory_items
    if search and search.strip():
        q = search.strip().lower()
        filtered = [
            item
            for item in inventory_items
            if q in item.medicine_name.lower() or q in item.generic_name.lower()
        ]

    return {
        "count": len(filtered),
        "items": [
            {
                "id": item.id,
                "medicine_name": item.medicine_name,
                "generic_name": item.generic_name,
                "stock_quantity": item.stock_quantity,
                "unit_price": float(item.unit_price),
                "in_stock": bool(item.in_stock and item.stock_quantity > 0),
                "status_label": (
                    "Hospital Pharmacy mein Available"
                    if (item.in_stock and item.stock_quantity > 0)
                    else "Mojood Nahi — Bahar se Mangwayein"
                ),
            }
            for item in filtered
        ],
    }


@router.get("/pharmacy/dashboard")
def get_pharmacist_dashboard_kpis(
    current_user: User = Depends(require_role("pharmacist", "admin")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Pharmacist dashboard KPIs: inventory counts, low stock alerts (<10), and pending prescriptions."""
    items = db.query(PharmacyInventory).order_by(PharmacyInventory.stock_quantity.asc()).all()

    total_medicines = len(items)
    in_stock_count = sum(1 for m in items if m.in_stock and m.stock_quantity > 0)
    out_of_stock_count = sum(1 for m in items if (not m.in_stock) or m.stock_quantity == 0)
    low_stock_alerts = [
        {
            "id": m.id,
            "medicine_name": m.medicine_name,
            "generic_name": m.generic_name,
            "stock_quantity": m.stock_quantity,
            "unit_price": float(m.unit_price),
            "in_stock": m.in_stock,
        }
        for m in items
        if m.stock_quantity < 10
    ]

    pending_prescriptions_count = (
        db.query(Prescription)
        .filter(Prescription.dispense_status == "pending")
        .count()
    )

    return {
        "pharmacist_name": current_user.name,
        "total_medicines": total_medicines,
        "in_stock_count": in_stock_count,
        "out_of_stock_count": out_of_stock_count,
        "low_stock_alerts": low_stock_alerts,
        "pending_prescriptions_count": pending_prescriptions_count,
    }


@router.get("/pharmacy/prescriptions-queue")
def get_pharmacy_prescriptions_queue(
    current_user: User = Depends(require_role("pharmacist", "admin")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Incoming doctor prescriptions ordered newest first with live hospital pharmacy availability tags."""
    prescriptions = (
        db.query(Prescription)
        .options(
            joinedload(Prescription.appointment)
            .joinedload(Appointment.patient)
            .joinedload(Patient.user),
            joinedload(Prescription.appointment)
            .joinedload(Appointment.doctor)
            .joinedload(Doctor.user),
        )
        .order_by(Prescription.created_at.desc(), Prescription.id.desc())
        .all()
    )
    inventory_items = db.query(PharmacyInventory).all()

    queue_rows = []
    for rx in prescriptions:
        appt = rx.appointment
        patient = appt.patient if appt else None
        patient_user = patient.user if patient else None
        doctor = appt.doctor if appt else None
        doctor_user = doctor.user if doctor else None

        enriched_meds = []
        for med in rx.medicines_json or []:
            med_name = str(med.get("name", ""))
            matched = _match_inventory_item(med_name, inventory_items)
            # If already dispensed, reflect recorded status; otherwise check live stock
            if rx.dispense_status == "pending":
                in_pharmacy = bool(
                    matched is not None and matched.in_stock and matched.stock_quantity > 0
                )
            else:
                in_pharmacy = bool(med.get("in_hospital_pharmacy", False))

            qty = _estimate_dispense_quantity(med)
            enriched_meds.append(
                {
                    **med,
                    "in_hospital_pharmacy": in_pharmacy,
                    "status_label": (
                        "Hospital Pharmacy mein Available"
                        if in_pharmacy
                        else "Mojood Nahi — Bahar se Mangwayein"
                    ),
                    "estimated_quantity": qty,
                    "unit_price": float(matched.unit_price) if matched else med.get("unit_price"),
                    "available_stock": matched.stock_quantity if matched else 0,
                }
            )

        queue_rows.append(
            {
                "prescription_id": rx.id,
                "appointment_id": rx.appointment_id,
                "mr_number": patient.mr_number if patient else None,
                "patient_name": patient_user.name if patient_user else "Patient",
                "patient_phone": patient_user.phone if patient_user else "",
                "doctor_name": doctor_user.name if doctor_user else "Doctor",
                "diagnosis": rx.diagnosis,
                "dispense_status": rx.dispense_status,
                "pharmacy_bill_amount": float(rx.pharmacy_bill_amount),
                "dispensed_by": rx.dispensed_by,
                "dispensed_at": rx.dispensed_at.isoformat() if rx.dispensed_at else None,
                "created_at": rx.created_at.isoformat(),
                "medicines_json": enriched_meds,
            }
        )

    return {
        "count": len(queue_rows),
        "prescriptions": queue_rows,
    }


@router.post("/pharmacy/dispense/{prescription_id}")
def dispense_prescription(
    prescription_id: int,
    payload: Optional[DispensePrescriptionRequest] = Body(default=None),
    current_user: User = Depends(require_role("pharmacist", "admin")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """
    Dispense available medicines from a doctor's prescription, auto-deduct stock,
    update out-of-stock flags, calculate pharmacy_bill_amount, and record dispenser metadata.
    """
    prescription = (
        db.query(Prescription)
        .filter(Prescription.id == prescription_id)
        .with_for_update()
        .first()
    )
    if prescription is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Prescription not found",
        )
    if prescription.dispense_status != "pending":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Prescription #{prescription_id} has already been processed ({prescription.dispense_status})",
        )

    overrides = payload.quantity_overrides if payload else None
    inventory_items = (
        db.query(PharmacyInventory)
        .with_for_update()
        .order_by(PharmacyInventory.id.asc())
        .all()
    )

    total_bill = Decimal("0.00")
    has_external = False
    dispensed_any = False
    updated_medicines: list[dict[str, Any]] = []

    for med in prescription.medicines_json or []:
        med_name = str(med.get("name", ""))
        matched = _match_inventory_item(med_name, inventory_items)
        requested_in_house = bool(med.get("in_hospital_pharmacy", True))

        if (
            requested_in_house
            and matched is not None
            and matched.in_stock
            and matched.stock_quantity > 0
        ):
            needed_qty = _estimate_dispense_quantity(med, overrides=overrides)
            dispensed_qty = min(needed_qty, matched.stock_quantity)
            matched.stock_quantity -= dispensed_qty
            if matched.stock_quantity <= 0:
                matched.stock_quantity = 0
                matched.in_stock = False
            db.add(matched)

            line_total = matched.unit_price * dispensed_qty
            total_bill += line_total
            dispensed_any = True

            if dispensed_qty < needed_qty:
                has_external = True

            updated_medicines.append(
                {
                    **med,
                    "in_hospital_pharmacy": True,
                    "dispensed_quantity": dispensed_qty,
                    "unit_price": float(matched.unit_price),
                    "line_total": float(line_total),
                    "status_label": "Hospital Pharmacy mein Available",
                }
            )
        else:
            has_external = True
            updated_medicines.append(
                {
                    **med,
                    "in_hospital_pharmacy": False,
                    "dispensed_quantity": 0,
                    "unit_price": None,
                    "line_total": 0.0,
                    "status_label": "Mojood Nahi — Bahar se Mangwayein",
                }
            )

    dispense_status = "partial_external" if has_external else "dispensed"
    if not dispensed_any and has_external:
        dispense_status = "partial_external"

    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
    prescription.medicines_json = updated_medicines
    prescription.pharmacy_bill_amount = total_bill
    prescription.dispense_status = dispense_status
    prescription.dispensed_by = current_user.id
    prescription.dispensed_at = now_utc
    db.add(prescription)
    db.commit()
    db.refresh(prescription)

    return {
        "message": f"Prescription #{prescription.id} processed ({prescription.dispense_status})",
        "prescription_id": prescription.id,
        "appointment_id": prescription.appointment_id,
        "dispense_status": prescription.dispense_status,
        "pharmacy_bill_amount": float(prescription.pharmacy_bill_amount),
        "dispensed_by": prescription.dispensed_by,
        "dispensed_by_name": current_user.name,
        "dispensed_at": prescription.dispensed_at.isoformat() if prescription.dispensed_at else None,
        "medicines": updated_medicines,
    }


# ---------------------------------------------------------------------------
# Pharmacy Inventory Endpoints (Pharmacist + Admin RBAC)
# ---------------------------------------------------------------------------
@router.get("/pharmacy/inventory")
@router.get("/pharmacy")
def list_pharmacy_inventory(
    search: Optional[str] = Query(default=None, max_length=100),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    query = db.query(PharmacyInventory)
    if search:
        clean_term = f"%{search.strip()}%"
        query = query.filter(
            PharmacyInventory.medicine_name.ilike(clean_term)
            | PharmacyInventory.generic_name.ilike(clean_term)
        )
    items = query.order_by(PharmacyInventory.medicine_name.asc()).all()
    return {
        "count": len(items),
        "items": [
            {
                "id": item.id,
                "medicine_name": item.medicine_name,
                "generic_name": item.generic_name,
                "stock_quantity": item.stock_quantity,
                "unit_price": float(item.unit_price),
                "in_stock": item.in_stock,
            }
            for item in items
        ],
    }


@router.post("/pharmacy/inventory", status_code=status.HTTP_201_CREATED)
@router.post("/pharmacy", status_code=status.HTTP_201_CREATED)
def add_pharmacy_medicine(
    payload: PharmacyCreateUpdate,
    current_user: User = Depends(require_role("pharmacist", "admin")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    existing = (
        db.query(PharmacyInventory)
        .filter(PharmacyInventory.medicine_name == payload.medicine_name)
        .first()
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Medicine already exists in hospital pharmacy inventory",
        )

    in_stock_val = (
        bool(payload.in_stock) and payload.stock_quantity > 0
        if payload.in_stock is not None
        else payload.stock_quantity > 0
    )

    med = PharmacyInventory(
        medicine_name=payload.medicine_name,
        generic_name=payload.generic_name,
        stock_quantity=payload.stock_quantity,
        unit_price=payload.unit_price,
        in_stock=in_stock_val,
    )
    db.add(med)
    db.commit()
    db.refresh(med)

    return {
        "id": med.id,
        "medicine_name": med.medicine_name,
        "generic_name": med.generic_name,
        "stock_quantity": med.stock_quantity,
        "unit_price": float(med.unit_price),
        "in_stock": med.in_stock,
    }


@router.patch("/pharmacy/inventory/{medicine_id}")
@router.patch("/pharmacy/{medicine_id}")
def update_pharmacy_medicine(
    medicine_id: int,
    payload: PharmacyInventoryPatchRequest,
    current_user: User = Depends(require_role("pharmacist", "admin")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    med = db.query(PharmacyInventory).filter(PharmacyInventory.id == medicine_id).first()
    if med is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medicine not found")

    if payload.medicine_name is not None:
        med.medicine_name = payload.medicine_name
    if payload.generic_name is not None:
        med.generic_name = payload.generic_name
    if payload.stock_quantity is not None:
        med.stock_quantity = payload.stock_quantity
    if payload.unit_price is not None:
        med.unit_price = payload.unit_price

    if payload.in_stock is not None:
        med.in_stock = payload.in_stock and med.stock_quantity > 0
    elif payload.stock_quantity is not None:
        med.in_stock = med.stock_quantity > 0

    db.add(med)
    db.commit()
    db.refresh(med)

    return {
        "id": med.id,
        "medicine_name": med.medicine_name,
        "generic_name": med.generic_name,
        "stock_quantity": med.stock_quantity,
        "unit_price": float(med.unit_price),
        "in_stock": med.in_stock,
    }


# ---------------------------------------------------------------------------
# Diagnostic Machines Endpoints
# ---------------------------------------------------------------------------
@router.get("/machines")
def list_diagnostic_machines(db: Session = Depends(get_db)) -> dict[str, Any]:
    machines = db.query(DiagnosticMachine).order_by(DiagnosticMachine.id.asc()).all()
    return {
        "count": len(machines),
        "machines": [
            {
                "id": m.id,
                "machine_name": m.machine_name,
                "room_no": m.room_no,
                "fee": float(m.fee),
                "is_available": m.is_available,
            }
            for m in machines
        ],
    }


@router.post("/machines", status_code=status.HTTP_201_CREATED)
def add_diagnostic_machine(
    payload: MachineCreateUpdate,
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    machine = DiagnosticMachine(
        machine_name=payload.machine_name,
        room_no=payload.room_no,
        fee=payload.fee,
        is_available=payload.is_available,
    )
    db.add(machine)
    db.commit()
    db.refresh(machine)
    return {
        "id": machine.id,
        "machine_name": machine.machine_name,
        "room_no": machine.room_no,
        "fee": float(machine.fee),
        "is_available": machine.is_available,
    }


@router.patch("/machines/{machine_id}")
def update_diagnostic_machine(
    machine_id: int,
    payload: MachineCreateUpdate,
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    machine = db.query(DiagnosticMachine).filter(DiagnosticMachine.id == machine_id).first()
    if machine is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Diagnostic machine not found")

    machine.machine_name = payload.machine_name
    machine.room_no = payload.room_no
    machine.fee = payload.fee
    machine.is_available = payload.is_available
    db.add(machine)
    db.commit()
    db.refresh(machine)

    return {
        "id": machine.id,
        "machine_name": machine.machine_name,
        "room_no": machine.room_no,
        "fee": float(machine.fee),
        "is_available": machine.is_available,
    }


# ---------------------------------------------------------------------------
# Lab Reports Endpoints
# ---------------------------------------------------------------------------
@router.get("/lab-reports/{patient_id}")
def get_patient_lab_reports(
    patient_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    if current_user.role == "patient":
        patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
        if patient is None or patient.id != patient_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Patients may only access their own diagnostic reports",
            )

    reports = (
        db.query(LabReport)
        .filter(LabReport.patient_id == patient_id)
        .order_by(LabReport.id.desc())
        .all()
    )
    return {
        "patient_id": patient_id,
        "reports": [
            {
                "id": r.id,
                "appointment_id": r.appointment_id,
                "machine_id": r.machine_id,
                "test_name": r.test_name,
                "status": r.status,
                "result_summary": r.result_summary,
                "report_file_url": r.report_file_url,
            }
            for r in reports
        ],
    }


@router.post("/lab-reports", status_code=status.HTTP_201_CREATED)
def create_lab_report(
    payload: LabReportCreateRequest,
    current_user: User = Depends(require_role("admin", "doctor", "receptionist")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    report = LabReport(
        appointment_id=payload.appointment_id,
        patient_id=payload.patient_id,
        machine_id=payload.machine_id,
        test_name=payload.test_name,
        status=payload.status,
        result_summary=payload.result_summary,
        report_file_url=payload.report_file_url,
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return {
        "id": report.id,
        "appointment_id": report.appointment_id,
        "patient_id": report.patient_id,
        "machine_id": report.machine_id,
        "test_name": report.test_name,
        "status": report.status,
        "result_summary": report.result_summary,
        "report_file_url": report.report_file_url,
    }
