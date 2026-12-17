from contextlib import asynccontextmanager
from datetime import date
from decimal import Decimal
import logging
import os

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded
from sqlalchemy import func, text
from sqlalchemy.orm import Session

from app.auth import hash_password, limiter, pwd_context
from app.database import SessionLocal, get_db
from app.models import Doctor, DoctorAssistant, Patient, User
from app.routers import (
    admin_routes,
    ambulance_routes,
    appointment_routes,
    auth_routes,
    bed_routes,
    billing_sehat_routes,
    doctor_routes,
    pharmacy_machine_routes,
    search_routes,
)

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("smarthms.startup")


def seed_default_users() -> None:
    """
    Ensure pre-configured Admin, Doctors (+ Assistants), Receptionist, and Demo Patient
    accounts exist in MySQL with genuine passlib[bcrypt] hashes on application startup.
    """
    db = SessionLocal()
    try:
        default_accounts = [
            {
                "name": "Hospital Super Admin",
                "email": "admin@smarthms.pk",
                "password": os.getenv("SEED_ADMIN_PASSWORD", "Admin@1234"),
                "role": "admin",
                "phone": "0300-0000001",
            },
            {
                "name": "Dr. Ayesha Khan",
                "email": "doctor@smarthms.pk",
                "password": os.getenv("SEED_DOCTOR_PASSWORD", "Doctor@1234"),
                "role": "doctor",
                "phone": "0300-1112233",
                "doctor": {
                    "department": "Cardiology",
                    "specialization": "Interventional Cardiologist",
                    "consultation_fee": Decimal("2500.00"),
                    "available_days": "Mon-Sat, Sun OPD",
                    "timings": "09:00 AM - 03:00 PM",
                },
                "assistant": {
                    "name": "Bilal Khan",
                    "phone": "0300-5551122",
                    "cnic": "16101-9876543-1",
                    "shift_timings": "09:00 AM - 03:00 PM",
                },
            },
            {
                "name": "Dr. Hamza Tariq",
                "email": "dr.hamza@smarthms.pk",
                "password": os.getenv("SEED_DOCTOR_PASSWORD", "Doctor@1234"),
                "role": "doctor",
                "phone": "0300-4445566",
                "doctor": {
                    "department": "General Medicine",
                    "specialization": "MBBS, FCPS Medicine",
                    "consultation_fee": Decimal("1500.00"),
                    "available_days": "Mon-Sat",
                    "timings": "02:00 PM - 08:00 PM",
                },
                "assistant": {
                    "name": "Sara Ahmed",
                    "phone": "0301-5553344",
                    "cnic": "16101-4567890-2",
                    "shift_timings": "02:00 PM - 08:00 PM",
                },
            },
            {
                "name": "Hina Waqar",
                "email": "reception@smarthms.pk",
                "password": os.getenv("SEED_RECEPTION_PASSWORD", "Reception@1234"),
                "role": "receptionist",
                "phone": "0321-4490123",
            },
            {
                "name": "Clinical Pharmacist Zain",
                "email": "pharmacy@smarthms.pk",
                "password": os.getenv("SEED_PHARMACIST_PASSWORD", "Pharmacy@1234"),
                "role": "pharmacist",
                "phone": "0300-7778899",
            },
            {
                "name": "Muhammad Bilal",
                "email": "patient@smarthms.pk",
                "password": os.getenv("SEED_PATIENT_PASSWORD", "Patient@1234"),
                "role": "patient",
                "phone": "0333-9182736",
                "patient": {
                    "mr_number": "MR-1001",
                    "cnic": "16101-1234567-1",
                    "dob": date(1989, 4, 18),
                    "gender": "Male",
                    "blood_group": "B+",
                    "address": "House 14-B, Sheikh Maltoon Town",
                    "city": "Mardan",
                    "allergies": "Penicillin",
                    "payment_mode": "sehat_card",
                },
            },
        ]

        # Upgrade any non-bcrypt placeholder hashes left by raw SQL seeds
        all_users = db.query(User).all()
        seed_passwords_by_role = {
            "admin": os.getenv("SEED_ADMIN_PASSWORD", "Admin@1234"),
            "doctor": os.getenv("SEED_DOCTOR_PASSWORD", "Doctor@1234"),
            "receptionist": os.getenv("SEED_RECEPTION_PASSWORD", "Reception@1234"),
            "pharmacist": os.getenv("SEED_PHARMACIST_PASSWORD", "Pharmacy@1234"),
            "patient": os.getenv("SEED_PATIENT_PASSWORD", "Patient@1234"),
        }
        for existing in all_users:
            if pwd_context.identify(existing.password_hash) is None:
                fallback_pw = seed_passwords_by_role.get(existing.role, "SmartHMS@2026")
                existing.password_hash = hash_password(fallback_pw)
                db.add(existing)

        for acct in default_accounts:
            email_lower = acct["email"].lower()
            user = db.query(User).filter(func.lower(User.email) == email_lower).first()

            if user is None:
                user = User(
                    name=acct["name"],
                    email=email_lower,
                    password_hash=hash_password(acct["password"]),
                    role=acct["role"],
                    phone=acct["phone"],
                )
                db.add(user)
                db.flush()
            elif pwd_context.identify(user.password_hash) is None:
                user.password_hash = hash_password(acct["password"])
                db.add(user)

            # Ensure linked Doctor + DoctorAssistant records exist
            if acct["role"] == "doctor" and "doctor" in acct:
                doc = db.query(Doctor).filter(Doctor.user_id == user.id).first()
                if doc is None:
                    doc_cfg = acct["doctor"]
                    doc = Doctor(
                        user_id=user.id,
                        department=doc_cfg["department"],
                        specialization=doc_cfg["specialization"],
                        consultation_fee=doc_cfg["consultation_fee"],
                        available_days=doc_cfg["available_days"],
                        timings=doc_cfg["timings"],
                        is_on_leave=False,
                    )
                    db.add(doc)
                    db.flush()

                if "assistant" in acct:
                    assistant = db.query(DoctorAssistant).filter(DoctorAssistant.doctor_id == doc.id).first()
                    if assistant is None:
                        asst_cfg = acct["assistant"]
                        assistant = DoctorAssistant(
                            doctor_id=doc.id,
                            name=asst_cfg["name"],
                            phone=asst_cfg["phone"],
                            cnic=asst_cfg["cnic"],
                            shift_timings=asst_cfg["shift_timings"],
                            is_busy=False,
                        )
                        db.add(assistant)

            # Ensure linked Patient record exists
            if acct["role"] == "patient" and "patient" in acct:
                patient = db.query(Patient).filter(Patient.user_id == user.id).first()
                if patient is None:
                    pat_cfg = acct["patient"]
                    existing_mr = (
                        db.query(Patient).filter(Patient.mr_number == pat_cfg["mr_number"]).first()
                    )
                    mr_val = pat_cfg["mr_number"] if existing_mr is None else f"MR-{1000 + user.id}"
                    patient = Patient(
                        user_id=user.id,
                        mr_number=mr_val,
                        cnic=pat_cfg["cnic"],
                        dob=pat_cfg["dob"],
                        gender=pat_cfg["gender"],
                        blood_group=pat_cfg["blood_group"],
                        address=pat_cfg["address"],
                        city=pat_cfg["city"],
                        allergies=pat_cfg["allergies"],
                        payment_mode=pat_cfg["payment_mode"],
                        sehat_card_active=True,
                        sehat_card_remarks="Verified NADRA CNIC & Sehat Sahulat eligibility",
                    )
                    db.add(patient)

        db.commit()
        logger.info("SmartHMS default users, doctors, assistants, and patient records verified.")
    except Exception as exc:
        db.rollback()
        logger.warning("Startup seed_default_users skipped or failed (%s)", exc.__class__.__name__)
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app_instance: FastAPI):
    pass  # Demo seeding disabled
    yield


