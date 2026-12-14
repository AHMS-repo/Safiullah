import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Ambulance,
  BedDouble,
  Building2,
  Cpu,
  LogOut,
  Menu,
  Pill,
  Search,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  X,
} from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import axiosClient, { isNetworkOrOfflineError } from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import {
  AMBULANCES_MOCK,
  DIAGNOSTIC_MACHINES_MOCK,
  DOCTORS_DIRECTORY,
  PATIENT_QUEUE_MOCK,
  PHARMACY_INVENTORY_MOCK,
  SEHAT_CARD_DISEASES_MOCK,
  WARDS_BEDS_MOCK,
} from '../data/mockData';
import {
  getDashboardHomeForRole,
  isStaffSearchRole,
  performLocalGlobalSearch,
} from '../utils/hmsHelpers';

const STORAGE_INVENTORY_KEY = 'smarthms_pharmacy_inventory_v1';

const ROLE_BADGE_LABELS = {
  admin: 'Admin',
  doctor: 'Doctor',
  receptionist: 'Reception',
  pharmacist: 'Pharmacist',
  patient: 'Patient',
};

function readInventoryForSearch() {
  try {
    const raw = localStorage.getItem(STORAGE_INVENTORY_KEY);
    if (!raw) return PHARMACY_INVENTORY_MOCK;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : PHARMACY_INVENTORY_MOCK;
  } catch {
    return PHARMACY_INVENTORY_MOCK;
  }
}

function hasAnySearchResults(data) {
  if (!data) return false;
  return (
    (data.doctors?.length || 0) +
      (data.medicines?.length || 0) +
      (data.machines?.length || 0) +
      (data.sehat_card_diseases?.length || 0) +
      (data.patients?.length || 0) +
      (data.beds?.length || 0) +
      (data.ambulances?.length || 0) >
    0
  );
}

