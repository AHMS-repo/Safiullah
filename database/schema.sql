-- SmartHMS — Smart Hospital Management System (Pakistan Edition)
-- MySQL 8.0 Schema (14 Normalized Clinical & Operational Tables)

CREATE DATABASE IF NOT EXISTS smarthms_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE smarthms_db;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS invoices;
DROP TABLE IF EXISTS sehat_card_diseases;
DROP TABLE IF EXISTS ambulances;
DROP TABLE IF EXISTS lab_reports;
DROP TABLE IF EXISTS diagnostic_machines;
DROP TABLE IF EXISTS pharmacy_inventory;
DROP TABLE IF EXISTS bed_booking_history;
DROP TABLE IF EXISTS wards_beds;
DROP TABLE IF EXISTS prescriptions;
DROP TABLE IF EXISTS appointments;
DROP TABLE IF EXISTS patients;
DROP TABLE IF EXISTS doctor_assistants;
DROP TABLE IF EXISTS doctors;
DROP TABLE IF EXISTS users;

SET FOREIGN_KEY_CHECKS = 1;

-- 1. Users (Auth, RBAC, Brute-Force Lockout)
CREATE TABLE users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'doctor', 'receptionist', 'pharmacist', 'patient') NOT NULL,
  phone VARCHAR(25) NOT NULL,
  failed_login_attempts INT NOT NULL DEFAULT 0,
  locked_until DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Doctors
