import re
from datetime import date, datetime
from decimal import Decimal
from typing import Literal, Optional

import bleach
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

CNIC_REGEX = re.compile(r"^\d{5}-\d{7}-\d{1}$")
PHONE_REGEX = re.compile(r"^(?:\+92|0)?[\s-]?3\d{2}[\s-]?\d{7}$|^\+92\s?\d{2,3}\s?\d{6,8}$")


def sanitize_clean_text(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = bleach.clean(str(value), tags=[], attributes={}, strip=True)
    return cleaned.strip()


# ---------------------------------------------------------------------------
# Auth & User Schemas
# ---------------------------------------------------------------------------
class RegisterPatientRequest(BaseModel):
    name: str = Field(..., min_length=3, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    phone: str = Field(..., min_length=10, max_length=25)
    cnic: str = Field(..., min_length=15, max_length=15)
    dob: date
    gender: Literal["Male", "Female", "Other"]
    blood_group: Literal["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"]
    address: str = Field(..., min_length=5, max_length=255)
    city: str = Field(..., min_length=2, max_length=80)
    allergies: Optional[str] = Field(default=None, max_length=255)
    payment_mode: Literal["sehat_card", "self_pay"] = "self_pay"

    @field_validator("name", "address", "city", "allergies", mode="before")
    @classmethod
    def clean_strings(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_clean_text(v)

    @field_validator("cnic")
    @classmethod
    def validate_cnic(cls, v: str) -> str:
        if not CNIC_REGEX.match(v.strip()):
            raise ValueError("CNIC must match Pakistani 13-digit format: 35202-4819203-1")
        return v.strip()

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        val = v.strip()
        if not PHONE_REGEX.match(val):
            raise ValueError("Invalid Pakistani phone number format")
        return val


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: Literal["admin", "doctor", "receptionist", "pharmacist", "patient"]
    user_name: str
    mr_number: Optional[str] = None
    doctor_id: Optional[int] = None
    department: Optional[str] = None
    specialization: Optional[str] = None


class ProfileUpdateRequest(BaseModel):
    phone: Optional[str] = Field(default=None, min_length=10, max_length=25)
    timings: Optional[str] = Field(default=None, min_length=4, max_length=120)
    available_days: Optional[str] = Field(default=None, min_length=3, max_length=120)
    new_password: Optional[str] = Field(default=None, min_length=8, max_length=128)

    @field_validator("timings", "available_days", mode="before")
    @classmethod
    def clean_profile_text(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_clean_text(v)

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        val = v.strip()
        if not PHONE_REGEX.match(val):
            raise ValueError("Invalid phone number format")
        return val


# ---------------------------------------------------------------------------
# Appointments & Queue Schemas
# ---------------------------------------------------------------------------
class BookAppointmentRequest(BaseModel):
    patient_id: Optional[int] = Field(default=None, gt=0)
    doctor_id: int = Field(..., gt=0)
    appointment_date: date
    booking_type: Literal["online", "walk_in"]


class AppointmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_id: int
    doctor_id: int
    appointment_date: date
    booking_type: str
    booked_at: datetime
    token_number: int
    status: str


# ---------------------------------------------------------------------------
# Prescriptions & AI Agent Schemas
# ---------------------------------------------------------------------------
class MedicineItemInput(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    dosage: str = Field(..., min_length=2, max_length=80)
    meal_timing: str = Field(..., min_length=2, max_length=80)
    days: int = Field(..., ge=1, le=365)

    @field_validator("name", "dosage", "meal_timing", mode="before")
    @classmethod
    def clean_med_fields(cls, v: str) -> str:
        return sanitize_clean_text(v) or ""


class PrescribeRequest(BaseModel):
    appointment_id: int = Field(..., gt=0)
    diagnosis: str = Field(..., min_length=3, max_length=2000)
    medicines: list[MedicineItemInput] = Field(..., min_length=1, max_length=25)

    @field_validator("diagnosis", mode="before")
    @classmethod
    def clean_diagnosis(cls, v: str) -> str:
        return sanitize_clean_text(v) or ""


class DoctorLeaveRequest(BaseModel):
    reason: Optional[str] = Field(default="Urgent clinical schedule change", max_length=300)
    reschedule_date: Optional[date] = None

    @field_validator("reason", mode="before")
    @classmethod
    def clean_reason(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_clean_text(v)


class AssistantWebhookRequest(BaseModel):
    doctor_id: int = Field(..., gt=0)
    patient_phone: str = Field(..., min_length=10, max_length=25)
    incoming_message: str = Field(..., min_length=1, max_length=1000)

    @field_validator("incoming_message", mode="before")
    @classmethod
    def clean_msg(cls, v: str) -> str:
        return sanitize_clean_text(v) or ""


# ---------------------------------------------------------------------------
# Beds & Ward Management Schemas
# ---------------------------------------------------------------------------
class AdmitPatientRequest(BaseModel):
    bed_id: int = Field(..., gt=0)
    patient_id: int = Field(..., gt=0)
    disease_name: str = Field(..., min_length=3, max_length=160)

    @field_validator("disease_name", mode="before")
    @classmethod
    def clean_disease(cls, v: str) -> str:
        return sanitize_clean_text(v) or ""


# ---------------------------------------------------------------------------
# Pharmacy, Diagnostic Machines & Ambulances
# ---------------------------------------------------------------------------
class PharmacyCreateUpdate(BaseModel):
    medicine_name: str = Field(..., min_length=2, max_length=150)
    generic_name: str = Field(..., min_length=2, max_length=150)
    stock_quantity: int = Field(..., ge=0, le=1000000)
    unit_price: Decimal = Field(..., gt=Decimal("0"))
    in_stock: Optional[bool] = None

    @field_validator("medicine_name", "generic_name", mode="before")
    @classmethod
    def clean_pharma(cls, v: str) -> str:
        return sanitize_clean_text(v) or ""


class PharmacyInventoryPatchRequest(BaseModel):
    medicine_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    generic_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    stock_quantity: Optional[int] = Field(default=None, ge=0, le=1000000)
    unit_price: Optional[Decimal] = Field(default=None, gt=Decimal("0"))
    in_stock: Optional[bool] = None

    @field_validator("medicine_name", "generic_name", mode="before")
    @classmethod
    def clean_pharma_patch(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_clean_text(v)


class DispensePrescriptionRequest(BaseModel):
    quantity_overrides: Optional[dict[str, int]] = None


class MachineCreateUpdate(BaseModel):
    machine_name: str = Field(..., min_length=2, max_length=120)
    room_no: str = Field(..., min_length=2, max_length=30)
    fee: Decimal = Field(..., gt=Decimal("0"))
    is_available: bool = True

    @field_validator("machine_name", "room_no", mode="before")
    @classmethod
    def clean_machine(cls, v: str) -> str:
        return sanitize_clean_text(v) or ""


class AmbulanceCreateRequest(BaseModel):
    vehicle_no: str = Field(..., min_length=3, max_length=30)
    driver_name: str = Field(..., min_length=3, max_length=120)
    driver_phone: str = Field(..., min_length=10, max_length=25)
    status: Literal["available", "on_call", "maintenance"] = "available"
    last_dispatch_note: Optional[str] = Field(default=None, max_length=255)

    @field_validator("vehicle_no", "driver_name", "last_dispatch_note", mode="before")
    @classmethod
    def clean_amb(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_clean_text(v)


class AmbulanceStatusUpdate(BaseModel):
    status: Literal["available", "on_call", "maintenance"]
    last_dispatch_note: Optional[str] = Field(default=None, max_length=255)

    @field_validator("last_dispatch_note", mode="before")
    @classmethod
    def clean_note(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_clean_text(v)


# ---------------------------------------------------------------------------
# Billing & Sehat Card Schemas
# ---------------------------------------------------------------------------
class GenerateInvoiceRequest(BaseModel):
    patient_id: int = Field(..., gt=0)
    appointment_id: Optional[int] = Field(default=None, gt=0)
    payment_mode: Literal["sehat_card", "self_pay"]
    sehat_card_cnic: Optional[str] = Field(default=None, min_length=15, max_length=15)
    sehat_disease_id: Optional[int] = Field(default=None, gt=0)
    treatment_description: str = Field(..., min_length=4, max_length=2000)
    consultation_fee: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0"))
    bed_charges: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0"))
    machine_lab_charges: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0"))
    pharmacy_charges: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0"))
    payment_status: Literal["paid", "unpaid"] = "paid"

    @field_validator("treatment_description", mode="before")
    @classmethod
    def clean_treatment(cls, v: str) -> str:
        return sanitize_clean_text(v) or ""

    @field_validator("sehat_card_cnic")
    @classmethod
    def validate_sehat_cnic(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        if not CNIC_REGEX.match(v.strip()):
            raise ValueError("Sehat Card CNIC must match format: 35202-4819203-1")
        return v.strip()


# ---------------------------------------------------------------------------
# Admin Doctor Creation & Sehat Card Activation Schemas
# ---------------------------------------------------------------------------
class AdminCreateDoctorRequest(BaseModel):
    name: str = Field(..., min_length=3, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    phone: str = Field(..., min_length=10, max_length=25)
    department: str = Field(..., min_length=2, max_length=100)
    specialization: str = Field(..., min_length=2, max_length=150)
    consultation_fee: Decimal = Field(..., gt=Decimal("0"))
    available_days: str = Field(default="Mon-Sat", min_length=3, max_length=120)
    timings: str = Field(default="09:00 AM - 03:00 PM", min_length=4, max_length=120)
    assistant_name: str = Field(..., min_length=3, max_length=120)
    assistant_phone: str = Field(..., min_length=10, max_length=25)
    assistant_cnic: str = Field(..., min_length=15, max_length=15)
    assistant_shift_timings: str = Field(default="09:00 AM - 03:00 PM", min_length=4, max_length=120)

    @field_validator(
        "name",
        "department",
        "specialization",
        "available_days",
        "timings",
        "assistant_name",
        "assistant_shift_timings",
        mode="before",
    )
    @classmethod
    def clean_doctor_fields(cls, v: str) -> str:
        return sanitize_clean_text(v) or ""

    @field_validator("phone", "assistant_phone")
    @classmethod
    def validate_doctor_phones(cls, v: str) -> str:
        val = v.strip()
        if not PHONE_REGEX.match(val):
            raise ValueError("Invalid Pakistani phone number format")
        return val

    @field_validator("assistant_cnic")
    @classmethod
    def validate_assistant_cnic(cls, v: str) -> str:
        val = v.strip()
        if not CNIC_REGEX.match(val):
            raise ValueError("Assistant CNIC must match format: 16101-9876543-1")
        return val


class SehatCardToggleRequest(BaseModel):
    is_active: bool
    remarks: Optional[str] = Field(default=None, max_length=255)

    @field_validator("remarks", mode="before")
    @classmethod
    def clean_remarks(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_clean_text(v)
