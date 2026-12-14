import { useState } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  CalendarClock,
  ClipboardList,
  CreditCard,
  FileText,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  Pill,
  ShieldCheck,
  Stethoscope,
  UserPlus,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ROLE_NAV_MAP = {
  admin: [
    { label: 'Hospital Overview', to: '/admin', icon: LayoutDashboard, end: true },
    { label: 'Analytics & Revenue', to: '/admin/analytics', icon: BarChart3 },
    { label: 'Doctors & Assistants', to: '/admin/staff', icon: Stethoscope },
    { label: 'Sehat Card Claims', to: '/admin/sehat-card', icon: CreditCard },
  ],
  doctor: [
    { label: 'Doctor Console', to: '/doctor', icon: LayoutDashboard, end: true },
    { label: 'OPD Patient Queue', to: '/doctor/queue', icon: ClipboardList },
    { label: 'Prescriptions', to: '/doctor/prescriptions', icon: FileText },
  ],
  receptionist: [
    { label: 'Front Desk', to: '/reception', icon: LayoutDashboard, end: true },
    { label: 'New Patient MR', to: '/reception/register', icon: UserPlus },
    { label: 'Appointments', to: '/reception/appointments', icon: CalendarClock },
  ],
  pharmacist: [
    { label: 'Pharmacy Dashboard', to: '/pharmacy/dashboard', icon: LayoutDashboard, end: true },
    { label: 'Incoming Prescriptions', to: '/pharmacy/prescriptions', icon: PackageCheck },
    { label: 'Medicine Inventory', to: '/pharmacy/inventory', icon: Pill },
  ],
  patient: [
    { label: 'Patient Summary', to: '/patient', icon: LayoutDashboard, end: true },
    { label: 'Book Appointment', to: '/patient/appointments', icon: CalendarClock },
    { label: 'Medical Records', to: '/patient/records', icon: FileText },
    { label: 'Sehat Card Wallet', to: '/patient/sehat-card', icon: CreditCard },
  ],
};

const ROLE_LABELS = {
  admin: 'Administration',
  doctor: 'Physician Portal',
  receptionist: 'OPD Reception',
  pharmacist: 'Clinical Pharmacy',
  patient: 'Patient Portal',
};

export default function SidebarLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = ROLE_NAV_MAP[user?.role] || [];
  const activeNav =
    navItems.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    ) || navItems[0];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const renderNavLinks = (onNavigate) => (
    <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Dashboard navigation">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={Boolean(item.end)}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{item.label}</span>
          </NavLink>
        );
      })}

      <div className="pt-4 mt-4 border-t border-slate-800 space-y-1">
        <Link
          to="/"
          onClick={onNavigate}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap"
        >
          <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Public Hospital Site</span>
        </Link>
        {user?.role !== 'admin' && (
          <Link
            to="/admin/analytics"
            onClick={onNavigate}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-400 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Admin Analytics</span>
          </Link>
        )}
      </div>
    </nav>
  );

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 flex">
      {/* Deep Navy Corporate Tertiary Hospital Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-slate-900 text-white border-r border-slate-800">

        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/40">
          <p className="text-xs font-medium text-cyan-400">
            {ROLE_LABELS[user?.role] || 'Workspace'}
          </p>
          <p className="text-sm font-semibold text-white truncate mt-0.5">
            {user?.name}
          </p>
          <div className="flex items-center gap-2 text-xs text-slate-300 mt-1">
            <span className="capitalize">{user?.role}</span>
            {user?.mr_number && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono font-semibold text-cyan-300 tabular-nums">
                  {user.mr_number}
                </span>
              </>
            )}
          </div>
        </div>

        {renderNavLinks(undefined)}

        <div className="p-3 border-t border-slate-800">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-200 bg-slate-800 hover:bg-red-600 hover:text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Log Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-slate-900 text-white border-r border-slate-800 flex flex-col z-10">
            <div className="h-16 px-4 border-b border-slate-800 flex items-center justify-between">
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 font-display text-lg font-bold text-white"
              >
                <span className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center">
                  <Activity className="w-4 h-4" aria-hidden="true" />
                </span>
                <span>SmartHMS</span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 text-slate-300 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="px-4 py-3 border-b border-slate-800">
              <p className="text-sm font-semibold text-white">{user?.name}</p>
              <p className="text-xs text-cyan-300 mt-0.5">
                {ROLE_LABELS[user?.role]}
                {user?.mr_number ? ` · ${user.mr_number}` : ''}
              </p>
            </div>

            {renderNavLinks(() => setMobileOpen(false))}

            <div className="p-3 border-t border-slate-800">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-200 bg-slate-800 hover:bg-red-600 hover:text-white rounded-lg transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Log Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="h-12 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open dashboard sidebar"
              className="lg:hidden p-1.5 -ml-1.5 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <Building2 className="w-4 h-4 text-teal-700 shrink-0 hidden sm:block" aria-hidden="true" />
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                {ROLE_LABELS[user?.role] || 'Dashboard'}
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {activeNav?.label || 'Overview'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600 shrink-0">
            <span className="font-medium text-slate-900 truncate max-w-[160px]">{user?.name}</span>
            {user?.mr_number && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-teal-800 font-semibold tabular-nums">
                  {user.mr_number}
                </span>
              </>
            )}
          </div>
        </div>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children ? children : <Outlet />}
        </main>
      </div>
    </div>
  );
}
