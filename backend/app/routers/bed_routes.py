from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_role
from app.database import get_db
from app.models import BedBookingHistory, Patient, User, WardBed
from app.schemas import AdmitPatientRequest

router = APIRouter(prefix="/api/beds", tags=["Wards & Bed Management"])


@router.get("")
def get_beds_overview(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    beds = (
        db.query(WardBed)
        .options(joinedload(WardBed.current_patient).joinedload(Patient.user))
        .order_by(WardBed.floor_name.asc(), WardBed.room_number.asc(), WardBed.bed_number.asc())
        .all()
    )

    total_beds = len(beds)
    occupied_beds = sum(1 for b in beds if b.status == "occupied")
    available_beds = sum(1 for b in beds if b.status == "available")
    cleaning_beds = sum(1 for b in beds if b.status == "cleaning")
    occupied_pct = round((occupied_beds / total_beds) * 100, 1) if total_beds > 0 else 0.0

    floors: dict[str, dict[str, list[dict[str, Any]]]] = {}
    for bed in beds:
        floor_rooms = floors.setdefault(bed.floor_name, {})
        room_beds = floor_rooms.setdefault(bed.room_number, [])
        patient_obj = bed.current_patient
        room_beds.append(
            {
                "id": bed.id,
                "floor_name": bed.floor_name,
                "ward_name": bed.ward_name,
                "room_number": bed.room_number,
                "bed_number": bed.bed_number,
                "daily_charge": float(bed.daily_charge),
                "status": bed.status,
                "current_patient": (
                    {
                        "patient_id": patient_obj.id,
                        "mr_number": patient_obj.mr_number,
                        "name": patient_obj.user.name if patient_obj.user else "Patient",
                    }
                    if patient_obj is not None
                    else None
                ),
            }
        )

    return {
        "summary": {
            "total_beds": total_beds,
            "occupied_beds": occupied_beds,
            "available_beds": available_beds,
            "cleaning_beds": cleaning_beds,
            "occupied_percentage": occupied_pct,
        },
        "floors": floors,
    }


@router.post("/admit", status_code=status.HTTP_201_CREATED)
def admit_patient_to_bed(
    payload: AdmitPatientRequest,
    current_user: User = Depends(require_role("admin", "doctor", "receptionist")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    bed = (
        db.query(WardBed)
        .filter(WardBed.id == payload.bed_id)
        .with_for_update()
        .first()
    )
    if bed is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bed not found")
    if bed.status != "available":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Bed {bed.bed_number} is currently '{bed.status}' and cannot be assigned",
        )

    patient = (
        db.query(Patient)
        .options(joinedload(Patient.user))
        .filter(Patient.id == payload.patient_id)
        .first()
    )
    if patient is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found")

    bed.status = "occupied"
    bed.current_patient_id = patient.id
    history = BedBookingHistory(
        bed_id=bed.id,
        patient_id=patient.id,
        disease_name=payload.disease_name,
        status="active",
    )
    db.add(bed)
    db.add(history)
    db.commit()
    db.refresh(history)

    return {
        "message": f"Patient {patient.mr_number} admitted to {bed.bed_number}",
        "bed_id": bed.id,
        "bed_number": bed.bed_number,
        "floor_name": bed.floor_name,
        "ward_name": bed.ward_name,
        "room_number": bed.room_number,
        "patient_name": patient.user.name if patient.user else "Patient",
        "mr_number": patient.mr_number,
        "history_id": history.id,
        "admit_time": history.admit_time.isoformat(),
    }


@router.post("/discharge/{bed_id}")
def discharge_patient_from_bed(
    bed_id: int,
    current_user: User = Depends(require_role("admin", "doctor", "receptionist")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    bed = (
        db.query(WardBed)
        .filter(WardBed.id == bed_id)
        .with_for_update()
        .first()
    )
    if bed is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bed not found")

    active_history = (
        db.query(BedBookingHistory)
        .filter(
            BedBookingHistory.bed_id == bed.id,
            BedBookingHistory.status == "active",
        )
        .order_by(BedBookingHistory.admit_time.desc())
        .first()
    )
    if bed.status != "occupied" and active_history is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Bed {bed.bed_number} does not have an active admission",
        )

    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
    if active_history is not None:
        active_history.discharge_time = now_utc
        active_history.status = "discharged"
        db.add(active_history)

    bed.current_patient_id = None
    bed.status = "available"
    db.add(bed)
    db.commit()

    return {
        "message": f"Bed {bed.bed_number} discharged and marked available",
        "bed_id": bed.id,
        "bed_number": bed.bed_number,
        "status": bed.status,
        "discharge_time": now_utc.isoformat(),
    }


@router.get("/{bed_id}/history")
def get_bed_audit_history(
    bed_id: int,
    current_user: User = Depends(require_role("admin", "doctor", "receptionist")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    bed = db.query(WardBed).filter(WardBed.id == bed_id).first()
    if bed is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bed not found")

    records = (
        db.query(BedBookingHistory)
        .options(joinedload(BedBookingHistory.patient).joinedload(Patient.user))
        .filter(BedBookingHistory.bed_id == bed_id)
        .order_by(BedBookingHistory.admit_time.desc())
        .all()
    )

    return {
        "bed": {
            "id": bed.id,
            "bed_number": bed.bed_number,
            "floor_name": bed.floor_name,
            "ward_name": bed.ward_name,
            "room_number": bed.room_number,
            "status": bed.status,
        },
        "history": [
            {
                "history_id": rec.id,
                "patient_id": rec.patient_id,
                "mr_number": rec.patient.mr_number if rec.patient else None,
                "patient_name": rec.patient.user.name if rec.patient and rec.patient.user else "Patient",
                "disease_name": rec.disease_name,
                "admit_time": rec.admit_time.isoformat(),
                "discharge_time": rec.discharge_time.isoformat() if rec.discharge_time else None,
                "status": rec.status,
            }
            for rec in records
        ],
    }
