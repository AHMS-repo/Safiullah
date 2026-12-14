import { useRef, useState } from 'react';
import {
  Activity,
  Ambulance,
  ArrowRight,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  CORE_SERVICES,
  DEPARTMENTS,
  DOCTORS_DIRECTORY,
  HERO_HIGHLIGHTS,
  HERO_IMAGE_URL,
  HOSPITAL_FACILITIES,
  HOSPITAL_INFO,
} from '../../data/mockData';
import {
  filterDoctors,
  getDashboardHomeForRole,
  groupDoctorsByDepartment,
} from '../../utils/hmsHelpers';

const DEPT_FILTER_TABS = ['All', ...DEPARTMENTS.map((d) => d.id)];
const SERVICE_CATEGORIES = [
  'All',
  'Cardiac Sciences',
  'Special Care',
  'Diagnostics',
  'Mother & Child',
  'Neurosciences',
  'Financial Access',
];

function DoctorAvatar({ doctor }) {
  const [imgError, setImgError] = useState(false);

  if (!doctor.photo || imgError) {
    return (
      <div className="w-16 h-16 rounded-xl bg-slate-900 text-cyan-300 border border-slate-800 flex items-center justify-center font-display font-bold text-lg shrink-0">
        {doctor.initials ||
          doctor.name
            .replace(/^Dr\.\s+/i, '')
            .split(' ')
            .map((part) => part[0])
            .slice(0, 2)
            .join('')}
      </div>
    );
  }

  return (
    <img
      src={doctor.photo}
      alt={doctor.name}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0 bg-slate-100"
    />
  );
}

