from typing import Any, Optional

from fastapi import APIRouter, Depends, Query
from fastapi.security import HTTPAuthorizationCredentials
from jose import JWTError, jwt
from sqlalchemy import String, cast, or_
from sqlalchemy.orm import Session, joinedload

from app.auth import JWT_ALGORITHM, JWT_SECRET_KEY, bearer_scheme
from app.database import get_db
from app.models import (
    Ambulance,
    DiagnosticMachine,
    Doctor,
    Patient,
    PharmacyInventory,
    SehatCardDisease,
    User,
    WardBed,
)

router = APIRouter(prefix="/api", tags=["Universal Search & Hospital Public Info"])

STAFF_ROLES = {"admin", "doctor", "receptionist", "pharmacist"}


def resolve_optional_staff_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Optional[User]:
    """
    Decode optional Bearer JWT without rejecting public visitors.
    Returns the verified User only if token is valid; staff-only search fields
    are strictly gated on verified user.role in STAFF_ROLES.
    """
    if credentials is None or not credentials.credentials:
        return None
    try:
        payload = jwt.decode(
            credentials.credentials,
            JWT_SECRET_KEY,
            algorithms=[JWT_ALGORITHM],
        )
        user_id_str = payload.get("sub")
        if user_id_str is None:
            return None
        user_id = int(user_id_str)
    except (JWTError, ValueError):
        return None

    return db.query(User).filter(User.id == user_id).first()