export default function TopNavbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const desktopSearchRef = useRef(null);
  const mobileSearchRef = useRef(null);
  const requestIdRef = useRef(0);

  // Close menus on route change
  useEffect(() => {
    setDropdownOpen(false);
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  // Close dropdown on click outside or Escape
  useEffect(() => {
    const handleClickOutside = (event) => {
      const inDesktop =
        desktopSearchRef.current &&
        desktopSearchRef.current.contains(event.target);
      const inMobile =
        mobileSearchRef.current &&
        mobileSearchRef.current.contains(event.target);
      if (!inDesktop && !inMobile) {
        setDropdownOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  // Debounced Universal Global Search (300ms) -> GET /api/search?q=... with local mock fallback
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults(null);
      setLoading(false);
      return;
    }

    const activeRequestId = ++requestIdRef.current;
    setLoading(true);

    const timer = setTimeout(async () => {
      try {
        const res = await axiosClient.get('/api/search', {
          params: { q: trimmed },
        });
        if (requestIdRef.current === activeRequestId) {
          setResults(res.data);
          setLoading(false);
          setDropdownOpen(true);
        }
        return;
      } catch (error) {
        if (!isNetworkOrOfflineError(error)) {
          if (requestIdRef.current === activeRequestId) {
            setResults(null);
            setLoading(false);
          }
          return;
        }
      }

      const localFallback = performLocalGlobalSearch(trimmed, user?.role || null, {
        doctors: DOCTORS_DIRECTORY,
        medicines: readInventoryForSearch(),
        machines: DIAGNOSTIC_MACHINES_MOCK,
        sehat_card_diseases: SEHAT_CARD_DISEASES_MOCK,
        patients: PATIENT_QUEUE_MOCK,
        beds: WARDS_BEDS_MOCK,
        ambulances: AMBULANCES_MOCK,
      });

      if (requestIdRef.current === activeRequestId) {
        setResults(localFallback);
        setLoading(false);
        setDropdownOpen(true);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query, user?.role]);

  const handleSelectResult = (targetPath) => {
    setDropdownOpen(false);
    setMobileSearchOpen(false);
    navigate(targetPath);
  };

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    setDropdownOpen(true);
  };

  const handleLogout = () => {
    logout();
    setMobileMenuOpen(false);
    navigate('/login');
  };

  const patientPortalPath =
    isAuthenticated && user?.role === 'patient'
      ? '/patient/dashboard'
      : '/login?role=patient';

  const staffDashboardPath = isAuthenticated
    ? getDashboardHomeForRole(user?.role)
    : '/login';

  const getPatientDetailRoute = (mrNumber) => {
    const encoded = encodeURIComponent(mrNumber || '');
    switch (user?.role) {
      case 'doctor':
        return `/doctor/queue?mr=${encoded}`;
      case 'receptionist':
        return `/reception?mr=${encoded}`;
      case 'pharmacist':
        return `/pharmacy/dashboard?mr=${encoded}`;
      case 'admin':
        return `/admin?mr=${encoded}`;
      default:
        return `/login`;
    }
  };

  const getSehatTargetRoute = (diseaseName) => {
    const encoded = encodeURIComponent(diseaseName || '');
    if (user?.role === 'patient') return `/patient/sehat-card?q=${encoded}`;
    if (user?.role === 'admin') return `/admin/sehat-card?q=${encoded}`;
    return `/find-us?sehat=${encoded}#sehat-desk`;
  };

  const renderSearchDropdown = () => {
    if (!dropdownOpen || query.trim().length < 2) {
      return null;
    }

    const totalMatches = hasAnySearchResults(results);

    return (
      <div
        role="region"
        aria-label="Global search results"
        className="absolute left-0 right-0 top-full mt-2 bg-white border border-slate-200 rounded-xl shadow-xl z-50 max-h-[70vh] overflow-y-auto divide-y divide-slate-100"
      >
        {loading && !results ? (
          <div className="p-4 text-xs text-slate-600">Searching SmartHMS directory...</div>
        ) : !totalMatches ? (
          <div className="p-5 text-center">
            <p className="text-sm font-medium text-slate-900">
              No records matched &ldquo;{query.trim()}&rdquo;
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Try searching a doctor name, medicine, MRI/CT Scan, or Sehat Card procedure.
            </p>
          </div>
        ) : (
          <>
            {results.doctors?.length > 0 && (
              <div className="p-2.5">
                <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-teal-800">
                  <Stethoscope className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Doctors</span>
                </div>
                <div className="mt-1 space-y-1">
                  {results.doctors.map((doc) => (
                    <button
                      key={`doc-${doc.doctor_id}-${doc.name}`}
                      type="button"
                      onClick={() =>
                        handleSelectResult(
                          `/doctors?q=${encodeURIComponent(doc.name)}&department=${encodeURIComponent(
                            doc.department || 'All'
                          )}`
                        )
                      }
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-teal-50 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {doc.name}
                        </p>
                        <p className="text-xs text-slate-600 truncate">
                          {doc.department} · {doc.specialization}
                          {doc.assistant_name ? ` · Asst: ${doc.assistant_name}` : ''}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-teal-800 shrink-0 tabular-nums">
                        PKR {Number(doc.fee || 0).toLocaleString()}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {results.medicines?.length > 0 && (
              <div className="p-2.5">
                <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-sky-800">
                  <Pill className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pharmacy</span>
                </div>
                <div className="mt-1 space-y-1">
                  {results.medicines.map((med) => (
                    <button
                      key={`med-${med.id}-${med.medicine_name}`}
                      type="button"
                      onClick={() =>
                        handleSelectResult(
                          `/pharmacy-portal?q=${encodeURIComponent(med.medicine_name)}`
                        )
                      }
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-sky-50 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {med.medicine_name}
                        </p>
                        <p className="text-xs text-slate-600 truncate">
                          {med.generic_name} ·{' '}
                          <span
                            className={
                              med.in_stock ? 'text-emerald-700 font-medium' : 'text-red-700 font-medium'
                            }
                          >
                            {med.in_stock
                              ? 'Available in Hospital Pharmacy'
                              : 'Outside Purchase Required'}
                          </span>
                        </p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-900 shrink-0 tabular-nums">
                        PKR {Number(med.unit_price || 0).toLocaleString()}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {results.machines?.length > 0 && (
              <div className="p-2.5">
                <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-indigo-800">
                  <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Machines</span>
                </div>
                <div className="mt-1 space-y-1">
                  {results.machines.map((m) => (
                    <button
                      key={`machine-${m.id}`}
                      type="button"
                      onClick={() =>
                        handleSelectResult(
                          `/find-us?machine=${encodeURIComponent(m.machine_name)}#diagnostics`
                        )
                      }
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-indigo-50 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {m.machine_name}
                        </p>
                        <p className="text-xs text-slate-600 truncate">
                          Room {m.room_no} · {m.is_available ? 'Operational' : 'Maintenance'}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-900 shrink-0 tabular-nums">
                        PKR {Number(m.fee || 0).toLocaleString()}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {results.sehat_card_diseases?.length > 0 && (
              <div className="p-2.5">
                <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-emerald-800">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sehat Card</span>
                </div>
                <div className="mt-1 space-y-1">
                  {results.sehat_card_diseases.map((d) => (
                    <button
                      key={`sehat-${d.id}`}
                      type="button"
                      onClick={() =>
                        handleSelectResult(getSehatTargetRoute(d.disease_or_operation_name))
                      }
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-emerald-50 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {d.disease_or_operation_name}
                        </p>
                        <p className="text-xs text-slate-600 truncate">
                          {d.department} · Qaumi Sehat Sahulat Panel
                        </p>
                      </div>
                      {d.coverage_limit && (
                        <span className="font-mono text-xs font-semibold text-emerald-800 shrink-0 tabular-nums">
                          Up to PKR {Number(d.coverage_limit).toLocaleString()}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Staff-Only Result Groups */}
            {isStaffSearchRole(user?.role) && results.patients?.length > 0 && (
              <div className="p-2.5 bg-slate-50/70">
                <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-slate-800">
                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Patients (MR)</span>
                </div>
                <div className="mt-1 space-y-1">
                  {results.patients.map((p) => (
                    <button
                      key={`pat-${p.mr_number}`}
                      type="button"
                      onClick={() => handleSelectResult(getPatientDetailRoute(p.mr_number))}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-white flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {p.name}
                        </p>
                        <p className="text-xs text-slate-600 truncate">
                          {p.city} · {p.sehat_card_active ? 'Sehat Card Active' : 'Self-Pay'}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-bold text-teal-800 shrink-0 tabular-nums">
                        {p.mr_number}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isStaffSearchRole(user?.role) && results.beds?.length > 0 && (
              <div className="p-2.5 bg-slate-50/70">
                <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-slate-800">
                  <BedDouble className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Beds/Rooms</span>
                </div>
                <div className="mt-1 space-y-1">
                  {results.beds.map((b) => (
                    <button
                      key={`bed-${b.bed_id}`}
                      type="button"
                      onClick={() =>
                        handleSelectResult(
                          `/find-us?bed=${encodeURIComponent(b.bed_number)}#floors`
                        )
                      }
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-white flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {b.bed_number} · {b.ward_name}
                        </p>
                        <p className="text-xs text-slate-600 truncate">
                          {b.floor_name} · Room {b.room_number}
                        </p>
                      </div>
                      <span className="text-xs font-semibold capitalize text-slate-800 shrink-0">
                        {b.status}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isStaffSearchRole(user?.role) && results.ambulances?.length > 0 && (
              <div className="p-2.5 bg-slate-50/70">
                <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-red-800">
                  <Ambulance className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ambulances</span>
                </div>
                <div className="mt-1 space-y-1">
                  {results.ambulances.map((amb) => (
                    <button
                      key={`amb-${amb.id}`}
                      type="button"
                      onClick={() =>
                        handleSelectResult(
                          `/find-us?ambulance=${encodeURIComponent(amb.vehicle_no)}#emergency`
                        )
                      }
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-white flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {amb.vehicle_no} · {amb.driver_name}
                        </p>
                        <p className="font-mono text-xs text-slate-600 truncate tabular-nums">
                          {amb.driver_phone}
                        </p>
                      </div>
                      <span className="text-xs font-semibold capitalize text-slate-800 shrink-0">
                        {amb.status.replace('_', ' ')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  const navLinkClass = ({ isActive }) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 underline-offset-4 ${
      isActive
        ? 'text-teal-700 underline font-semibold'
        : 'text-slate-700 hover:text-teal-700 hover:underline'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-6">
        {/* Left: Brand Logo & Wordmark */}
        <Link
          to="/"
          className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          <span className="w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
            <Activity className="w-4 h-4" aria-hidden="true" />
          </span>
          <span>SmartHMS</span>
        </Link>

        {/* Center: Wide Universal Global Search Bar (Desktop & Tablet) */}
        <div
          ref={desktopSearchRef}
          className="hidden md:block flex-1 max-w-xl relative"
        >
          <form onSubmit={handleSearchSubmit} role="search" aria-label="Universal hospital search">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onFocus={() => {
                if (query.trim().length >= 2) setDropdownOpen(true);
              }}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Doctors, MR Number, Medicines, MRI/CT Scan, Beds, Sehat Card..."
              aria-label="Search Doctors, MR Number, Medicines, MRI/CT Scan, Beds, Sehat Card"
              className="w-full pl-10 pr-8 py-2 text-xs lg:text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setResults(null);
                  setDropdownOpen(false);
                }}
                aria-label="Clear global search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </form>
          {renderSearchDropdown()}
        </div>

        {/* Right: 4 Promoted Top-Bar Options + Auth Role Badge & Logout */}
        <div className="flex items-center gap-3 lg:gap-5 shrink-0">
          <nav
            className="hidden lg:flex items-center gap-5"
            aria-label="Primary hospital navigation"
          >
            <NavLink to="/find-us" className={navLinkClass}>
              Find Us
            </NavLink>
            <NavLink to="/doctors" className={navLinkClass}>
              Find Doctor
            </NavLink>
            <NavLink to="/pharmacy-portal" className={navLinkClass}>
              Pharmacy
            </NavLink>
          </nav>

          <Link
            to={patientPortalPath}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Patient Portal</span>
          </Link>

          {isAuthenticated && user && (
            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200 shrink-0">
              <Link
                to={staffDashboardPath}
                className="px-2.5 py-1 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
                title="Open your dashboard"
              >
                {ROLE_BADGE_LABELS[user.role] || user.role}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Log Out"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-red-700 hover:bg-red-50 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Logout</span>
              </button>
            </div>
          )}

          {/* Mobile Controls (Search toggle & Menu toggle) */}
          <div className="flex items-center gap-1.5 lg:hidden">
            <button
              type="button"
              onClick={() => {
                setMobileSearchOpen((prev) => !prev);
                setMobileMenuOpen(false);
              }}
              aria-label={mobileSearchOpen ? 'Close search' : 'Open search'}
              aria-expanded={mobileSearchOpen}
              className="md:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              <Search className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen((prev) => !prev);
                setMobileSearchOpen(false);
              }}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="p-2 text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Expandable Mobile Global Search Drawer (keeps sticky header compact until opened) */}
      {mobileSearchOpen && (
        <div
          ref={mobileSearchRef}
          className="md:hidden border-t border-slate-200 bg-white px-4 py-3 relative"
        >
          <form onSubmit={handleSearchSubmit} role="search" aria-label="Mobile global search">
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                autoFocus
                value={query}
                onFocus={() => {
                  if (query.trim().length >= 2) setDropdownOpen(true);
                }}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Doctors, MR Number, Medicines, MRI/CT Scan..."
                aria-label="Mobile search Doctors, MR Number, Medicines, MRI/CT Scan"
                className="w-full pl-9 pr-8 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setResults(null);
                  }}
                  aria-label="Clear mobile search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 p-1"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </form>
          {renderSearchDropdown()}
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1.5"
          aria-label="Mobile hospital navigation"
        >
          <NavLink
            to="/find-us"
            className="block px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            Find Us
          </NavLink>
          <NavLink
            to="/doctors"
            className="block px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            Find Doctor
          </NavLink>
          <NavLink
            to="/pharmacy-portal"
            className="block px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            Pharmacy
          </NavLink>
          <Link
            to={patientPortalPath}
            className="block px-3 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
          >
            Patient Portal
          </Link>
          {isAuthenticated && user && (
            <div className="pt-2 mt-2 border-t border-slate-200 flex items-center justify-between gap-3 px-1">
              <Link
                to={staffDashboardPath}
                className="text-xs font-semibold text-teal-800 hover:underline"
              >
                {ROLE_BADGE_LABELS[user.role] || user.role} Dashboard ({user.name})
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 rounded-lg cursor-pointer"
              >
                Logout
              </button>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
