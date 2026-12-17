import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Lock,
  Pill,
  ShieldCheck,
  Stethoscope,
  User,
} from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { formatCNIC, getDashboardHomeForRole } from '../../utils/hmsHelpers';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

const PORTALS = [
  {
    id: 'admin',
    label: 'Admin',
    icon: ShieldCheck,
    subtitle: 'Hospital Administration Portal',
    allowedRoles: ['admin'],
  },
  {
    id: 'staff',
    label: 'Staff',
    icon: Stethoscope,
    subtitle: 'Doctor & Receptionist Portal',
    allowedRoles: ['doctor', 'receptionist'],
  },
  {
    id: 'patient',
    label: 'Patient',
    icon: User,
    subtitle: 'Patient Portal & MR Registration',
    allowedRoles: ['patient'],
  },
  {
    id: 'pharmacy',
    label: 'Pharmacy',
    icon: Pill,
    subtitle: 'Clinical Pharmacist Portal',
    allowedRoles: ['pharmacist'],
  },
];

const INITIAL_SIGNUP = {
  name: '',
  email: '',
  password: '',
  phone: '',
  cnic: '',
  dob: '',
  gender: 'Male',
  bloodGroup: 'B+',
  address: '',
  city: 'Mardan',
  sehatCardEligible: true,
};

const getInitialPortalId = (searchParams) => {
  if (searchParams.get('tab') === 'register') return 'patient';

  const role = searchParams.get('role');
  if (role === 'patient') return 'patient';
  if (['staff', 'doctor', 'receptionist'].includes(role)) return 'staff';
  if (['pharmacy', 'pharmacist'].includes(role)) return 'pharmacy';
  return 'admin';
};