app = FastAPI(
    title="SmartHMS — Smart Hospital Management System (Pakistan Edition)",
    version="1.0.0",
    description=(
        "Production-ready hospital management backend with MySQL 8.0, JWT RBAC, "
        "FCFS OPD queue tokens, ward bed audit history, Sehat Card billing, "
        "WhatsApp medicine timetables, and Gemini AI clinic agents."
    ),
    lifespan=lifespan,
)

# Attach global slowapi limiter & structured 429 rate-limit response handler
app.state.limiter = limiter


@app.exception_handler(RateLimitExceeded)
async def rate_limit_exceeded_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    return JSONResponse(
        status_code=429,
        content={"detail": "Too many login attempts, try after 15 min"},
    )


# Configure CORS without pairing wildcard '*' with allow_credentials=True
raw_origins = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173",
)
allowed_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip() and origin.strip() != "*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"^https://([a-zA-Z0-9-]+\.)?(run\.app|web\.app|aistudio\.google\.com)$",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)

# Mount all feature routers
app.include_router(auth_routes.router)
app.include_router(appointment_routes.router)
app.include_router(doctor_routes.router)
app.include_router(bed_routes.router)
app.include_router(pharmacy_machine_routes.router)
app.include_router(ambulance_routes.router)
app.include_router(billing_sehat_routes.router)
app.include_router(admin_routes.router)
app.include_router(search_routes.router)


@app.get("/api/health", tags=["Health"])
def health_check(db: Session = Depends(get_db)) -> dict[str, str]:
    db.execute(text("SELECT 1"))
    return {"status": "ok", "service": "SmartHMS Backend", "database": "connected"}
