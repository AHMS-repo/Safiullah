-- SmartHMS — Realistic Pakistani Hospital Seed Data
-- Pre-configured Demo Credentials (hashed via passlib[bcrypt] on FastAPI startup if seeded with placeholder):
--   Admin:        admin@smarthms.pk     / Admin@1234
--   Doctor 1:     doctor@smarthms.pk    / Doctor@1234    (Dr. Ayesha Khan - Cardiology)
--   Doctor 2:     dr.hamza@smarthms.pk  / Doctor@1234    (Dr. Hamza Tariq - General Medicine)
--   Receptionist: reception@smarthms.pk / Reception@1234
--   Pharmacist:   pharmacy@smarthms.pk  / Pharmacy@1234
--   Patient:      patient@smarthms.pk   / Patient@1234   (MR-1001)

USE smarthms_db;

INSERT INTO users (id, name, email, password_hash, role, phone, failed_login_attempts, locked_until) VALUES
  (1, 'Hospital Super Admin', 'admin@smarthms.pk', 'SEED_HASH_REPLACED_AT_STARTUP', 'admin', '0300-0000001', 0, NULL),
  (2, 'Dr. Ayesha Khan', 'doctor@smarthms.pk', 'SEED_HASH_REPLACED_AT_STARTUP', 'doctor', '0300-1112233', 0, NULL),
  (3, 'Dr. Hamza Tariq', 'dr.hamza@smarthms.pk', 'SEED_HASH_REPLACED_AT_STARTUP', 'doctor', '0300-4445566', 0, NULL),
  (4, 'Dr. Kamran Qureshi', 'kamran.qureshi@smarthms.pk', 'SEED_HASH_REPLACED_AT_STARTUP', 'doctor', '+92 333 4190800', 0, NULL),
  (5, 'Dr. Sadia Khan', 'sadia.khan@smarthms.pk', 'SEED_HASH_REPLACED_AT_STARTUP', 'doctor', '+92 345 9201400', 0, NULL),
  (6, 'Hina Waqar', 'reception@smarthms.pk', 'SEED_HASH_REPLACED_AT_STARTUP', 'receptionist', '0321-4490123', 0, NULL),
  (7, 'Muhammad Bilal', 'patient@smarthms.pk', 'SEED_HASH_REPLACED_AT_STARTUP', 'patient', '0333-9182736', 0, NULL),
  (8, 'Fatima Noor', 'fatima.noor@gmail.com', 'SEED_HASH_REPLACED_AT_STARTUP', 'patient', '0300-7731904', 0, NULL),
  (9, 'Zain ul Abideen', 'zain.abideen@gmail.com', 'SEED_HASH_REPLACED_AT_STARTUP', 'patient', '0312-2291847', 0, NULL),
  (10, 'Amina Shehzad', 'amina.shehzad@gmail.com', 'SEED_HASH_REPLACED_AT_STARTUP', 'patient', '0302-9918204', 0, NULL),
  (11, 'Clinical Pharmacist Zain', 'pharmacy@smarthms.pk', 'SEED_HASH_REPLACED_AT_STARTUP', 'pharmacist', '0300-7778899', 0, NULL);

INSERT INTO doctors (id, user_id, department, specialization, consultation_fee, available_days, timings, is_on_leave) VALUES
  (1, 2, 'Cardiology', 'Interventional Cardiologist', 2500.00, 'Mon-Sat, Sun OPD', '09:00 AM - 03:00 PM', FALSE),
  (2, 3, 'General Medicine', 'MBBS, FCPS Medicine', 1500.00, 'Mon-Sat', '02:00 PM - 08:00 PM', FALSE),
  (3, 4, 'Orthopedics', 'Joint Replacement & Trauma Surgery', 3200.00, 'Tue-Sun', '11:00 AM - 05:00 PM', FALSE),
  (4, 5, 'Neurology', 'Stroke & Epilepsy Specialist', 3500.00, 'Mon-Sat', '02:00 PM - 07:00 PM', FALSE);

INSERT INTO doctor_assistants (id, doctor_id, name, phone, cnic, shift_timings, is_busy) VALUES
  (1, 1, 'Bilal Khan', '0300-5551122', '16101-9876543-1', '09:00 AM - 03:00 PM', FALSE),
  (2, 2, 'Sara Ahmed', '0301-5553344', '16101-4567890-2', '02:00 PM - 08:00 PM', FALSE),
  (3, 3, 'Usman Raza', '+92 333 4190821', '37405-7723104-5', '10:30 AM - 05:30 PM', TRUE),
  (4, 4, 'Farhan Gillani', '+92 345 9201445', '61101-8891203-3', '01:30 PM - 07:30 PM', FALSE);

