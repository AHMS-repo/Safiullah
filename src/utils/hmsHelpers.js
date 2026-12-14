export const VALID_ROLES = ['admin', 'doctor', 'receptionist', 'pharmacist', 'patient'];

export function formatCNIC(rawValue = '') {
  const digits = String(rawValue).replace(/\D/g, '').slice(0, 13);
  if (digits.length <= 5) {
    return digits;
  }
  if (digits.length <= 12) {
    return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  }
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

export function generateMRNumber(existingNumbers = []) {
  const numericParts = existingNumbers
    .map((mr) => {
      const match = /^MR-(\d+)$/i.exec(String(mr || '').trim());
      return match ? Number(match[1]) : null;
    })
    .filter((n) => Number.isFinite(n));

  const highest = numericParts.length > 0 ? Math.max(...numericParts) : 1000;
  return `MR-${highest + 1}`;
}

export function validatePatientRegistration(formData = {}) {
  const errors = {};
  const name = String(formData.name || '').trim();
  const email = String(formData.email || '').trim();
  const password = String(formData.password || '');
  const phone = String(formData.phone || '').trim();
  const cnic = String(formData.cnic || '').trim();
  const dob = String(formData.dob || '').trim();
  const gender = String(formData.gender || '').trim();
  const bloodGroup = String(formData.bloodGroup || '').trim();
  const address = String(formData.address || '').trim();
  const city = String(formData.city || '').trim();

  if (name.length < 3) {
    errors.name = 'Full name must be at least 3 characters.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }
  if (!/^(\+92|0)?3\d{2}[\s-]?\d{7}$/.test(phone)) {
    errors.phone = 'Use a valid Pakistani mobile number (e.g. 0300-1234567 or +92 300 1234567).';
  }
  if (!/^\d{5}-\d{7}-\d{1}$/.test(cnic)) {
    errors.cnic = 'CNIC must match 13-digit format (e.g. 35202-4819203-1).';
  }
  if (!dob) {
    errors.dob = 'Date of birth is required.';
  }
  if (!gender) {
    errors.gender = 'Select gender.';
  }
  if (!bloodGroup) {
    errors.bloodGroup = 'Select blood group.';
  }
  if (address.length < 5) {
    errors.address = 'Enter complete street address.';
  }
  if (city.length < 2) {
    errors.city = 'City is required.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function filterDoctors(doctors = [], query = '', department = 'All') {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  const normalizedDept = String(department || 'All').trim();

  return doctors.filter((doc) => {
    const matchesDept = normalizedDept === 'All' || doc.department === normalizedDept;
    if (!matchesDept) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    const haystack = [
      doc.name,
      doc.department,
      doc.designation,
      doc.qualifications,
      doc.assistant?.name,
      doc.assistant?.phone,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });
}

export function groupDoctorsByDepartment(doctors = [], departmentMeta = []) {
  const metaLookup = new Map(departmentMeta.map((d) => [d.id, d]));
  const groups = new Map();

  doctors.forEach((doc) => {
    const key = doc.department || 'General';
    if (!groups.has(key)) {
      const meta = metaLookup.get(key);
      groups.set(key, {
        departmentId: key,
        departmentName: meta?.name || key,
        floor: meta?.floor || 'Main OPD Wing',
        doctors: [],
      });
    }
    groups.get(key).doctors.push(doc);
  });

  return Array.from(groups.values());
}

export function canAccessRoute(userRole, allowedRoles = []) {
  if (!userRole || !VALID_ROLES.includes(userRole)) {
    return false;
  }
  if (!Array.isArray(allowedRoles) || allowedRoles.length === 0) {
    return true;
  }
  return allowedRoles.includes(userRole);
}

export function calculateSehatCardCoverage(billAmountPkr, isCovered, remainingLimitPkr) {
  const amount = Math.max(0, Number(billAmountPkr) || 0);
  const limit = Math.max(0, Number(remainingLimitPkr) || 0);

  if (!isCovered || limit === 0) {
    return {
      coveredPkr: 0,
      patientPayablePkr: amount,
      newRemainingPkr: limit,
    };
  }

  const coveredPkr = Math.min(amount, limit);
  return {
    coveredPkr,
    patientPayablePkr: amount - coveredPkr,
    newRemainingPkr: limit - coveredPkr,
  };
}

export function getDashboardHomeForRole(role) {
  switch (role) {
    case 'admin':
      return '/admin';
    case 'doctor':
      return '/doctor';
    case 'receptionist':
      return '/reception';
    case 'pharmacist':
      return '/pharmacy/dashboard';
    case 'patient':
      return '/patient';
    default:
      return '/login';
  }
}

export function matchPharmacyInventoryItem(medicineName = '', inventoryItems = []) {
  const key = String(medicineName || '').trim().toLowerCase();
  if (!key) {
    return null;
  }
  return (
    inventoryItems.find((inv) => {
      const name = String(inv.medicine_name || '').toLowerCase();
      const generic = String(inv.generic_name || '').toLowerCase();
      return (
        name.includes(key) ||
        generic.includes(key) ||
        (name.length > 0 && key.includes(name))
      );
    }) || null
  );
}

export function estimateMedicineDispenseQuantity(medItem = {}) {
  const explicitQty = Number(medItem.quantity);
  if (Number.isInteger(explicitQty) && explicitQty > 0) {
    return explicitQty;
  }
  const days = Math.max(1, parseInt(medItem.days, 10) || 1);
  const dosageStr = String(medItem.dosage || '');
  const doseMatch = /(\d+)\s*-\s*(\d+)\s*-\s*(\d+)/.exec(dosageStr);
  if (doseMatch) {
    const dailyDoses =
      Number(doseMatch[1]) + Number(doseMatch[2]) + Number(doseMatch[3]);
    if (dailyDoses > 0) {
      return dailyDoses * days;
    }
  }
  return days;
}

export function computePharmacistDashboardKPIs(
  inventoryItems = [],
  prescriptions = [],
  pharmacistName = 'Clinical Pharmacist Zain'
) {
  const total_medicines = inventoryItems.length;
  const in_stock_count = inventoryItems.filter(
    (m) => Boolean(m.in_stock) && Number(m.stock_quantity) > 0
  ).length;
  const out_of_stock_count = inventoryItems.filter(
    (m) => !m.in_stock || Number(m.stock_quantity) === 0
  ).length;
  const low_stock_alerts = inventoryItems
    .filter((m) => Number(m.stock_quantity) < 10)
    .slice()
    .sort((a, b) => Number(a.stock_quantity) - Number(b.stock_quantity));
  const pending_prescriptions_count = prescriptions.filter(
    (rx) => rx.dispense_status === 'pending'
  ).length;

  return {
    pharmacist_name: pharmacistName,
    total_medicines,
    in_stock_count,
    out_of_stock_count,
    low_stock_alerts,
    pending_prescriptions_count,
  };
}

export function enrichPrescriptionsQueue(prescriptions = [], inventoryItems = []) {
  return prescriptions
    .slice()
    .sort((a, b) => {
      const timeDiff =
        new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
      if (timeDiff !== 0 && Number.isFinite(timeDiff)) {
        return timeDiff;
      }
      return Number(b.prescription_id || 0) - Number(a.prescription_id || 0);
    })
    .map((rx) => {
      const enrichedMeds = (rx.medicines_json || []).map((med) => {
        const matched = matchPharmacyInventoryItem(med.name, inventoryItems);
        const inPharmacy =
          rx.dispense_status === 'pending'
            ? Boolean(matched && matched.in_stock && Number(matched.stock_quantity) > 0)
            : Boolean(med.in_hospital_pharmacy);
        const qty = estimateMedicineDispenseQuantity(med);
        return {
          ...med,
          in_hospital_pharmacy: inPharmacy,
          status_label: inPharmacy
            ? 'Hospital Pharmacy mein Available'
            : 'Mojood Nahi — Bahar se Mangwayein',
          estimated_quantity: qty,
          unit_price: matched ? Number(matched.unit_price) : med.unit_price ?? null,
          available_stock: matched ? Number(matched.stock_quantity) : 0,
        };
      });

      return {
        ...rx,
        medicines_json: enrichedMeds,
      };
    });
}

export function dispensePrescriptionLocally(
  prescriptionId,
  prescriptions = [],
  inventoryItems = [],
  pharmacistName = 'Clinical Pharmacist Zain',
  pharmacistId = 5
) {
  const rxIndex = prescriptions.findIndex(
    (item) => Number(item.prescription_id) === Number(prescriptionId)
  );
  if (rxIndex === -1) {
    return { success: false, error: 'Prescription not found.' };
  }

  const targetRx = prescriptions[rxIndex];
  if (targetRx.dispense_status !== 'pending') {
    return {
      success: false,
      error: `Prescription #${prescriptionId} has already been processed (${targetRx.dispense_status}).`,
    };
  }

  const nextInventory = inventoryItems.map((item) => ({ ...item }));
  let totalBill = 0;
  let hasExternal = false;
  let dispensedAny = false;

  const updatedMedicines = (targetRx.medicines_json || []).map((med) => {
    const matched = matchPharmacyInventoryItem(med.name, nextInventory);
    const requestedInHouse = med.in_hospital_pharmacy !== false;

    if (
      requestedInHouse &&
      matched &&
      matched.in_stock &&
      Number(matched.stock_quantity) > 0
    ) {
      const neededQty = estimateMedicineDispenseQuantity(med);
      const dispensedQty = Math.min(neededQty, Number(matched.stock_quantity));
      matched.stock_quantity = Math.max(0, Number(matched.stock_quantity) - dispensedQty);
      if (matched.stock_quantity === 0) {
        matched.in_stock = false;
      }

      const unitPrice = Number(matched.unit_price) || 0;
      const lineTotal = Number((unitPrice * dispensedQty).toFixed(2));
      totalBill += lineTotal;
      dispensedAny = true;

      if (dispensedQty < neededQty) {
        hasExternal = true;
      }

      return {
        ...med,
        in_hospital_pharmacy: true,
        dispensed_quantity: dispensedQty,
        unit_price: unitPrice,
        line_total: lineTotal,
        status_label: 'Hospital Pharmacy mein Available',
      };
    }

    hasExternal = true;
    return {
      ...med,
      in_hospital_pharmacy: false,
      dispensed_quantity: 0,
      unit_price: null,
      line_total: 0,
      status_label: 'Mojood Nahi — Bahar se Mangwayein',
    };
  });

  const nextStatus = hasExternal || !dispensedAny ? 'partial_external' : 'dispensed';
  const roundedBill = Number(totalBill.toFixed(2));
  const dispensedAt = new Date().toISOString();

  const updatedPrescription = {
    ...targetRx,
    medicines_json: updatedMedicines,
    pharmacy_bill_amount: roundedBill,
    dispense_status: nextStatus,
    dispensed_by: pharmacistId,
    dispensed_by_name: pharmacistName,
    dispensed_at: dispensedAt,
  };

  const nextPrescriptions = prescriptions.map((item, idx) =>
    idx === rxIndex ? updatedPrescription : item
  );

  return {
    success: true,
    updatedPrescriptions: nextPrescriptions,
    updatedInventory: nextInventory,
    result: {
      message: `Prescription #${prescriptionId} processed (${nextStatus})`,
      prescription_id: Number(prescriptionId),
      appointment_id: targetRx.appointment_id,
      dispense_status: nextStatus,
      pharmacy_bill_amount: roundedBill,
      dispensed_by: pharmacistId,
      dispensed_by_name: pharmacistName,
      dispensed_at: dispensedAt,
      medicines: updatedMedicines,
    },
  };
}

export function filterPharmacyInventory(
  inventoryItems = [],
  search = '',
  filterMode = 'all'
) {
  const q = String(search || '').trim().toLowerCase();

  return inventoryItems.filter((item) => {
    const qty = Number(item.stock_quantity) || 0;
    const isAvailable = Boolean(item.in_stock) && qty > 0;

    if (filterMode === 'in_stock' && !isAvailable) {
      return false;
    }
    if (filterMode === 'low_stock' && qty >= 10) {
      return false;
    }
    if (filterMode === 'out_of_stock' && isAvailable) {
      return false;
    }

    if (!q) {
      return true;
    }

    const name = String(item.medicine_name || '').toLowerCase();
    const generic = String(item.generic_name || '').toLowerCase();
    return name.includes(q) || generic.includes(q);
  });
}

export const STAFF_SEARCH_ROLES = ['admin', 'doctor', 'receptionist', 'pharmacist'];

export function isStaffSearchRole(role) {
  return STAFF_SEARCH_ROLES.includes(String(role || '').toLowerCase());
}

/**
 * @param {string} [query]
 * @param {string | null} [userRole]
 * @param {Record<string, any[]>} [datasets]
 */
export function performLocalGlobalSearch(
  query = '',
  userRole = null,
  datasets = {}
) {
  const cleanQuery = String(query || '').trim();
  const isStaff = isStaffSearchRole(userRole);

  const emptyResult = {
    query: cleanQuery,
    is_staff: isStaff,
    doctors: [],
    medicines: [],
    machines: [],
    sehat_card_diseases: [],
    patients: [],
    beds: [],
    ambulances: [],
  };

  if (cleanQuery.length < 2) {
    return emptyResult;
  }

  const q = cleanQuery.toLowerCase();

  const doctors = (datasets.doctors || [])
    .filter((doc) => {
      const text = [doc.name, doc.department, doc.specialization, doc.designation]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return text.includes(q);
    })
    .slice(0, 10)
    .map((doc) => ({
      doctor_id: doc.doctor_id ?? doc.id,
      name: doc.name,
      department: doc.department,
      specialization: doc.specialization || doc.designation || doc.qualifications,
      fee: Number(doc.fee ?? doc.feePkr ?? 0),
      assistant_name: doc.assistant_name ?? doc.assistant?.name ?? null,
      assistant_phone: doc.assistant_phone ?? doc.assistant?.phone ?? null,
    }));

  const medicines = (datasets.medicines || [])
    .filter((med) => {
      const name = String(med.medicine_name || '').toLowerCase();
      const generic = String(med.generic_name || '').toLowerCase();
      return name.includes(q) || generic.includes(q);
    })
    .slice(0, 10)
    .map((med) => {
      const available = Boolean(med.in_stock) && Number(med.stock_quantity ?? 1) > 0;
      return {
        id: med.id,
        medicine_name: med.medicine_name,
        generic_name: med.generic_name,
        unit_price: Number(med.unit_price ?? 0),
        in_stock: available,
        stock_quantity: Number(med.stock_quantity ?? 0),
        availability_note: available
          ? 'Available in Hospital Pharmacy'
          : 'Out of Stock — Needs Outside Purchase',
      };
    });

  const machines = (datasets.machines || [])
    .filter((m) => String(m.machine_name || '').toLowerCase().includes(q))
    .slice(0, 10);

  const sehat_card_diseases = (datasets.sehat_card_diseases || [])
    .filter((d) =>
      String(d.disease_or_operation_name || '').toLowerCase().includes(q)
    )
    .slice(0, 10);

  if (!isStaff) {
    return {
      query: cleanQuery,
      is_staff: false,
      doctors,
      medicines,
      machines,
      sehat_card_diseases,
      patients: [],
      beds: [],
      ambulances: [],
    };
  }

  const patients = (datasets.patients || [])
    .filter((p) => {
      const text = [p.mr_number, p.name || p.patientName, p.cnic]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return text.includes(q);
    })
    .slice(0, 10)
    .map((p) => ({
      patient_id: p.patient_id ?? p.id ?? p.mr_number,
      mr_number: p.mr_number,
      name: p.name ?? p.patientName,
      city: p.city || 'Lahore',
      sehat_card_active: Boolean(p.sehat_card_active ?? p.sehatCard),
    }));

  const beds = (datasets.beds || [])
    .filter((b) => {
      const text = [b.bed_number, b.room_number, b.floor_name, b.ward_name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return text.includes(q);
    })
    .slice(0, 10);

  const ambulances = (datasets.ambulances || [])
    .filter((a) => {
      const text = [a.vehicle_no, a.driver_name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return text.includes(q);
    })
    .slice(0, 10);

  return {
    query: cleanQuery,
    is_staff: true,
    doctors,
    medicines,
    machines,
    sehat_card_diseases,
    patients,
    beds,
    ambulances,
  };
}