@router.get("/search")
def universal_global_search(
    q: str = Query(..., min_length=2, max_length=120, description="Search query (min 2 chars)"),
    optional_user: Optional[User] = Depends(resolve_optional_staff_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    clean_query = q.strip()
    if len(clean_query) < 2:
        return {
            "query": clean_query,
            "is_staff": False,
            "doctors": [],
            "medicines": [],
            "machines": [],
            "sehat_card_diseases": [],
            "patients": [],
            "beds": [],
            "ambulances": [],
        }

    pattern = f"%{clean_query}%"
    is_staff = bool(optional_user is not None and optional_user.role in STAFF_ROLES)

    # 1. Doctors (public)
    doctor_rows = (
        db.query(Doctor)
        .join(Doctor.user)
        .options(joinedload(Doctor.user), joinedload(Doctor.assistants))
        .filter(
            or_(
                User.name.ilike(pattern),
                Doctor.department.ilike(pattern),
                Doctor.specialization.ilike(pattern),
            )
        )
        .order_by(User.name.asc())
        .limit(12)
        .all()
    )
    doctors = [
        {
            "doctor_id": doc.id,
            "name": doc.user.name if doc.user else "Consultant",
            "department": doc.department,
            "specialization": doc.specialization,
            "fee": float(doc.consultation_fee),
            "assistant_name": doc.assistants[0].name if doc.assistants else None,
            "assistant_phone": doc.assistants[0].phone if doc.assistants else None,
        }
        for doc in doctor_rows
    ]

    # 2. Medicines (public)
    medicine_rows = (
        db.query(PharmacyInventory)
        .filter(
            or_(
                PharmacyInventory.medicine_name.ilike(pattern),
                PharmacyInventory.generic_name.ilike(pattern),
            )
        )
        .order_by(PharmacyInventory.medicine_name.asc())
        .limit(12)
        .all()
    )
    medicines = [
        {
            "id": med.id,
            "medicine_name": med.medicine_name,
            "generic_name": med.generic_name,
            "unit_price": float(med.unit_price),
            "in_stock": bool(med.in_stock and med.stock_quantity > 0),
            "stock_quantity": med.stock_quantity,
            "availability_note": (
                "Available in Hospital Pharmacy"
                if (med.in_stock and med.stock_quantity > 0)
                else "Out of Stock — Needs Outside Purchase"
            ),
        }
        for med in medicine_rows
    ]

    # 3. Diagnostic Machines (public)
    machine_rows = (
        db.query(DiagnosticMachine)
        .filter(DiagnosticMachine.machine_name.ilike(pattern))
        .order_by(DiagnosticMachine.machine_name.asc())
        .limit(12)
        .all()
    )
    machines = [
        {
            "id": m.id,
            "machine_name": m.machine_name,
            "room_no": m.room_no,
            "fee": float(m.fee),
            "is_available": bool(m.is_available),
        }
        for m in machine_rows
    ]

    # 4. Sehat Card Diseases (public)
    sehat_rows = (
        db.query(SehatCardDisease)
        .filter(SehatCardDisease.disease_or_operation_name.ilike(pattern))
        .order_by(SehatCardDisease.disease_or_operation_name.asc())
        .limit(12)
        .all()
    )
    sehat_card_diseases = [
        {
            "id": d.id,
            "disease_or_operation_name": d.disease_or_operation_name,
            "department": d.department,
            "coverage_limit": float(d.coverage_limit),
            "is_active": bool(d.is_active),
        }
        for d in sehat_rows
    ]

    # 5. Staff-Only Categorized Results (admin, doctor, receptionist, pharmacist)
    patients: list[dict[str, Any]] = []
    beds: list[dict[str, Any]] = []
    ambulances: list[dict[str, Any]] = []

    if is_staff:
        patient_rows = (
            db.query(Patient)
            .join(Patient.user)
            .options(joinedload(Patient.user))
            .filter(
                or_(
                    Patient.mr_number.ilike(pattern),
                    User.name.ilike(pattern),
                    Patient.cnic.ilike(pattern),
                )
            )
            .order_by(Patient.mr_number.asc())
            .limit(12)
            .all()
        )
        patients = [
            {
                "patient_id": p.id,
                "mr_number": p.mr_number,
                "name": p.user.name if p.user else "Patient",
                "city": p.city,
                "sehat_card_active": bool(p.sehat_card_active),
            }
            for p in patient_rows
        ]

        bed_rows = (
            db.query(WardBed)
            .filter(
                or_(
                    WardBed.bed_number.ilike(pattern),
                    WardBed.room_number.ilike(pattern),
                    cast(WardBed.floor_name, String).ilike(pattern),
                    cast(WardBed.ward_name, String).ilike(pattern),
                )
            )
            .order_by(WardBed.floor_name.asc(), WardBed.bed_number.asc())
            .limit(12)
            .all()
        )
        beds = [
            {
                "bed_id": b.id,
                "floor_name": b.floor_name,
                "ward_name": b.ward_name,
                "room_number": b.room_number,
                "bed_number": b.bed_number,
                "status": b.status,
            }
            for b in bed_rows
        ]

        ambulance_rows = (
            db.query(Ambulance)
            .filter(
                or_(
                    Ambulance.vehicle_no.ilike(pattern),
                    Ambulance.driver_name.ilike(pattern),
                )
            )
            .order_by(Ambulance.vehicle_no.asc())
            .limit(12)
            .all()
        )
        ambulances = [
            {
                "id": a.id,
                "vehicle_no": a.vehicle_no,
                "driver_name": a.driver_name,
                "driver_phone": a.driver_phone,
                "status": a.status,
            }
            for a in ambulance_rows
        ]

    return {
        "query": clean_query,
        "is_staff": is_staff,
        "doctors": doctors,
        "medicines": medicines,
        "machines": machines,
        "sehat_card_diseases": sehat_card_diseases,
        "patients": patients,
        "beds": beds,
        "ambulances": ambulances,
    }


@router.get("/public/find-us")
def get_hospital_find_us_info(db: Session = Depends(get_db)) -> dict[str, Any]:
    """Public hospital campus directory, emergency ambulance hotline, OPD timings, and floor guide."""
    floor_counts: dict[str, dict[str, int]] = {}
    for bed in db.query(WardBed).all():
        stats = floor_counts.setdefault(bed.floor_name, {"total": 0, "available": 0})
        stats["total"] += 1
        if bed.status == "available":
            stats["available"] += 1

    floors = [
        {
            "floor": "First Floor",
            "title": "First Floor: ICU & Emergency",
            "summary": "24/7 Trauma & Cardiac Resuscitation Bay, Modular Surgical ICU, and Main Triage Desk.",
            "wings": ["Emergency & Trauma (1122 Bay)", "Cardiology Wing A", "Surgical & Cardiac ICU"],
            "total_beds": floor_counts.get("First Floor", {}).get("total", 0),
            "available_beds": floor_counts.get("First Floor", {}).get("available", 0),
        },
        {
            "floor": "Second Floor",
            "title": "Second Floor: General Wards & Diagnostics",
            "summary": "3-Tesla MRI, 128-Slice CT Scan, Automated Pathology Lab, General Wards, and Mother & Child Care.",
            "wings": ["Radiology & Diagnostics", "General Wards (Male/Female)", "Pediatrics & NICU"],
            "total_beds": floor_counts.get("Second Floor", {}).get("total", 0),
            "available_beds": floor_counts.get("Second Floor", {}).get("available", 0),
        },
        {
            "floor": "Third Floor",
            "title": "Third Floor: Private Rooms & Clinics",
            "summary": "Consultant OPD Suites, Neuro Tower Clinics, Private Executive Recovery Rooms, and Sehat Card Desk.",
            "wings": ["Private Executive Rooms", "Neurology & Orthopedic Clinics", "Qaumi Sehat Card Verification Counter"],
            "total_beds": floor_counts.get("Third Floor", {}).get("total", 0),
            "available_beds": floor_counts.get("Third Floor", {}).get("available", 0),
        },
    ]

    return {
        "hospital_name": "SmartHMS Tertiary Care & Research Hospital",
        "address": "Plot 14, Sector H-8/4, Islamabad (Main Campus) · 28-B Jail Road, Gulberg III, Lahore",
        "campuses": [
            {
                "name": "Islamabad Main Campus",
                "address": "Plot 14, Sector H-8/4, Islamabad",
                "phone": "+92 51 844 1122",
                "coordinates": {"lat": 33.6844, "lng": 73.0479},
            },
            {
                "name": "Lahore Clinical Wing",
                "address": "28-B Jail Road, Gulberg III, Lahore",
                "phone": "+92 42 357 88900",
                "coordinates": {"lat": 31.5204, "lng": 74.3587},
            },
        ],
        "emergency_ambulance_hotline": "1122 / +92 51 844 1122",
        "uan_number": "+92 51 111 762 784",
        "email": "care@smarthms.pk",
        "opd_timings": {
            "regular": "Mon–Sat: 08:30 AM – 07:00 PM",
            "sunday": "Sunday OPD: 09:00 AM – 03:00 PM",
            "emergency": "Emergency & Pharmacy: Open 24/7",
        },
        "floors": floors,
    }
