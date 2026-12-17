export const HOSPITAL_INFO = {
  name: 'SmartHMS',
  fullName: 'SmartHMS Tertiary Care & Research Hospital',
  tagline: 'Quaternary & Tertiary Clinical Care Network',
  city: 'Islamabad & Lahore',
  addressIslamabad: 'Plot 14, Sector H-8/4, Islamabad',
  addressLahore: '28-B Jail Road, Gulberg III, Lahore',
  emergencyHelpline: '1122',
  ambulanceDirect: '+92 51 844 1122',
  uanNumber: '+92 51 111 762 784',
  opdEmail: 'care@smarthms.pk',
  notice: 'Sunday OPD Clinics Active (09:00 AM â€“ 03:00 PM) Â· Qaumi Sehat Sahulat Card Empaneled',
  sehatCardLimitPkr: 1000000,
};

export const HERO_IMAGE_URL = '/src/assets/images/hero_hospital_atrium_1797255055034.jpg';

export const HERO_HIGHLIGHTS = [
  {
    id: 'sunday-opd',
    kicker: 'Weekend Access',
    title: 'Sunday OPD Clinic',
    summary: 'Senior Cardiology, Pediatrics, and Internal Medicine consultants available every Sunday from 09:00 AM to 03:00 PM.',
    meta: 'Walk-In & Token Booking Â· Wing A',
    ctaLabel: 'Find Sunday Consultants',
    target: '#doctors',
  },
  {
    id: 'emergency-247',
    kicker: 'Immediate Triage',
    title: '24/7 Emergency & Trauma',
    summary: 'Dedicated cardiac resuscitation bay, stroke rapid-response unit, and GPS-dispatched ICU ambulances.',
    meta: 'Helpline 1122 Â· +92 51 844 1122',
    ctaLabel: 'Emergency Details',
    target: '#find-us',
  },
  {
    id: 'special-care',
    kicker: 'Quaternary Programs',
    title: 'Special Care & Transplant',
    summary: 'Multi-organ transplant surgical ICUs, bone marrow unit, and pediatric cardiac interventions with Sehat Card support.',
    meta: 'JCI-Aligned Protocols Â· Wing C',
    ctaLabel: 'Explore Specialties',
    target: '#services',
  },
];

export const CORE_SERVICES = [
  {
    id: 'srv-cardiac',
    category: 'Cardiac Sciences',
    name: '24/7 Primary Angioplasty & Cath Lab',
    description: 'Door-to-balloon cardiac intervention under 45 minutes with dedicated CCU recovery beds.',
    sehatCardCovered: true,
  },
  {
    id: 'srv-transplant',
    category: 'Special Care',
    name: 'Renal & Liver Transplant Center',
    description: 'Multidisciplinary hepatobiliary and nephrology surgical team with isolated HEPA-filtered ICU suites.',
    sehatCardCovered: true,
  },
  {
    id: 'srv-diagnostics',
    category: 'Diagnostics',
    name: '3-Tesla MRI, 128-Slice CT & Automated Lab',
    description: 'ISO-certified pathology and radiology reporting linked directly to patient MR numbers.',
    sehatCardCovered: false,
  },
  {
    id: 'srv-nicu',
    category: 'Mother & Child',
    name: 'Level-III NICU & High-Risk Obstetrics',
    description: 'Round-the-clock neonatology consultants, phototherapy bays, and maternity surgical suites.',
    sehatCardCovered: true,
  },
  {
    id: 'srv-neuro',
    category: 'Neurosciences',
    name: 'Acute Stroke Unit & Neuro-ICU',
    description: 'Thrombolysis-ready emergency neurology team with neuro-rehabilitation physiotherapy.',
    sehatCardCovered: true,
  },
  {
    id: 'srv-sehat',
    category: 'Financial Access',
    name: 'Qaumi Sehat Sahulat Card Desk',
    description: 'Instant CNIC-based eligibility verification and cashless inpatient billing up to PKR 1,000,000.',
    sehatCardCovered: true,
  },
];

export const HOSPITAL_FACILITIES = [
  '450+ Inpatient & ICU Beds',
  '12 Modular Operating Theaters',
  'Digital MR-Linked PACS Radiology',
  '24/7 Blood Bank & Apheresis',
  'In-House Clinical Pharmacy',
  'Dialysis & Chemotherapy Daycare',
  'Tele-Consultation Desk',
  'Sehat Card & Corporate Panel Counter',
];

