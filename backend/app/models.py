from datetime import date, datetime
from decimal import Decimal
from typing import Any, Optional

from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(190), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(
        Enum("admin", "doctor", "receptionist", "pharmacist", "patient", name="user_role_enum"),
        nullable=False,
        index=True,
    )
    phone: Mapped[str] = mapped_column(String(25), nullable=False)
    failed_login_attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    locked_until: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())

    doctor_profile: Mapped[Optional["Doctor"]] = relationship("Doctor", back_populates="user", uselist=False)
    patient_profile: Mapped[Optional["Patient"]] = relationship(
        "Patient",
        back_populates="user",
        uselist=False,
        foreign_keys="[Patient.user_id]",
    )


class Doctor(Base):
    __tablename__ = "doctors"

    id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    department: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    specialization: Mapped[str] = mapped_column(String(150), nullable=False)
    consultation_fee: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    available_days: Mapped[str] = mapped_column(String(120), nullable=False)
    timings: Mapped[str] = mapped_column(String(120), nullable=False)
    is_on_leave: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    user: Mapped["User"] = relationship("User", back_populates="doctor_profile")
    assistants: Mapped[list["DoctorAssistant"]] = relationship("DoctorAssistant", back_populates="doctor")
    appointments: Mapped[list["Appointment"]] = relationship("Appointment", back_populates="doctor")


class DoctorAssistant(Base):
    __tablename__ = "doctor_assistants"

    id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    doctor_id: Mapped[int] = mapped_column(ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    phone: Mapped[str] = mapped_column(String(25), nullable=False)
    cnic: Mapped[str] = mapped_column(String(15), nullable=False)
    shift_timings: Mapped[str] = mapped_column(String(120), nullable=False)
    is_busy: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    doctor: Mapped["Doctor"] = relationship("Doctor", back_populates="assistants")


class Patient(Base):
    __tablename__ = "patients"

    id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    mr_number: Mapped[str] = mapped_column(String(20), unique=True, nullable=False, index=True)
    cnic: Mapped[str] = mapped_column(String(15), nullable=False, index=True)
    dob: Mapped[date] = mapped_column(Date, nullable=False)
    gender: Mapped[str] = mapped_column(String(20), nullable=False)
    blood_group: Mapped[str] = mapped_column(String(10), nullable=False)
    address: Mapped[str] = mapped_column(String(255), nullable=False)
    city: Mapped[str] = mapped_column(String(80), nullable=False)
    allergies: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    payment_mode: Mapped[str] = mapped_column(
        Enum("sehat_card", "self_pay", name="patient_payment_mode_enum"),
        nullable=False,
        default="self_pay",
    )
    sehat_card_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    sehat_card_approved_by: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    sehat_card_updated_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    sehat_card_remarks: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    user: Mapped["User"] = relationship(
        "User",
        back_populates="patient_profile",
        foreign_keys=[user_id],
    )
    sehat_approved_by_user: Mapped[Optional["User"]] = relationship(
        "User",
        foreign_keys=[sehat_card_approved_by],
    )
    appointments: Mapped[list["Appointment"]] = relationship("Appointment", back_populates="patient")
    bed_histories: Mapped[list["BedBookingHistory"]] = relationship("BedBookingHistory", back_populates="patient")
    invoices: Mapped[list["Invoice"]] = relationship("Invoice", back_populates="patient")


class Appointment(Base):
    __tablename__ = "appointments"
    __table_args__ = (
        UniqueConstraint("doctor_id", "appointment_date", "token_number", name="uq_doctor_date_token"),
    )

    id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    doctor_id: Mapped[int] = mapped_column(ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False, index=True)
    appointment_date: Mapped[date] = mapped_column(Date, nullable=False)
    booking_type: Mapped[str] = mapped_column(
        Enum("online", "walk_in", name="booking_type_enum"),
        nullable=False,
    )
    booked_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    token_number: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(
        Enum("waiting", "in_progress", "completed", "cancelled", name="appointment_status_enum"),
        nullable=False,
        default="waiting",
    )

    patient: Mapped["Patient"] = relationship("Patient", back_populates="appointments")
    doctor: Mapped["Doctor"] = relationship("Doctor", back_populates="appointments")
    prescriptions: Mapped[list["Prescription"]] = relationship("Prescription", back_populates="appointment")
    lab_reports: Mapped[list["LabReport"]] = relationship("LabReport", back_populates="appointment")


class Prescription(Base):
    __tablename__ = "prescriptions"

    id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    appointment_id: Mapped[int] = mapped_column(ForeignKey("appointments.id", ondelete="CASCADE"), nullable=False, index=True)
    diagnosis: Mapped[str] = mapped_column(Text, nullable=False)
    medicines_json: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False)
    whatsapp_sent: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    dispense_status: Mapped[str] = mapped_column(
        Enum("pending", "dispensed", "partial_external", name="dispense_status_enum"),
        nullable=False,
        default="pending",
    )
    dispensed_by: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    dispensed_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    pharmacy_bill_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())

    appointment: Mapped["Appointment"] = relationship("Appointment", back_populates="prescriptions")
    dispensed_by_user: Mapped[Optional["User"]] = relationship("User", foreign_keys=[dispensed_by])