export default function LoginRegister() {
  const [searchParams] = useSearchParams();
  const { login, registerPatient, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [activePortalId, setActivePortalId] = useState(() => getInitialPortalId(searchParams));
  const [activeTab, setActiveTab] = useState(
    searchParams.get('tab') === 'register' ? 'register' : 'login',
  );
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [submittingLogin, setSubmittingLogin] = useState(false);

  const [signupForm, setSignupForm] = useState(INITIAL_SIGNUP);
  const [signupErrors, setSignupErrors] = useState({});
  const [submittingSignup, setSubmittingSignup] = useState(false);

  useEffect(() => {
    setActivePortalId(getInitialPortalId(searchParams));
    setActiveTab(searchParams.get('tab') === 'register' ? 'register' : 'login');
  }, [searchParams]);

  const activePortalIndex = PORTALS.findIndex((portal) => portal.id === activePortalId);
  const activePortal = PORTALS[activePortalIndex];
  const ActivePortalIcon = activePortal.icon;

  const redirectTarget = (role) => {
    const requested = location.state?.from?.pathname;
    if (requested && requested !== '/login' && requested !== '/register') {
      return requested;
    }
    return getDashboardHomeForRole(role);
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');
    setSubmittingLogin(true);
    try {
      const result = await login(loginEmail, loginPassword);
      if (!result.success) {
        setLoginError(result.error);
        return;
      }
      if (!activePortal.allowedRoles.includes(result.user.role)) {
        logout();
        setLoginError(
          `This account is not authorized for the ${activePortal.label} portal. Please switch to the correct tab above.`,
        );
        return;
      }
      navigate(redirectTarget(result.user.role), { replace: true });
    } finally {
      setSubmittingLogin(false);
    }
  };

  const handleSignupChange = (field, value) => {
    const nextValue = field === 'cnic' ? formatCNIC(value) : value;
    setSignupForm((prev) => ({ ...prev, [field]: nextValue }));
    if (signupErrors[field]) {
      setSignupErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setSubmittingSignup(true);
    try {
      const result = await registerPatient(signupForm);
      if (!result.success) {
        setSignupErrors(result.errors || {});
        return;
      }
      navigate('/patient', { replace: true });
    } finally {
      setSubmittingSignup(false);
    }
  };

  const selectPortal = (portalId) => {
    setActivePortalId(portalId);
    if (portalId !== 'patient') {
      setActiveTab('login');
    }
    setLoginError('');
    setSignupErrors({});
  };

  const inputClass =
    'w-full px-3.5 py-2.5 text-sm rounded-xl bg-white/[0.05] border border-white/15 text-white placeholder:text-slate-400 focus:outline-none focus:border-teal-300 focus:ring-2 focus:ring-teal-400/25 transition';

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#061018] text-white">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute -left-28 top-20 h-72 w-72 rounded-full bg-teal-400/15 blur-[90px]" />
        <div className="absolute right-[-70px] top-[-30px] h-80 w-80 rounded-full bg-cyan-400/12 blur-[100px]" />
        <div className="absolute bottom-[-110px] left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-blue-600/18 blur-[110px]" />
      </div>

      <main className="relative z-10 mx-auto flex w-full max-w-3xl flex-col px-3 py-8 sm:px-6 sm:py-12">
        {location.state?.preselectedDoctorName && (
          <div
            role="status"
            className="mb-4 rounded-2xl border border-teal-300/20 bg-teal-300/[0.08] px-4 py-3 text-sm text-teal-100 backdrop-blur-xl"
          >
            Sign in as a Patient or register an MR number to confirm your appointment with{' '}
            <span className="font-semibold">{location.state.preselectedDoctorName}</span>.
          </div>
        )}

        <section
          className="relative mb-4 h-[82px] w-full overflow-hidden rounded-full border border-white/20 bg-white/[0.06] shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_20px_50px_rgba(0,0,0,0.45)] backdrop-blur-2xl"
          aria-label="Portal navigation"
        >
          <div
            className="absolute bottom-0 left-0 h-full w-1/4 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: `translateX(${activePortalIndex * 100}%)` }}
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 100 82"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full"
              style={{ filter: 'drop-shadow(0 0 7px rgba(45,212,191,0.85))' }}
            >
              <defs>
                <linearGradient id="liquidWaveFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgba(94,234,212,0.38)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0.06)" />
                </linearGradient>
              </defs>
              <path
                d="M 0 72 C 18 72, 31 13, 50 13 C 69 13, 82 72, 100 72 L 100 82 L 0 82 Z"
                fill="url(#liquidWaveFill)"
              />
              <path
                d="M 0 72 C 18 72, 31 13, 50 13 C 69 13, 82 72, 100 72"
                fill="none"
                stroke="#99f6e4"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-[#99f6e4]/70 shadow-[0_0_8px_rgba(45,212,191,0.9)]" />

          <div
            className="relative z-10 grid h-full grid-cols-4"
            role="tablist"
            aria-label="Select portal"
          >
            {PORTALS.map((portal) => {
              const Icon = portal.icon;
              const isActive = portal.id === activePortalId;
              return (
                <button
                  key={portal.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => selectPortal(portal.id)}
                  className={`group flex min-w-0 cursor-pointer flex-col items-center justify-end pb-2.5 text-center transition-colors sm:pb-3 ${
                    isActive
                      ? 'text-white'
                      : 'text-white/60 hover:text-white/90'
                  }`}
                >
                  <Icon
                    className={`mb-1 h-[18px] w-[18px] transition-all sm:h-5 sm:w-5 ${
                      isActive
                        ? 'drop-shadow-[0_0_7px_rgba(153,246,228,0.95)]'
                        : 'stroke-[1.7]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="max-w-full truncate px-1 text-[10px] font-semibold tracking-wide sm:text-xs">
                    {portal.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-3xl border border-white/15 bg-white/[0.06] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_24px_60px_rgba(0,0,0,0.45)] backdrop-blur-2xl sm:p-7">
          <div className="mb-5 flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-teal-200/25 bg-teal-300/10 shadow-[0_0_24px_rgba(45,212,191,0.12)]">
              <ActivePortalIcon className="h-5 w-5 text-teal-100 drop-shadow-[0_0_6px_rgba(153,246,228,0.7)]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal-200/80">SmartHMS Secure Portal</p>
              <h1 className="mt-1 text-xl font-bold text-white sm:text-2xl">
                {activeTab === 'register' && activePortalId === 'patient'
                  ? 'New Patient Registration'
                  : `${activePortal.label} Sign In`}
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-300 sm:text-sm">
                {activeTab === 'register' && activePortalId === 'patient'
                  ? 'Generate a permanent SmartHMS Medical Record linked to your CNIC.'
                  : activePortal.subtitle}
              </p>
            </div>
          </div>

          {activePortalId === 'patient' && (
            <div
              className="mb-5 inline-flex w-full rounded-full border border-white/15 bg-black/10 p-1 backdrop-blur-xl sm:w-auto"
              role="tablist"
              aria-label="Patient authentication mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'login'}
                onClick={() => setActiveTab('login')}
                className={`flex-1 rounded-full px-4 py-2 text-xs font-semibold transition sm:flex-none ${
                  activeTab === 'login'
                    ? 'bg-teal-300/15 text-white shadow-[inset_0_0_0_1px_rgba(153,246,228,0.25)]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'register'}
                onClick={() => setActiveTab('register')}
                className={`flex-1 rounded-full px-4 py-2 text-xs font-semibold transition sm:flex-none ${
                  activeTab === 'register'
                    ? 'bg-teal-300/15 text-white shadow-[inset_0_0_0_1px_rgba(153,246,228,0.25)]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Register (New MR)
              </button>
            </div>
          )}

          {(activePortalId !== 'patient' || activeTab === 'login') ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
              {loginError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-300/20 bg-rose-400/[0.08] px-3.5 py-3 text-xs text-rose-100"
                >
                  <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{loginError}</span>
                </div>
              )}

              <div>
                <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-slate-200">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Enter your email"
                  required
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="login-password" className="mb-1.5 block text-xs font-medium text-slate-200">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter password"
                  required
                  className={inputClass}
                />
              </div>

              <button
                type="submit"
                disabled={submittingLogin}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-100/35 bg-gradient-to-r from-teal-600 via-emerald-500 to-teal-400 px-4 py-3 text-sm font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_30px_rgba(20,184,166,0.24)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>{submittingLogin ? 'Signing In...' : 'Sign In'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignupSubmit} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-name" className="mb-1 block text-xs font-medium text-slate-200">Full Name</label>
                  <input id="reg-name" type="text" value={signupForm.name} onChange={(e) => handleSignupChange('name', e.target.value)} className={inputClass} />
                  {signupErrors.name && <p className="mt-1 text-xs text-rose-300">{signupErrors.name}</p>}
                </div>

                <div>
                  <label htmlFor="reg-email" className="mb-1 block text-xs font-medium text-slate-200">Email Address</label>
                  <input id="reg-email" type="email" value={signupForm.email} onChange={(e) => handleSignupChange('email', e.target.value)} className={inputClass} />
                  {signupErrors.email && <p className="mt-1 text-xs text-rose-300">{signupErrors.email}</p>}
                </div>

                <div>
                  <label htmlFor="reg-password" className="mb-1 block text-xs font-medium text-slate-200">Password</label>
                  <input id="reg-password" type="password" value={signupForm.password} onChange={(e) => handleSignupChange('password', e.target.value)} placeholder="Min 6 characters" className={inputClass} />
                  {signupErrors.password && <p className="mt-1 text-xs text-rose-300">{signupErrors.password}</p>}
                </div>

                <div>
                  <label htmlFor="reg-phone" className="mb-1 block text-xs font-medium text-slate-200">Phone Number</label>
                  <input id="reg-phone" type="tel" value={signupForm.phone} onChange={(e) => handleSignupChange('phone', e.target.value)} placeholder="0300-1234567" className={`${inputClass} font-mono`} />
                  {signupErrors.phone && <p className="mt-1 text-xs text-rose-300">{signupErrors.phone}</p>}
                </div>

                <div>
                  <label htmlFor="reg-cnic" className="mb-1 block text-xs font-medium text-slate-200">CNIC (13 Digits)</label>
                  <input id="reg-cnic" type="text" value={signupForm.cnic} onChange={(e) => handleSignupChange('cnic', e.target.value)} placeholder="16101-1234567-1" className={`${inputClass} font-mono`} />
                  {signupErrors.cnic && <p className="mt-1 text-xs text-rose-300">{signupErrors.cnic}</p>}
                </div>

                <div>
                  <label htmlFor="reg-dob" className="mb-1 block text-xs font-medium text-slate-200">Date of Birth</label>
                  <input id="reg-dob" type="date" value={signupForm.dob} onChange={(e) => handleSignupChange('dob', e.target.value)} className={`${inputClass} [color-scheme:dark]`} />
                  {signupErrors.dob && <p className="mt-1 text-xs text-rose-300">{signupErrors.dob}</p>}
                </div>

                <div>
                  <label htmlFor="reg-gender" className="mb-1 block text-xs font-medium text-slate-200">Gender</label>
                  <select id="reg-gender" value={signupForm.gender} onChange={(e) => handleSignupChange('gender', e.target.value)} className={inputClass}>
                    <option className="bg-[#0f1f2d] text-white" value="Male">Male</option>
                    <option className="bg-[#0f1f2d] text-white" value="Female">Female</option>
                    <option className="bg-[#0f1f2d] text-white" value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="reg-blood" className="mb-1 block text-xs font-medium text-slate-200">Blood Group</label>
                  <select id="reg-blood" value={signupForm.bloodGroup} onChange={(e) => handleSignupChange('bloodGroup', e.target.value)} className={inputClass}>
                    {BLOOD_GROUPS.map((bg) => (<option className="bg-[#0f1f2d] text-white" key={bg} value={bg}>{bg}</option>))}
                  </select>
                </div>

                <div>
                  <label htmlFor="reg-address" className="mb-1 block text-xs font-medium text-slate-200">Address</label>
                  <input id="reg-address" type="text" value={signupForm.address} onChange={(e) => handleSignupChange('address', e.target.value)} className={inputClass} />
                  {signupErrors.address && <p className="mt-1 text-xs text-rose-300">{signupErrors.address}</p>}
                </div>

                <div>
                  <label htmlFor="reg-city" className="mb-1 block text-xs font-medium text-slate-200">City</label>
                  <input id="reg-city" type="text" value={signupForm.city} onChange={(e) => handleSignupChange('city', e.target.value)} className={inputClass} />
                  {signupErrors.city && <p className="mt-1 text-xs text-rose-300">{signupErrors.city}</p>}
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={signupForm.sehatCardEligible}
                  onChange={(e) => handleSignupChange('sehatCardEligible', e.target.checked)}
                  className="h-4 w-4 rounded border-white/20 bg-white/10 accent-teal-400"
                />
                <span>Link Qaumi Sehat Sahulat Card coverage (PKR 1,000,000/yr)</span>
              </label>

              <button
                type="submit"
                disabled={submittingSignup}
                className="w-full cursor-pointer rounded-full border border-teal-100/35 bg-gradient-to-r from-teal-600 via-emerald-500 to-teal-400 px-4 py-3 text-sm font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_30px_rgba(20,184,166,0.24)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submittingSignup ? 'Creating Account...' : 'Create Patient Account & Issue MR Number'}
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}