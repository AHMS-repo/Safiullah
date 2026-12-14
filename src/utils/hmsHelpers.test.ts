import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCNIC,
  generateMRNumber,
  validatePatientRegistration,
  filterDoctors,
  groupDoctorsByDepartment,
  canAccessRoute,
  calculateSehatCardCoverage,
  getDashboardHomeForRole,
  computePharmacistDashboardKPIs,
  dispensePrescriptionLocally,
  filterPharmacyInventory,
  enrichPrescriptionsQueue,
  performLocalGlobalSearch,
} from './hmsHelpers';

test('formatCNIC formats 13 digits into Pakistani CNIC pattern', () => {
  assert.equal(formatCNIC('3520248192031'), '35202-4819203-1');
  assert.equal(formatCNIC('35202'), '35202');
  assert.equal(formatCNIC('3520248192'), '35202-48192');
});

test('generateMRNumber increments highest existing MR number', () => {
  assert.equal(generateMRNumber(['MR-1001', 'MR-1004', 'MR-1002']), 'MR-1005');
  assert.equal(generateMRNumber([]), 'MR-1001');
});

test('validatePatientRegistration catches invalid fields and passes valid Pakistani patient data', () => {
  const invalid = validatePatientRegistration({ name: 'A', email: 'bad', cnic: '123' });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.cnic);

  const valid = validatePatientRegistration({
    name: 'Zainab Fatima',
    email: 'zainab@example.pk',
    password: 'password123',
    phone: '0300-4455667',
    cnic: '35202-7654321-9',
    dob: '1994-08-14',
    gender: 'Female',
    bloodGroup: 'O+',
    address: 'House 22, Model Town',
    city: 'Lahore',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('filterDoctors matches doctor, assistant name, or department', () => {
  const sample = [
    { name: 'Dr. Tariq Mahmood', department: 'Cardiology', assistant: { name: 'Bilal Ahmed', phone: '+92 300 5412890' } },
    { name: 'Dr. Ayesha Siddiqui', department: 'Pediatrics', assistant: { name: 'Sana Tariq', phone: '+92 321 8845120' } },
  ];
  assert.equal(filterDoctors(sample, 'Bilal', 'All').length, 1);
  assert.equal(filterDoctors(sample, '', 'Pediatrics').length, 1);
  assert.equal(filterDoctors(sample, 'Sana', 'Cardiology').length, 0);
});

test('canAccessRoute enforces role-based access control including pharmacist', () => {
  assert.equal(canAccessRoute('admin', ['admin']), true);
  assert.equal(canAccessRoute('patient', ['admin']), false);
  assert.equal(canAccessRoute('doctor', ['doctor', 'admin']), true);
  assert.equal(canAccessRoute('pharmacist', ['pharmacist', 'admin']), true);
  assert.equal(canAccessRoute('pharmacist', ['admin']), false);
  assert.equal(canAccessRoute('doctor', ['pharmacist', 'admin']), false);
  assert.equal(canAccessRoute(null, ['patient']), false);
});

test('calculateSehatCardCoverage computes covered and payable amounts', () => {
  assert.deepEqual(calculateSehatCardCoverage(3500, true, 845000), {
    coveredPkr: 3500,
    patientPayablePkr: 0,
    newRemainingPkr: 841500,
  });
  assert.deepEqual(calculateSehatCardCoverage(5000, false, 845000), {
    coveredPkr: 0,
    patientPayablePkr: 5000,
    newRemainingPkr: 845000,
  });
  assert.deepEqual(calculateSehatCardCoverage(10000, true, 4000), {
    coveredPkr: 4000,
    patientPayablePkr: 6000,
    newRemainingPkr: 0,
  });
});

test('getDashboardHomeForRole maps all 5 roles cleanly', () => {
  assert.equal(getDashboardHomeForRole('admin'), '/admin');
  assert.equal(getDashboardHomeForRole('doctor'), '/doctor');
  assert.equal(getDashboardHomeForRole('receptionist'), '/reception');
  assert.equal(getDashboardHomeForRole('pharmacist'), '/pharmacy/dashboard');
  assert.equal(getDashboardHomeForRole('patient'), '/patient');
});

test('groupDoctorsByDepartment groups doctors under department metadata', () => {
  const docs = [
    { id: '1', name: 'Dr. A', department: 'Cardiology' },
    { id: '2', name: 'Dr. B', department: 'Cardiology' },
    { id: '3', name: 'Dr. C', department: 'Neurology' },
  ];
  const meta = [
    { id: 'Cardiology', name: 'Cardiology & Cardiac Surgery', floor: 'Wing A · 1st Floor' },
  ];
  const grouped = groupDoctorsByDepartment(docs, meta);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].departmentName, 'Cardiology & Cardiac Surgery');
  assert.equal(grouped[0].doctors.length, 2);
  assert.equal(grouped[1].departmentName, 'Neurology');
});

test('computePharmacistDashboardKPIs counts stock, low-stock alerts (<10), and pending queue', () => {
  const inventory = [
    { id: 1, medicine_name: 'Tab. Panadol 500mg', generic_name: 'Paracetamol', stock_quantity: 80, unit_price: 5, in_stock: true },
    { id: 2, medicine_name: 'Tab. Augmentin 625mg', generic_name: 'Co-Amoxiclav', stock_quantity: 6, unit_price: 45, in_stock: true },
    { id: 3, medicine_name: 'Inj. Enoxaparin 40mg', generic_name: 'Enoxaparin', stock_quantity: 0, unit_price: 950, in_stock: false },
  ];
  const prescriptions = [
    { prescription_id: 101, dispense_status: 'pending' },
    { prescription_id: 100, dispense_status: 'dispensed' },
  ];
  const kpis = computePharmacistDashboardKPIs(inventory, prescriptions, 'Clinical Pharmacist Zain');
  assert.equal(kpis.total_medicines, 3);
  assert.equal(kpis.in_stock_count, 2);
  assert.equal(kpis.out_of_stock_count, 1);
  assert.equal(kpis.pending_prescriptions_count, 1);
  assert.equal(kpis.low_stock_alerts.length, 2);
  assert.equal(kpis.low_stock_alerts[0].id, 3);
});

test('dispensePrescriptionLocally deducts stock, flags empty stock out_of_stock, and calculates pharmacy bill', () => {
  const inventory = [
    { id: 1, medicine_name: 'Tab. Ascard 75mg', generic_name: 'Aspirin', stock_quantity: 10, unit_price: 6, in_stock: true },
    { id: 2, medicine_name: 'Tab. Concor 5mg', generic_name: 'Bisoprolol', stock_quantity: 5, unit_price: 30, in_stock: true },
  ];
  const prescriptions = [
    {
      prescription_id: 201,
      appointment_id: 12,
      dispense_status: 'pending',
      created_at: '2026-12-14T08:00:00',
      medicines_json: [
        { name: 'Tab. Ascard 75mg', dosage: '1-0-0', meal_timing: 'After Meal', days: 5 },
        { name: 'Tab. Concor 5mg', dosage: '1-0-0', meal_timing: 'Before Breakfast', days: 5 },
        { name: 'Tab. Plavix 75mg', dosage: '0-1-0', meal_timing: 'After Lunch', days: 5 },
      ],
    },
  ];

  const enriched = enrichPrescriptionsQueue(prescriptions, inventory);
  assert.equal(enriched[0].medicines_json[0].status_label, 'Hospital Pharmacy mein Available');
  assert.equal(enriched[0].medicines_json[2].status_label, 'Mojood Nahi — Bahar se Mangwayein');

  const outcome = dispensePrescriptionLocally(201, prescriptions, inventory, 'Clinical Pharmacist Zain', 5);
  assert.equal(outcome.success, true);
  assert.ok(outcome.result && outcome.updatedInventory);
  assert.equal(outcome.result.dispense_status, 'partial_external');
  assert.equal(outcome.result.pharmacy_bill_amount, 5 * 6 + 5 * 30);

  const updatedConcor = outcome.updatedInventory.find((i) => i.id === 2);
  assert.ok(updatedConcor);
  assert.equal(updatedConcor.stock_quantity, 0);
  assert.equal(updatedConcor.in_stock, false);
});

test('filterPharmacyInventory filters by search term and stock bucket', () => {
  const inventory = [
    { id: 1, medicine_name: 'Tab. Panadol 500mg', generic_name: 'Paracetamol', stock_quantity: 120, unit_price: 5, in_stock: true },
    { id: 2, medicine_name: 'Tab. Augmentin 625mg', generic_name: 'Co-Amoxiclav', stock_quantity: 4, unit_price: 45, in_stock: true },
    { id: 3, medicine_name: 'Inj. Enoxaparin 40mg', generic_name: 'Enoxaparin', stock_quantity: 0, unit_price: 950, in_stock: false },
  ];
  assert.equal(filterPharmacyInventory(inventory, 'paracetamol', 'all').length, 1);
  assert.equal(filterPharmacyInventory(inventory, '', 'in_stock').length, 2);
  assert.equal(filterPharmacyInventory(inventory, '', 'low_stock').length, 2);
  assert.equal(filterPharmacyInventory(inventory, '', 'out_of_stock').length, 1);
});

test('performLocalGlobalSearch enforces min query length and role-aware privacy', () => {
  const datasets = {
    doctors: [{ id: 'doc-1', name: 'Dr. Tariq Mahmood', department: 'Cardiology', feePkr: 3500 }],
    medicines: [{ id: 1, medicine_name: 'Tab. Panadol 500mg', generic_name: 'Paracetamol', stock_quantity: 200, unit_price: 5, in_stock: true }],
    machines: [{ id: 1, machine_name: 'MRI 3-Tesla', room_no: 'RAD-G01', fee: 18500, is_available: true }],
    sehat_card_diseases: [{ id: 1, disease_or_operation_name: 'Coronary Angioplasty (PCI)', department: 'Cardiology' }],
    patients: [{ mr_number: 'MR-1001', patientName: 'Muhammad Bilal Khan', cnic: '35202-4819203-1', city: 'Lahore', sehatCard: true }],
    beds: [{ bed_id: 1, floor_name: 'First Floor', ward_name: 'ICU', room_number: 'ICU-101', bed_number: 'ICU-B01', status: 'occupied' }],
    ambulances: [{ id: 1, vehicle_no: 'ICT-AMB-112', driver_name: 'Tariq Jamil', driver_phone: '+92 300 5511223', status: 'available' }],
  };

  // Query < 2 chars returns empty
  const shortRes = performLocalGlobalSearch('a', 'admin', datasets);
  assert.equal(shortRes.doctors.length, 0);

  // Public / patient never receives staff-only categories even if matching
  const publicPatientRes = performLocalGlobalSearch('MR-1001', 'patient', datasets);
  assert.equal(publicPatientRes.is_staff, false);
  assert.equal(publicPatientRes.patients.length, 0);

  const publicBedRes = performLocalGlobalSearch('ICU', null, datasets);
  assert.equal(publicBedRes.beds.length, 0);

  // Public sees doctors, medicines, machines, sehat_card_diseases
  const publicMedRes = performLocalGlobalSearch('Panadol', null, datasets);
  assert.equal(publicMedRes.medicines.length, 1);
  assert.equal(publicMedRes.medicines[0].availability_note, 'Available in Hospital Pharmacy');

  // Staff sees patients, beds, ambulances
  const staffPatientRes = performLocalGlobalSearch('MR-1001', 'receptionist', datasets);
  assert.equal(staffPatientRes.is_staff, true);
  assert.equal(staffPatientRes.patients.length, 1);
  assert.equal(staffPatientRes.patients[0].mr_number, 'MR-1001');

  const staffBedRes = performLocalGlobalSearch('ICU-B01', 'doctor', datasets);
  assert.equal(staffBedRes.beds.length, 1);

  const staffAmbRes = performLocalGlobalSearch('ICT-AMB', 'admin', datasets);
  assert.equal(staffAmbRes.ambulances.length, 1);
});