CREATE TABLE doctors (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  department VARCHAR(100) NOT NULL,
  specialization VARCHAR(150) NOT NULL,
  consultation_fee DECIMAL(10, 2) NOT NULL,
  available_days VARCHAR(120) NOT NULL,
  timings VARCHAR(120) NOT NULL,
  is_on_leave BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (id),
  UNIQUE KEY uq_doctors_user_id (user_id),
  KEY idx_doctors_department (department),
  CONSTRAINT fk_doctors_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Doctor Assistants (1:1 or Multi-Assistant Pairing)
CREATE TABLE doctor_assistants (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  doctor_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  phone VARCHAR(25) NOT NULL,
  cnic VARCHAR(15) NOT NULL,
  shift_timings VARCHAR(120) NOT NULL,
  is_busy BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (id),
  KEY idx_assistants_doctor (doctor_id),
  CONSTRAINT fk_assistants_doctor
    FOREIGN KEY (doctor_id) REFERENCES doctors (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Patients (MR-1001+, Pakistani CNIC, Sehat Card Eligibility)
CREATE TABLE patients (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  mr_number VARCHAR(20) NOT NULL,
  cnic VARCHAR(15) NOT NULL,
  dob DATE NOT NULL,
  gender VARCHAR(20) NOT NULL,
  blood_group VARCHAR(10) NOT NULL,
  address VARCHAR(255) NOT NULL,
  city VARCHAR(80) NOT NULL,
  allergies VARCHAR(255) NULL,
  payment_mode ENUM('sehat_card', 'self_pay') NOT NULL DEFAULT 'self_pay',
  sehat_card_active BOOLEAN NOT NULL DEFAULT FALSE,
  sehat_card_approved_by BIGINT UNSIGNED NULL,
  sehat_card_updated_at DATETIME NULL,
  sehat_card_remarks VARCHAR(255) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_patients_user_id (user_id),
  UNIQUE KEY uq_patients_mr_number (mr_number),
  KEY idx_patients_cnic (cnic),
  CONSTRAINT fk_patients_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_patients_sehat_approved_by
    FOREIGN KEY (sehat_card_approved_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Appointments (Strict Non-Jumping Queue per Doctor/Date)
CREATE TABLE appointments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  patient_id BIGINT UNSIGNED NOT NULL,
  doctor_id BIGINT UNSIGNED NOT NULL,
  appointment_date DATE NOT NULL,
  booking_type ENUM('online', 'walk_in') NOT NULL,
  booked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  token_number INT NOT NULL,
  status ENUM('waiting', 'in_progress', 'completed', 'cancelled') NOT NULL DEFAULT 'waiting',
  PRIMARY KEY (id),
  UNIQUE KEY uq_doctor_date_token (doctor_id, appointment_date, token_number),
  KEY idx_appointments_queue (doctor_id, appointment_date, booked_at),
  KEY idx_appointments_patient (patient_id),
  CONSTRAINT fk_appointments_patient
    FOREIGN KEY (patient_id) REFERENCES patients (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_appointments_doctor
    FOREIGN KEY (doctor_id) REFERENCES doctors (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Prescriptions (JSON Medicine Schedule + WhatsApp Status)
CREATE TABLE prescriptions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  appointment_id BIGINT UNSIGNED NOT NULL,
  diagnosis TEXT NOT NULL,
  medicines_json JSON NOT NULL,
  whatsapp_sent BOOLEAN NOT NULL DEFAULT FALSE,
  dispense_status ENUM('pending', 'dispensed', 'partial_external') NOT NULL DEFAULT 'pending',
  dispensed_by BIGINT UNSIGNED NULL,
  dispensed_at DATETIME NULL,
  pharmacy_bill_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_prescriptions_appointment (appointment_id),
  KEY idx_prescriptions_dispense_status (dispense_status),
  CONSTRAINT fk_prescriptions_appointment
    FOREIGN KEY (appointment_id) REFERENCES appointments (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_prescriptions_dispensed_by
    FOREIGN KEY (dispensed_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Wards & Beds (Floor/Ward/Room Inventory)
CREATE TABLE wards_beds (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  floor_name ENUM('First Floor', 'Second Floor', 'Third Floor') NOT NULL,
  ward_name ENUM('ICU', 'General Ward', 'Private Room') NOT NULL,
  room_number VARCHAR(30) NOT NULL,
  bed_number VARCHAR(30) NOT NULL,
  daily_charge DECIMAL(10, 2) NOT NULL,
  status ENUM('available', 'occupied', 'cleaning') NOT NULL DEFAULT 'available',
  current_patient_id BIGINT UNSIGNED NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_wards_beds_bed_number (bed_number),
  KEY idx_wards_beds_status (floor_name, status),
  CONSTRAINT fk_wards_beds_patient
    FOREIGN KEY (current_patient_id) REFERENCES patients (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Bed Booking History (Full Audit Trail)
CREATE TABLE bed_booking_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  bed_id BIGINT UNSIGNED NOT NULL,
  patient_id BIGINT UNSIGNED NOT NULL,
  disease_name VARCHAR(160) NOT NULL,
  admit_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  discharge_time DATETIME NULL,
  status ENUM('active', 'discharged') NOT NULL DEFAULT 'active',
  PRIMARY KEY (id),
  KEY idx_bed_history_bed (bed_id, admit_time),
  KEY idx_bed_history_patient (patient_id),
  CONSTRAINT fk_bed_history_bed
    FOREIGN KEY (bed_id) REFERENCES wards_beds (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_bed_history_patient
    FOREIGN KEY (patient_id) REFERENCES patients (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Pharmacy Inventory
CREATE TABLE pharmacy_inventory (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  medicine_name VARCHAR(150) NOT NULL,
  generic_name VARCHAR(150) NOT NULL,
  stock_quantity INT NOT NULL DEFAULT 0,
  unit_price DECIMAL(10, 2) NOT NULL,
  in_stock BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pharmacy_medicine_name (medicine_name),
  KEY idx_pharmacy_generic (generic_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Diagnostic Machines
CREATE TABLE diagnostic_machines (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  machine_name VARCHAR(120) NOT NULL,
  room_no VARCHAR(30) NOT NULL,
  fee DECIMAL(10, 2) NOT NULL,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (id),
  KEY idx_machines_available (is_available)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Lab & Diagnostic Reports
CREATE TABLE lab_reports (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  appointment_id BIGINT UNSIGNED NOT NULL,
  patient_id BIGINT UNSIGNED NOT NULL,
  machine_id BIGINT UNSIGNED NULL,
  test_name VARCHAR(150) NOT NULL,
  status ENUM('pending', 'completed') NOT NULL DEFAULT 'pending',
  result_summary TEXT NULL,
  report_file_url VARCHAR(255) NULL,
  PRIMARY KEY (id),
  KEY idx_lab_reports_appointment (appointment_id),
  KEY idx_lab_reports_patient (patient_id),
  CONSTRAINT fk_lab_reports_appointment
    FOREIGN KEY (appointment_id) REFERENCES appointments (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_lab_reports_patient
    FOREIGN KEY (patient_id) REFERENCES patients (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_lab_reports_machine
    FOREIGN KEY (machine_id) REFERENCES diagnostic_machines (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Ambulances
CREATE TABLE ambulances (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  vehicle_no VARCHAR(30) NOT NULL,
  driver_name VARCHAR(120) NOT NULL,
  driver_phone VARCHAR(25) NOT NULL,
  status ENUM('available', 'on_call', 'maintenance') NOT NULL DEFAULT 'available',
  last_dispatch_note VARCHAR(255) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_ambulances_vehicle_no (vehicle_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Sehat Card Approved Diseases & Operations ONLY
CREATE TABLE sehat_card_diseases (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  disease_or_operation_name VARCHAR(180) NOT NULL,
  department VARCHAR(100) NOT NULL,
  coverage_limit DECIMAL(12, 2) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sehat_disease_name (disease_or_operation_name),
  KEY idx_sehat_department (department)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Invoices & Financial Closings
CREATE TABLE invoices (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  patient_id BIGINT UNSIGNED NOT NULL,
  appointment_id BIGINT UNSIGNED NULL,
  payment_mode ENUM('sehat_card', 'self_pay') NOT NULL,
  sehat_card_cnic VARCHAR(15) NULL,
  treatment_description TEXT NOT NULL,
  consultation_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  bed_charges DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  machine_lab_charges DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  pharmacy_charges DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(12, 2) NOT NULL,
  payment_status ENUM('paid', 'unpaid') NOT NULL DEFAULT 'unpaid',
  closing_date DATE NOT NULL,
  PRIMARY KEY (id),
  KEY idx_invoices_closing_date (closing_date, payment_mode),
  KEY idx_invoices_patient (patient_id),
  CONSTRAINT fk_invoices_patient
    FOREIGN KEY (patient_id) REFERENCES patients (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_invoices_appointment
    FOREIGN KEY (appointment_id) REFERENCES appointments (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