export default function LandingPage() {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const searchInputRef = useRef(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('All');
  const [selectedServiceCat, setSelectedServiceCat] = useState('All');
  const [heroImgError, setHeroImgError] = useState(false);
  const [profileDoctor, setProfileDoctor] = useState(null);

  const filteredDoctors = filterDoctors(
    DOCTORS_DIRECTORY,
    searchQuery,
    selectedDepartment
  );
  const groupedDepartments = groupDoctorsByDepartment(filteredDoctors, DEPARTMENTS);

  const visibleServices =
    selectedServiceCat === 'All'
      ? CORE_SERVICES
      : CORE_SERVICES.filter((srv) => srv.category === selectedServiceCat);

  const portalTarget = isAuthenticated
    ? getDashboardHomeForRole(user?.role)
    : '/login';

  const handleBookDoctor = (doctor) => {
    setProfileDoctor(null);
    if (isAuthenticated && user?.role === 'patient') {
      navigate('/patient/appointments', { state: { preselectedDoctorId: doctor.id } });
    } else {
      navigate('/login', { state: { preselectedDoctorName: doctor.name } });
    }
  };

  const handleFindDoctorAction = () => {
    const el = document.getElementById('doctors');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 300);
  };

  return (
    <div id="top" className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Top Announcement & 24/7 Emergency Strip */}
      <div className="bg-slate-950 text-slate-100 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col md:flex-row md:items-center md:justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a
              href={`tel:${HOSPITAL_INFO.ambulanceDirect.replace(/\s+/g, '')}`}
              className="inline-flex items-center gap-1.5 font-semibold text-white hover:text-cyan-300 transition-colors tabular-nums"
            >
              <Ambulance className="w-3.5 h-3.5 text-red-400 shrink-0" aria-hidden="true" />
              <span>
                24/7 Emergency Helpline: {HOSPITAL_INFO.emergencyHelpline} · {HOSPITAL_INFO.ambulanceDirect}
              </span>
            </a>
            <span className="hidden sm:inline text-slate-600" aria-hidden="true">
              |
            </span>
            <span className="text-slate-300 tabular-nums">
              UAN: {HOSPITAL_INFO.uanNumber}
            </span>
          </div>

          <p className="text-cyan-300 font-medium">{HOSPITAL_INFO.notice}</p>
        </div>
      </div>

      <main className="flex-1">
        {/* Hero Highlight Showcase (inspired by aih.com.pk tertiary care showcase) */}
        <section className="bg-slate-900 text-white border-b border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-center">
                <p className="text-xs font-semibold tracking-wide text-cyan-300 mb-3">
                  {HOSPITAL_INFO.fullName} · {HOSPITAL_INFO.city}
                </p>
                <h1
                  className="font-display font-bold text-white tracking-tight leading-[1.12] mb-4"
                  style={{
                    fontSize: 'clamp(2.1rem, 3.8vw, 3.35rem)',
                    textWrap: 'balance',
                  }}
                >
                  Tertiary specialist care backed by digital MR records and 24/7 clinical coordination.
                </h1>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl mb-7">
                  Connecting patients, senior consultants, paired clinical assistants, and Qaumi Sehat Sahulat Card billing under one unified hospital network.
                </p>

                {/* 3 Spotlight Cards: Sunday OPD Clinic, 24/7 Emergency, Special Care / Transplant */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {HERO_HIGHLIGHTS.map((card) => (
                    <a
                      key={card.id}
                      href={card.target}
                      className="block bg-slate-800/80 hover:bg-slate-800 border border-slate-700 hover:border-cyan-500/60 rounded-xl p-4 transition-colors"
                    >
                      <p className="text-[11px] font-medium text-cyan-300 mb-1">
                        {card.kicker}
                      </p>
                      <h2 className="font-display text-sm font-bold text-white mb-1.5">
                        {card.title}
                      </h2>
                      <p className="text-xs text-slate-300 leading-relaxed mb-3">
                        {card.summary}
                      </p>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300">
                        <span>{card.ctaLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    </a>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="h-full min-h-[260px] lg:min-h-[390px] rounded-xl overflow-hidden border border-slate-700 bg-slate-800">
                  {!heroImgError ? (
                    <img
                      src={HERO_IMAGE_URL}
                      alt="SmartHMS tertiary hospital atrium and central admissions lobby"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
                      <Activity className="w-10 h-10 text-cyan-400 mb-3" aria-hidden="true" />
                      <p className="font-display font-semibold text-white">
                        {HOSPITAL_INFO.fullName}
                      </p>
                      <p className="text-xs text-slate-300 mt-1">
                        450+ Inpatient Beds · 24/7 Trauma & Cardiac Emergency
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Quick Action Bar: Find a Doctor · Patient Portal · Find Us */}
        <section
          aria-label="Quick hospital actions"
          className="bg-white border-b border-slate-200"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={handleFindDoctorAction}
                className="flex items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-teal-50 hover:border-teal-300 transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-lg bg-slate-900 text-cyan-300 flex items-center justify-center shrink-0">
                    <Search className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-slate-900">
                      Find a Doctor
                    </p>
                    <p className="text-xs text-slate-600">
                      Search specialists & assistant extensions
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              </button>

              <Link
                to={isAuthenticated ? portalTarget : '/login'}
                className="flex items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-teal-50 hover:border-teal-300 transition-colors"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
                    <CreditCard className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-slate-900">
                      Patient Portal
                    </p>
                    <p className="text-xs text-slate-600">
                      MR records, lab reports & Sehat Card balance
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              </Link>

              <a
                href="#find-us"
                className="flex items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-teal-50 hover:border-teal-300 transition-colors"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-lg bg-sky-900 text-white flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-slate-900">
                      Find Us
                    </p>
                    <p className="text-xs text-slate-600">
                      Islamabad H-8/4 & Lahore Jail Road campuses
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>

        {/* Hospital Overview, Core Services & Facilities */}
        <section id="about" className="scroll-mt-20 py-14 bg-slate-50 border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5">
                <p className="text-xs font-semibold text-teal-800 mb-2">
                  About SmartHMS Network
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mb-3">
                  Integrated tertiary care designed for transparent family access
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed mb-6">
                  Every patient receives a permanent CNIC-linked Medical Record number (MR-1001+) that carries outpatient consultations, diagnostic imaging, and Sehat Card entitlements across our Islamabad and Lahore centers.
                </p>

                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200">
                  <div>
                    <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                      450+
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">Inpatient & ICU Beds</p>
                  </div>
                  <div>
                    <p className="font-mono text-2xl font-bold text-teal-800 tabular-nums">
                      PKR 1.0M
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">Annual Sehat Card Cover</p>
                  </div>
                  <div>
                    <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                      12
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">Modular Surgical Suites</p>
                  </div>
                  <div>
                    <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                      1:1 Paired
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">Assistant Per Consultant</p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 mb-4">
                  <Building2 className="w-4 h-4 text-teal-700" aria-hidden="true" />
                  <span>Hospital Clinical Facilities & Infrastructure</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {HOSPITAL_FACILITIES.map((facility) => (
                    <div
                      key={facility}
                      className="flex items-center gap-2.5 py-2 px-3 bg-slate-50 border border-slate-200/80 rounded-lg text-xs font-medium text-slate-800"
                    >
                      <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                      <span>{facility}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Services Showcase */}
            <div id="services" className="scroll-mt-20 pt-4">
              <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
                    Core Clinical Services & Centers of Excellence
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Filter clinical programs by specialty or public health panel coverage.
                  </p>
                </div>

                <div
                  className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit"
                  role="tablist"
                  aria-label="Filter clinical services"
                >
                  {SERVICE_CATEGORIES.map((cat) => {
                    const active = selectedServiceCat === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedServiceCat(cat)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {visibleServices.map((srv) => (
                  <div
                    key={srv.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
                  >
                    <div>
                      <p className="text-xs font-medium text-teal-800 mb-1.5">
                        {srv.category}
                        {srv.sehatCardCovered ? ' · Sehat Card Covered' : ''}
                      </p>
                      <h3 className="font-display text-base font-bold text-slate-900 mb-2">
                        {srv.name}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {srv.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Department-Grouped Doctor & Clinical Assistant Directory */}
        <section id="doctors" className="scroll-mt-20 py-14 bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-6">
              <div>
                <p className="text-xs font-semibold text-teal-800 mb-1.5">
                  Consultant Roster & Paired Assistants
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  Department-Wise Doctor Directory
                </h2>
                <p className="text-sm text-slate-600 mt-1.5">
                  Every consultant is paired with a named clinical assistant and direct line for token timing and report follow-ups.
                </p>
              </div>

              <div className="w-full lg:w-84 relative">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search doctor, specialty, or assistant..."
                  aria-label="Search doctors or clinical assistants"
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
              </div>
            </div>

            {/* Department Filter Tabs */}
            <div
              className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 rounded-lg mb-10 w-fit"
              role="tablist"
              aria-label="Filter doctors by department"
            >
              {DEPT_FILTER_TABS.map((dept) => {
                const active = selectedDepartment === dept;
                return (
                  <button
                    key={dept}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedDepartment(dept)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:text-slate-900 hover:bg-white/70'
                    }`}
                  >
                    {dept === 'All' ? 'All Departments' : dept}
                  </button>
                );
              })}
            </div>

            {groupedDepartments.length === 0 ? (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-10 text-center">
                <Stethoscope className="w-8 h-8 text-slate-400 mx-auto mb-3" aria-hidden="true" />
                <p className="font-display font-semibold text-slate-900">
                  No consultants matched your search
                </p>
                <p className="text-sm text-slate-600 mt-1 mb-4">
                  Clear the search query or select All Departments to browse all specialists.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedDepartment('All');
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-teal-700 rounded-lg transition-colors cursor-pointer"
                >
                  Show All Consultants
                </button>
              </div>
            ) : (
              <div className="space-y-10">
                {groupedDepartments.map((group) => (
                  <div key={group.departmentId}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 mb-5 border-b border-slate-200">
                      <h3 className="font-display text-lg font-bold text-slate-900">
                        {group.departmentName}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {group.floor} · {group.doctors.length}{' '}
                        {group.doctors.length === 1 ? 'Consultant' : 'Consultants'}
                      </p>
                    </div>

                    <div
                      className={`grid grid-cols-1 gap-6 ${
                        group.doctors.length === 2
                          ? 'md:grid-cols-2'
                          : 'md:grid-cols-2 lg:grid-cols-3'
                      }`}
                    >
                      {group.doctors.map((doc) => (
                        <article
                          key={doc.id}
                          className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
                        >
                          <div>
                            <div className="flex items-start gap-4 mb-4">
                              <DoctorAvatar doctor={doc} />
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-teal-800">
                                  {doc.department} · {doc.experienceYears} Years Exp.
                                </p>
                                <h4 className="font-display text-lg font-bold text-slate-900 truncate mt-0.5">
                                  {doc.name}
                                </h4>
                                <p className="text-xs text-slate-600">
                                  {doc.qualifications}
                                </p>
                              </div>
                            </div>

                            <p className="text-xs text-slate-700 font-medium mb-3">
                              {doc.designation}
                            </p>

                            <div className="space-y-1.5 text-xs text-slate-600 pb-4 border-b border-slate-100">
                              <div className="flex items-center gap-2">
                                <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                                <span>
                                  {doc.timings}
                                  {doc.sundayClinic ? ' · Sunday OPD' : ''}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                                <span>{doc.room}</span>
                              </div>
                              <div className="flex items-center justify-between pt-1">
                                <span className="text-slate-500">OPD Fee</span>
                                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                  PKR {doc.feePkr.toLocaleString()}
                                </span>
                              </div>
                            </div>

                            {/* Paired Clinical Assistant */}
                            <div className="pt-4 pb-5">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 mb-1.5">
                                <UserCheck className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                                <span>Assistant: {doc.assistant.name}</span>
                              </div>
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="text-slate-500 truncate">
                                  {doc.assistant.role}
                                </span>
                                <a
                                  href={`tel:${doc.assistant.phone.replace(/\s+/g, '')}`}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums"
                                >
                                  <Phone className="w-3 h-3" aria-hidden="true" />
                                  <span>{doc.assistant.phone}</span>
                                </a>
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={() => setProfileDoctor(doc)}
                              className="py-2.5 px-3 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            >
                              View Profile
                            </button>
                            <button
                              type="button"
                              onClick={() => handleBookDoctor(doc)}
                              className="py-2.5 px-3 text-xs font-semibold text-white bg-slate-900 hover:bg-teal-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            >
                              Book Appointment
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Find Us & Sehat Card Desk */}
        <section id="find-us" className="scroll-mt-20 py-14 bg-slate-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold text-teal-800 mb-2">
                  Hospital Campuses & Emergency Access
                </p>
                <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight mb-5">
                  Find SmartHMS Medical Centers
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                    <p className="font-display text-sm font-bold text-slate-900">
                      Islamabad Main Campus
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      {HOSPITAL_INFO.addressIslamabad}
                    </p>
                    <p className="font-mono text-xs text-teal-800 mt-2 tabular-nums">
                      Emergency: {HOSPITAL_INFO.ambulanceDirect}
                    </p>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                    <p className="font-display text-sm font-bold text-slate-900">
                      Lahore Clinical Wing
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      {HOSPITAL_INFO.addressLahore}
                    </p>
                    <p className="font-mono text-xs text-teal-800 mt-2 tabular-nums">
                      UAN: {HOSPITAL_INFO.uanNumber}
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-500 mt-6 pt-4 border-t border-slate-100">
                Regular OPD: Mon–Sat 08:30 AM – 07:00 PM · Sunday OPD: 09:00 AM – 03:00 PM · Emergency & Trauma: Open 24/7
              </p>
            </div>

            <div className="lg:col-span-5 bg-slate-900 text-white rounded-xl p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300 mb-2">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Qaumi Sehat Sahulat Card</span>
                </div>
                <h3 className="font-display text-xl font-bold tracking-tight mb-3">
                  Cashless specialist care up to PKR 1,000,000 per family
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Verify your CNIC entitlement inside the Patient Portal or at our reception desks before admission.
                </p>
              </div>
              <div className="mt-6">
                <Link
                  to="/login?tab=register"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-900 bg-cyan-300 hover:bg-cyan-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <CalendarCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Register MR & Check Eligibility</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Doctor Profile Modal */}
      {profileDoctor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="doctor-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 sm:p-7">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div className="flex items-start gap-4">
                <DoctorAvatar doctor={profileDoctor} />
                <div>
                  <p className="text-xs font-semibold text-teal-800">
                    {profileDoctor.department} · {profileDoctor.experienceYears} Years Experience
                  </p>
                  <h3
                    id="doctor-modal-title"
                    className="font-display text-xl font-bold text-slate-900 mt-0.5"
                  >
                    {profileDoctor.name}
                  </h3>
                  <p className="text-xs text-slate-600">{profileDoctor.qualifications}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileDoctor(null)}
                aria-label="Close doctor profile"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed mb-5">
              {profileDoctor.bio}
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs mb-6">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Designation</span>
                <span className="font-medium text-slate-900 text-right">
                  {profileDoctor.designation}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">OPD Schedule</span>
                <span className="font-medium text-slate-900 text-right">
                  {profileDoctor.timings}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Consultation Fee</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  PKR {profileDoctor.feePkr.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between gap-4 pt-2 border-t border-slate-200">
                <span className="text-slate-500">Clinical Assistant</span>
                <span className="font-medium text-teal-800">
                  {profileDoctor.assistant.name} ({profileDoctor.assistant.phone})
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setProfileDoctor(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleBookDoctor(profileDoctor)}
                className="px-5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-teal-700 rounded-lg cursor-pointer"
              >
                Book Appointment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-600">
          <div>
            <span className="font-display font-semibold text-slate-900">SmartHMS</span>
            <span className="mx-1.5 text-slate-300" aria-hidden="true"> · </span>
            <span>{HOSPITAL_INFO.city}</span>
            <span className="mx-1.5 text-slate-300" aria-hidden="true"> · </span>
            <span>{HOSPITAL_INFO.opdEmail}</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#doctors" className="hover:text-slate-900">
              Doctor Directory
            </a>
            <Link to="/login" className="hover:text-slate-900">
              Staff & Patient Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
