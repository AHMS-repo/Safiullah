from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import require_role
from app.database import get_db
from app.models import Ambulance, User
from app.schemas import AmbulanceCreateRequest, AmbulanceStatusUpdate

router = APIRouter(prefix="/api/ambulances", tags=["24/7 Ambulance Fleet"])


@router.get("")
def list_ambulances(db: Session = Depends(get_db)) -> dict[str, Any]:
    ambulances = db.query(Ambulance).order_by(Ambulance.id.asc()).all()
    available_count = sum(1 for a in ambulances if a.status == "available")
    return {
        "helpline": "+92 51 111 244 244",
        "total_units": len(ambulances),
        "available_units": available_count,
        "ambulances": [
            {
                "id": amb.id,
                "vehicle_no": amb.vehicle_no,
                "driver_name": amb.driver_name,
                "driver_phone": amb.driver_phone,
                "status": amb.status,
                "last_dispatch_note": amb.last_dispatch_note,
            }
            for amb in ambulances
        ],
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def add_ambulance(
    payload: AmbulanceCreateRequest,
    current_user: User = Depends(require_role("admin")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    existing = db.query(Ambulance).filter(Ambulance.vehicle_no == payload.vehicle_no).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Ambulance with vehicle_no '{payload.vehicle_no}' already exists",
        )

    amb = Ambulance(
        vehicle_no=payload.vehicle_no,
        driver_name=payload.driver_name,
        driver_phone=payload.driver_phone,
        status=payload.status,
        last_dispatch_note=payload.last_dispatch_note,
    )
    db.add(amb)
    db.commit()
    db.refresh(amb)
    return {
        "id": amb.id,
        "vehicle_no": amb.vehicle_no,
        "driver_name": amb.driver_name,
        "driver_phone": amb.driver_phone,
        "status": amb.status,
        "last_dispatch_note": amb.last_dispatch_note,
    }


@router.patch("/{ambulance_id}/status")
def update_ambulance_status(
    ambulance_id: int,
    payload: AmbulanceStatusUpdate,
    current_user: User = Depends(require_role("admin", "receptionist")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    amb = db.query(Ambulance).filter(Ambulance.id == ambulance_id).first()
    if amb is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ambulance unit not found")

    amb.status = payload.status
    if payload.last_dispatch_note is not None:
        amb.last_dispatch_note = payload.last_dispatch_note
    db.add(amb)
    db.commit()
    db.refresh(amb)

    return {
        "id": amb.id,
        "vehicle_no": amb.vehicle_no,
        "driver_name": amb.driver_name,
        "driver_phone": amb.driver_phone,
        "status": amb.status,
        "last_dispatch_note": amb.last_dispatch_note,
    }
