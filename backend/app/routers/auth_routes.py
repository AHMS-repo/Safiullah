import os
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.auth import (
    create_access_token,
    get_current_user,
    hash_password,
    is_account_locked,
    limiter,
    register_failed_login,
    reset_failed_logins,
    verify_password,
)
from app.database import get_db
from app.models import Doctor, Patient, User
from app.schemas import (
    LoginRequest,
    ProfileUpdateRequest,
    RegisterPatientRequest,
    TokenResponse,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _generate_next_mr_number(db: Session) -> str:
    """Generate sequential MR number starting from MR-1001 inside the active transaction."""
    existing_mrs = db.query(Patient.mr_number).with_for_update().all()
    max_num = 1000
    for (mr_val,) in existing_mrs:
        if mr_val and mr_val.startswith("MR-"):
            suffix = mr_val[3:]
            if suffix.isdigit():
                max_num = max(max_num, int(suffix))
    return f"MR-{max_num + 1}"


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_patient(payload: RegisterPatientRequest, db: Session = Depends(get_db)) -> TokenResponse:
    normalized_email = payload.email.strip().lower()
    existing_user = db.query(User).filter(func.lower(User.email) == normalized_email).first()
    if existing_user is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists",
        )

    new_user = User(
        name=payload.name,
        email=normalized_email,
        password_hash=hash_password(payload.password),
        role="patient",
        phone=payload.phone,
    )
    db.add(new_user)
    db.flush()

    mr_number = _generate_next_mr_number(db)
    new_patient = Patient(
        user_id=new_user.id,
        mr_number=mr_number,
        cnic=payload.cnic,
        dob=payload.dob,
        gender=payload.gender,
        blood_group=payload.blood_group,
        address=payload.address,
        city=payload.city,
        allergies=payload.allergies,
        payment_mode=payload.payment_mode,
    )
    db.add(new_patient)
    db.commit()
    db.refresh(new_user)

    token = create_access_token(new_user, mr_number=mr_number)
    return TokenResponse(
        access_token=token,
        role="patient",
        user_name=new_user.name,
        mr_number=mr_number,
    )


@router.post("/login", response_model=TokenResponse)
@limiter.limit("5/minute")
def login(request: Request, payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    normalized_email = payload.email.strip().lower()
    user = db.query(User).filter(func.lower(User.email) == normalized_email).first()

    if user is not None and is_account_locked(user):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts, try after 15 min",
        )

    if user is None or not verify_password(payload.password, user.password_hash):
        if user is not None:
            locked_now = register_failed_login(db, user)
            if locked_now:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many login attempts, try after 15 min",
                )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )

    reset_failed_logins(db, user)

    mr_number = None
    doctor_id = None
    department = None
    specialization = None

    if user.role == "patient":
        patient = db.query(Patient).filter(Patient.user_id == user.id).first()
        mr_number = patient.mr_number if patient else None
    elif user.role == "doctor":
        doctor = db.query(Doctor).filter(Doctor.user_id == user.id).first()
        if doctor is not None:
            doctor_id = doctor.id
            department = doctor.department
            specialization = doctor.specialization

    token = create_access_token(
        user,
        mr_number=mr_number,
        doctor_id=doctor_id,
        department=department,
        specialization=specialization,
    )
    return TokenResponse(
        access_token=token,
        role=user.role,  # type: ignore[arg-type]
        user_name=user.name,
        mr_number=mr_number,
        doctor_id=doctor_id,
        department=department,
        specialization=specialization,
    )


@router.post("/demo-login/{role}", response_model=TokenResponse)
def demo_login(role: str, db: Session = Depends(get_db)) -> TokenResponse:
    if os.getenv("ENABLE_DEMO_LOGIN", "true").strip().lower() != "true":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo login is disabled in this environment",
        )

    normalized_role = role.strip().lower()
    if normalized_role not in {"admin", "doctor", "receptionist", "pharmacist", "patient"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid demo role requested",
        )

    demo_emails = {
        "admin": "admin@smarthms.pk",
        "doctor": "doctor@smarthms.pk",
        "receptionist": "reception@smarthms.pk",
        "pharmacist": "pharmacy@smarthms.pk",
        "patient": "patient@smarthms.pk",
    }
    user = db.query(User).filter(func.lower(User.email) == demo_emails[normalized_role]).first()
    if user is None:
        user = db.query(User).filter(User.role == normalized_role).order_by(User.id.asc()).first()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No seeded demo user found for role '{normalized_role}'",
        )

    mr_number = None
    doctor_id = None
    department = None
    specialization = None

    if user.role == "patient":
        patient = db.query(Patient).filter(Patient.user_id == user.id).first()
        mr_number = patient.mr_number if patient else None
    elif user.role == "doctor":
        doctor = db.query(Doctor).filter(Doctor.user_id == user.id).first()
        if doctor is not None:
            doctor_id = doctor.id
            department = doctor.department
            specialization = doctor.specialization

    token = create_access_token(
        user,
        mr_number=mr_number,
        doctor_id=doctor_id,
        department=department,
        specialization=specialization,
    )
    return TokenResponse(
        access_token=token,
        role=user.role,  # type: ignore[arg-type]
        user_name=user.name,
        mr_number=mr_number,
        doctor_id=doctor_id,
        department=department,
        specialization=specialization,
    )


@router.patch("/profile")
def update_profile(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    if payload.phone is not None:
        current_user.phone = payload.phone
    if payload.new_password is not None:
        current_user.password_hash = hash_password(payload.new_password)

    doctor_info: dict[str, Any] = {}
    if current_user.role == "doctor":
        doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
        if doctor is not None:
            if payload.timings is not None:
                doctor.timings = payload.timings
            if payload.available_days is not None:
                doctor.available_days = payload.available_days
            db.add(doctor)
            doctor_info = {
                "timings": doctor.timings,
                "available_days": doctor.available_days,
            }

    db.add(current_user)
    db.commit()
    db.refresh(current_user)

    return {
        "message": "Profile updated successfully",
        "user": {
            "id": current_user.id,
            "name": current_user.name,
            "email": current_user.email,
            "role": current_user.role,
            "phone": current_user.phone,
            **doctor_info,
        },
    }