INSERT INTO patients (id, user_id, mr_number, cnic, dob, gender, blood_group, address, city, allergies, payment_mode, sehat_card_active, sehat_card_approved_by, sehat_card_updated_at, sehat_card_remarks) VALUES
  (1, 7, 'MR-1001', '16101-1234567-1', '1989-04-18', 'Male', 'B+', 'House 14-B, Sheikh Maltoon Town', 'Mardan', 'Penicillin', 'sehat_card', TRUE, 1, NOW(), 'Verified NADRA CNIC & Sehat Sahulat eligibility'),
  (2, 8, 'MR-1002', '61101-7731904-2', '1997-09-12', 'Female', 'O+', 'Flat 8, F-10 Markaz', 'Islamabad', 'None', 'sehat_card', TRUE, 1, NOW(), 'Verified NADRA CNIC'),
  (3, 9, 'MR-1003', '37405-2291847-5', '1972-11-05', 'Male', 'A+', 'Street 12, Chaklala Scheme III', 'Rawalpindi', 'Sulfa drugs', 'self_pay', FALSE, NULL, NULL, 'Self-pay patient — Sehat Card not activated'),
  (4, 10, 'MR-1004', '35201-9918204-8', '2020-02-20', 'Female', 'AB+', 'House 91, DHA Phase 5', 'Lahore', 'None', 'sehat_card', TRUE, 1, NOW(), 'Verified family B-Form / CNIC');

INSERT INTO appointments (id, patient_id, doctor_id, appointment_date, booking_type, booked_at, token_number, status) VALUES
  (1, 1, 1, CURDATE(), 'online', DATE_SUB(NOW(), INTERVAL 3 HOUR), 1, 'in_progress'),
  (2, 2, 1, CURDATE(), 'online', DATE_SUB(NOW(), INTERVAL 2 HOUR), 2, 'waiting'),
  (3, 3, 1, CURDATE(), 'walk_in', DATE_SUB(NOW(), INTERVAL 1 HOUR), 3, 'waiting'),
  (4, 4, 2, CURDATE(), 'online', DATE_SUB(NOW(), INTERVAL 4 HOUR), 1, 'completed'),
  (5, 2, 4, DATE_SUB(CURDATE(), INTERVAL 10 DAY), 'online', DATE_SUB(NOW(), INTERVAL 10 DAY), 1, 'completed'),
  (6, 3, 3, DATE_SUB(CURDATE(), INTERVAL 25 DAY), 'walk_in', DATE_SUB(NOW(), INTERVAL 25 DAY), 1, 'completed');

INSERT INTO pharmacy_inventory (id, medicine_name, generic_name, stock_quantity, unit_price, in_stock) VALUES
  (1, 'Norvasc 5mg', 'Amlodipine', 420, 45.00, TRUE),
  (2, 'Crestor 10mg', 'Rosuvastatin', 310, 95.00, TRUE),
  (3, 'Augmentin 625mg', 'Amoxicillin/Clavulanate', 260, 85.00, TRUE),
  (4, 'Panadol 500mg', 'Paracetamol', 1200, 12.00, TRUE),
  (5, 'Glucophage 500mg', 'Metformin', 540, 18.00, TRUE),
  (6, 'Risek 20mg', 'Omeprazole', 680, 32.00, TRUE),
  (7, 'Concor 5mg', 'Bisoprolol', 0, 52.00, FALSE);

INSERT INTO prescriptions (id, appointment_id, diagnosis, medicines_json, whatsapp_sent, dispense_status, dispensed_by, dispensed_at, pharmacy_bill_amount) VALUES
  (
    1,
    1,
    'Essential Hypertension Stage 1 — Blood Pressure Optimization',
    JSON_ARRAY(
      JSON_OBJECT('name', 'Norvasc 5mg', 'dosage', '1-0-0 (Morning)', 'meal_timing', 'After Breakfast', 'days', 30, 'in_hospital_pharmacy', TRUE),
      JSON_OBJECT('name', 'Concor 5mg', 'dosage', '0-0-1 (Night)', 'meal_timing', 'After Dinner', 'days', 30, 'in_hospital_pharmacy', FALSE)
    ),
    TRUE,
    'pending',
    NULL,
    NULL,
    0.00
  );

INSERT INTO wards_beds (id, floor_name, ward_name, room_number, bed_number, daily_charge, status, current_patient_id) VALUES
  (1, 'First Floor', 'ICU', 'ICU-101', 'ICU-B01', 18000.00, 'occupied', 1),
  (2, 'First Floor', 'ICU', 'ICU-101', 'ICU-B02', 18000.00, 'available', NULL),
  (3, 'First Floor', 'General Ward', 'GW-104', 'GW-B01', 4500.00, 'available', NULL),
  (4, 'First Floor', 'General Ward', 'GW-104', 'GW-B02', 4500.00, 'cleaning', NULL),
  (5, 'Second Floor', 'Private Room', 'PR-201', 'PR-B01', 12000.00, 'occupied', 3),
  (6, 'Second Floor', 'Private Room', 'PR-202', 'PR-B02', 12000.00, 'available', NULL),
  (7, 'Second Floor', 'General Ward', 'GW-205', 'GW-B03', 4500.00, 'available', NULL),
  (8, 'Third Floor', 'Private Room', 'PR-301', 'PR-B03', 14000.00, 'available', NULL),
  (9, 'Third Floor', 'ICU', 'ICU-302', 'ICU-B03', 20000.00, 'available', NULL);