export const DEPARTMENTS = [
  { id: 'Cardiology', name: 'Cardiology & Cardiac Surgery', floor: 'Wing A Â· 1st Floor' },
  { id: 'Pediatrics', name: 'Pediatrics & Neonatology', floor: 'Wing B Â· 2nd Floor' },
  { id: 'Orthopedics', name: 'Orthopedics & Trauma Surgery', floor: 'Trauma Block Â· Ground' },
  { id: 'Neurology', name: 'Neurology & Stroke Center', floor: 'Neuro Tower Â· 3rd Floor' },
  { id: 'General Medicine', name: 'Internal Medicine & Diabetology', floor: 'Wing A Â· 1st Floor' },
  { id: 'Gynecology', name: 'Obstetrics & Gynecology', floor: 'Mother Care Â· 2nd Floor' },
];

export const DOCTORS_DIRECTORY = [];
export const DEMO_ACCOUNTS = {};
export const PATIENT_QUEUE_MOCK = [];
export const ADMIN_ANALYTICS_DATA = {
  dailyOpdVisits: 0,
  activeInpatients: 0,
  bedOccupancyPct: 0,
  sehatCardClaimsToday: 0,
  monthlyRevenuePkr: 0,
  sehatCardReimbursedPkr: 0,
  departmentBreakdown: [],
};
export const PATIENT_RECORDS_MOCK = [];
export const PHARMACY_INVENTORY_MOCK = [];
export const PRESCRIPTIONS_QUEUE_MOCK = [];
export const DIAGNOSTIC_MACHINES_MOCK = [];
export const SEHAT_CARD_DISEASES_MOCK = [];
export const WARDS_BEDS_MOCK = [];
export const AMBULANCES_MOCK = [];
export const FIND_US_MOCK = {
  hospital_name: 'SmartHMS Tertiary Care & Research Hospital',
  address: 'Plot 14, Sector H-8/4, Islamabad (Main Campus) Â· 28-B Jail Road, Gulberg III, Lahore',
  campuses: [
    {
      id: 'islamabad',
      name: 'Islamabad Main Campus',
      address: 'Plot 14, Sector H-8/4, Islamabad',
      phone: '+92 51 844 1122',
      landmark: 'Opposite Shifa Sector H-8 Park, Zero Point Interchange (4 min)',
      coordinates: { lat: 33.6844, lng: 73.0479 },
    },
    {
      id: 'lahore',
      name: 'Lahore Clinical Wing',
      address: '28-B Jail Road, Gulberg III, Lahore',
      phone: '+92 42 357 88900',
      landmark: 'Adjacent to Siddique Trade Center, Main Boulevard Gulberg',
      coordinates: { lat: 31.5204, lng: 74.3587 },
    },
  ],
  emergency_ambulance_hotline: '1122 / +92 51 844 1122',
  uan_number: '+92 51 111 762 784',
  email: 'care@smarthms.pk',
  opd_timings: {
    regular: 'Monâ€“Sat: 08:30 AM â€“ 07:00 PM',
    sunday: 'Sunday OPD: 09:00 AM â€“ 03:00 PM',
    emergency: 'Emergency & Pharmacy: Open 24/7',
  },
  floors: [
    {
      floor: 'First Floor',
      title: 'First Floor: ICU & Emergency',
      summary: '24/7 Trauma & Cardiac Resuscitation Bay, Modular Surgical ICU, and Main Triage Desk.',
      wings: ['Emergency & Trauma (1122 Bay)', 'Cardiology Wing A', 'Surgical & Cardiac ICU'],
      total_beds: 4,
      available_beds: 2,
    },
    {
      floor: 'Second Floor',
      title: 'Second Floor: General Wards & Diagnostics',
      summary: '3-Tesla MRI, 128-Slice CT Scan, Automated Pathology Lab, General Wards, and Mother & Child Care.',
      wings: ['Radiology & Diagnostics', 'General Wards (Male/Female)', 'Pediatrics & NICU'],
      total_beds: 3,
      available_beds: 2,
    },
    {
      floor: 'Third Floor',
      title: 'Third Floor: Private Rooms & Clinics',
      summary: 'Consultant OPD Suites, Neuro Tower Clinics, Private Executive Recovery Rooms, and Sehat Card Desk.',
      wings: ['Private Executive Rooms', 'Neurology & Orthopedic Clinics', 'Qaumi Sehat Card Verification Counter'],
      total_beds: 2,
      available_beds: 2,
    },
  ],
};