class WardBed(Base):
    __tablename__ = "wards_beds"

    id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    floor_name: Mapped[str] = mapped_column(
        Enum("First Floor", "Second Floor", "Third Floor", name="floor_name_enum"),
        nullable=False,
    )
    ward_name: Mapped[str] = mapped_column(
        Enum("ICU", "General Ward", "Private Room", name="ward_name_enum"),
        nullable=False,
    )
    room_number: Mapped[str] = mapped_column(String(30), nullable=False)
    bed_number: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    daily_charge: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    status: Mapped[str] = mapped_column(
        Enum("available", "occupied", "cleaning", name="bed_status_enum"),
        nullable=False,
        default="available",
    )
    current_patient_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("patients.id", ondelete="SET NULL"),
        nullable=True,
    )

    current_patient: Mapped[Optional["Patient"]] = relationship("Patient")
    booking_history: Mapped[list["BedBookingHistory"]] = relationship("BedBookingHistory", back_populates="bed")


class BedBookingHistory(Base):
    __tablename__ = "bed_booking_history"

    id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    bed_id: Mapped[int] = mapped_column(ForeignKey("wards_beds.id", ondelete="CASCADE"), nullable=False, index=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    disease_name: Mapped[str] = mapped_column(String(160), nullable=False)
    admit_time: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    discharge_time: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    status: Mapped[str] = mapped_column(
        Enum("active", "discharged", name="bed_history_status_enum"),
        nullable=False,
        default="active",
    )

    bed: Mapped["WardBed"] = relationship("WardBed", back_populates="booking_history")
    patient: Mapped["Patient"] = relationship("Patient", back_populates="bed_histories")


class PharmacyInventory(Base):
    __tablename__ = "pharmacy_inventory"

    id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    medicine_name: Mapped[str] = mapped_column(String(150), unique=True, nullable=False)
    generic_name: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    stock_quantity: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    unit_price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    in_stock: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class DiagnosticMachine(Base):
    __tablename__ = "diagnostic_machines"

    id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    machine_name: Mapped[str] = mapped_column(String(120), nullable=False)
    room_no: Mapped[str] = mapped_column(String(30), nullable=False)
    fee: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    is_available: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class LabReport(Base):
    __tablename__ = "lab_reports"

    id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    appointment_id: Mapped[int] = mapped_column(ForeignKey("appointments.id", ondelete="CASCADE"), nullable=False, index=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    machine_id: Mapped[Optional[int]] = mapped_column(ForeignKey("diagnostic_machines.id", ondelete="SET NULL"), nullable=True)
    test_name: Mapped[str] = mapped_column(String(150), nullable=False)
    status: Mapped[str] = mapped_column(
        Enum("pending", "completed", name="lab_report_status_enum"),
        nullable=False,
        default="pending",
    )
    result_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    report_file_url: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    appointment: Mapped["Appointment"] = relationship("Appointment", back_populates="lab_reports")
    patient: Mapped["Patient"] = relationship("Patient")
    machine: Mapped[Optional["DiagnosticMachine"]] = relationship("DiagnosticMachine")


class Ambulance(Base):
    __tablename__ = "ambulances"

    id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    vehicle_no: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    driver_name: Mapped[str] = mapped_column(String(120), nullable=False)
    driver_phone: Mapped[str] = mapped_column(String(25), nullable=False)
    status: Mapped[str] = mapped_column(
        Enum("available", "on_call", "maintenance", name="ambulance_status_enum"),
        nullable=False,
        default="available",
    )
    last_dispatch_note: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)


class SehatCardDisease(Base):
    __tablename__ = "sehat_card_diseases"

    id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    disease_or_operation_name: Mapped[str] = mapped_column(String(180), unique=True, nullable=False)
    department: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    coverage_limit: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class Invoice(Base):
    __tablename__ = "invoices"

    id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    appointment_id: Mapped[Optional[int]] = mapped_column(ForeignKey("appointments.id", ondelete="SET NULL"), nullable=True)
    payment_mode: Mapped[str] = mapped_column(
        Enum("sehat_card", "self_pay", name="invoice_payment_mode_enum"),
        nullable=False,
    )
    sehat_card_cnic: Mapped[Optional[str]] = mapped_column(String(15), nullable=True)
    treatment_description: Mapped[str] = mapped_column(Text, nullable=False)
    consultation_fee: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    bed_charges: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    machine_lab_charges: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    pharmacy_charges: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    total_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    payment_status: Mapped[str] = mapped_column(
        Enum("paid", "unpaid", name="payment_status_enum"),
        nullable=False,
        default="unpaid",
    )
    closing_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)

    patient: Mapped["Patient"] = relationship("Patient", back_populates="invoices")
    appointment: Mapped[Optional["Appointment"]] = relationship("Appointment")