INSERT INTO bed_booking_history (id, bed_id, patient_id, disease_name, admit_time, discharge_time, status) VALUES
  (1, 1, 1, 'Coronary Angioplasty Observation', DATE_SUB(NOW(), INTERVAL 2 DAY), NULL, 'active'),
  (2, 5, 3, 'Total Knee Replacement Post-Op', DATE_SUB(NOW(), INTERVAL 1 DAY), NULL, 'active'),
  (3, 2, 2, 'Acute Migraine & Dehydration', DATE_SUB(NOW(), INTERVAL 15 DAY), DATE_SUB(NOW(), INTERVAL 12 DAY), 'discharged');

INSERT INTO diagnostic_machines (id, machine_name, room_no, fee, is_available) VALUES
  (1, 'MRI 3-Tesla', 'RAD-G01', 18500.00, TRUE),
  (2, 'CT Scan 128-Slice', 'RAD-G02', 12500.00, TRUE),
  (3, 'Digital X-Ray', 'RAD-G03', 2200.00, TRUE),
  (4, 'Color Doppler Ultrasound', 'RAD-G04', 3500.00, TRUE),
  (5, '12-Lead ECG & Echo', 'CARD-102', 3000.00, TRUE);

INSERT INTO lab_reports (id, appointment_id, patient_id, machine_id, test_name, status, result_summary, report_file_url) VALUES
  (1, 1, 1, 5, '12-Lead ECG & Transthoracic Echo', 'completed', 'Normal sinus rhythm, EF 58%, mild LVH.', '/reports/mr-1001-ecg.pdf'),
  (2, 2, 2, 1, 'Brain MRI Without Contrast', 'pending', NULL, NULL);

INSERT INTO ambulances (id, vehicle_no, driver_name, driver_phone, status, last_dispatch_note) VALUES
  (1, 'ICT-AMB-112', 'Tariq Jamil', '+92 300 5511223', 'available', 'Stationed at Sector H-8/4 Emergency Bay'),
  (2, 'LHR-AMB-204', 'Imran Abbas', '+92 321 8844112', 'on_call', 'Cardiac transfer from Gulberg III to Main ICU'),
  (3, 'ICT-AMB-309', 'Nadeem Akram', '+92 333 7711990', 'maintenance', 'Oxygen manifold calibration');

-- 13. ONLY Approved Sehat Sahulat Card Diseases & Operations
INSERT INTO sehat_card_diseases (id, disease_or_operation_name, department, coverage_limit, is_active) VALUES
  (1, 'Coronary Angioplasty (PCI) & Stenting', 'Cardiology', 1000000.00, TRUE),
  (2, 'Coronary Artery Bypass Grafting (CABG)', 'Cardiology', 1000000.00, TRUE),
  (3, 'Total Knee / Hip Joint Replacement', 'Orthopedics', 750000.00, TRUE),
  (4, 'Acute Ischemic Stroke Thrombolysis', 'Neurology', 650000.00, TRUE),
  (5, 'Neonatal ICU (NICU) Phototherapy & Sepsis Care', 'Pediatrics', 500000.00, TRUE),
  (6, 'Cesarean Section (Emergency Obstetric Care)', 'Gynecology', 350000.00, TRUE),
  (7, 'Hemodialysis & Renal Transplant Package', 'General Medicine', 1000000.00, TRUE);

INSERT INTO invoices (id, patient_id, appointment_id, payment_mode, sehat_card_cnic, treatment_description, consultation_fee, bed_charges, machine_lab_charges, pharmacy_charges, total_amount, payment_status, closing_date) VALUES
  (1, 1, 1, 'sehat_card', '16101-1234567-1', 'Coronary Angioplasty (PCI) & Stenting + 2 days ICU observation', 2500.00, 36000.00, 3000.00, 2700.00, 44200.00, 'paid', CURDATE()),
  (2, 3, 3, 'self_pay', NULL, 'Orthopedic consultation & knee pre-op workup', 3200.00, 12000.00, 2200.00, 1450.00, 18850.00, 'paid', CURDATE()),
  (3, 2, 5, 'sehat_card', '61101-7731904-2', 'Acute Ischemic Stroke Thrombolysis observation', 3500.00, 18000.00, 18500.00, 1900.00, 41900.00, 'paid', DATE_SUB(CURDATE(), INTERVAL 10 DAY)),
  (4, 4, 4, 'sehat_card', '35201-9918204-8', 'General Medicine OPD evaluation & Hemodialysis workup', 1500.00, 0.00, 0.00, 950.00, 2450.00, 'paid', CURDATE());
