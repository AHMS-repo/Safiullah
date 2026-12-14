import { useState } from 'react';
import {
  Building2,
  ClipboardCheck,
  Lock,
  Pill,
  ShieldCheck,
  Stethoscope,
  User,
} from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { DEMO_ACCOUNTS } from '../../data/mockData';
import { formatCNIC, getDashboardHomeForRole } from '../../utils/hmsHelpers';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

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
  city: 'Lahore',
  sehatCardEligible: true,
};

const DEMO_BUTTONS = [
  {
    role: 'admin',
    label: 'Demo: Admin',
    person: DEMO_ACCOUNTS.admin.name,
    subtitle: 'Hospital Analytics & Staff',
    icon: ShieldCheck,
  },
  {
    role: 'doctor',
    label: 'Demo: Doctor',
    person: DEMO_ACCOUNTS.doctor.name,
    subtitle: 'Cardiology OPD & Queue',
    icon: Stethoscope,
  },
  {
    role: 'receptionist',
    label: 'Demo: Receptionist',
    person: DEMO_ACCOUNTS.receptionist.name,
    subtitle: 'OPD Tokens & New MR Intake',
    icon: ClipboardCheck,
  },
  {
    role: 'pharmacist',
    label: 'Demo Pharmacy',
    person: DEMO_ACCOUNTS.pharmacist.name,
    subtitle: 'Dispense Queue & Stock Manager',
    icon: Pill,
  },
  {
    role: 'patient',
    label: 'Demo: Patient',
    person: `${DEMO_ACCOUNTS.patient.name} (${DEMO_ACCOUNTS.patient.mr_number})`,
    subtitle: 'Sehat Card Wallet',
    icon: User,
  },
];

export default function LoginRegister() {
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'register' ? 'register' : 'login';

  const { quickLogin, login, registerPatient } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [activeTab, setActiveTab] = useState(initialTab);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [submittingRole, setSubmittingRole] = useState(null);
  const [submittingLogin, setSubmittingLogin] = useState(false);

  const [signupForm, setSignupForm] = useState(INITIAL_SIGNUP);
  const [signupErrors, setSignupErrors] = useState({});

  const redirectTarget = (role) => {
    const requested = location.state?.from?.pathname;
    if (requested && requested !== '/login' && requested !== '/register') {
      return requested;
    }
    return getDashboardHomeForRole(role);
  };

  const handleQuickDemo = async (role) => {
    setLoginError('');
    setSubmittingRole(role);
    try {
      const result = await quickLogin(role);
      if (result.success) {
        navigate(redirectTarget(result.user.role), { replace: true });
      } else {
        setLoginError(result.error || 'Demo login failed.');
      }
    } finally {
      setSubmittingRole(null);
    }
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

  const handleSignupSubmit = (e) => {
    e.preventDefault();
    const result = registerPatient(signupForm);
    if (!result.success) {
      setSignupErrors(result.errors || {});
      return;
    }
    navigate('/patient', { replace: true });
  };

  const requestedRole = searchParams.get('role');

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {requestedRole === 'patient' && !location.state?.preselectedDoctorName && (
          <div className="mb-6 bg-teal-50 border border-teal-200 rounded-xl px-4 py-3 text-sm text-teal-900">
            Patient Portal Access: Use <strong>Demo: Patient</strong>, sign in with your patient credentials, or switch to <strong>Patient Signup (New MR)</strong> to book an online appointment.
          </div>
        )}
        {location.state?.preselectedDoctorName && (
          <div className="mb-6 bg-teal-50 border border-teal-200 rounded-xl px-4 py-3 text-sm text-teal-900">
            Sign in as a Patient or register an MR number to confirm your appointment with{' '}
            <span className="font-semibold">{location.state.preselectedDoctorName}</span>.
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: 5 Prominent Quick Demo Login Buttons */}
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
            <div className="flex items-center gap-2 text-xs font-medium text-teal-800 mb-2">
              <Building2 className="w-4 h-4" aria-hidden="true" />
              <span>Instant Role Preview</span>
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight mb-2">
              Quick Demo Login
            </h1>
            <p className="text-sm text-slate-600 mb-6">
              Select any hospital role below to enter its dashboard immediately with realistic Pakistani clinical records.
            </p>

            <div className="space-y-3">
              {DEMO_BUTTONS.map((btn) => {
                const Icon = btn.icon;
                const isSubmitting = submittingRole === btn.role;
                return (
                  <button
                    key={btn.role}
                    type="button"
                    disabled={submittingRole !== null}
                    onClick={() => handleQuickDemo(btn.role)}
                    className="w-full text-left p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-teal-50 hover:border-teal-300 transition-colors flex items-center gap-3.5 cursor-pointer group disabled:opacity-60"
                  >
                    <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 group-hover:border-teal-200 flex items-center justify-center text-teal-700 shrink-0">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-sm font-semibold text-slate-900">
                        {isSubmitting ? 'Signing in...' : btn.label}
                      </p>
                      <p className="text-xs text-slate-600 leading-snug">
                        {btn.person} · {btn.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Right Column: Unified Login & Patient Signup Form */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            <div
              className="inline-flex p-1 bg-slate-100 rounded-lg mb-6"
              role="tablist"
              aria-label="Authentication mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'login'}
                onClick={() => setActiveTab('login')}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Staff & Patient Login
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'register'}
                onClick={() => setActiveTab('register')}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Patient Signup (New MR)
              </button>
            </div>

            {activeTab === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Sign in to SmartHMS
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    Enter your hospital email (e.g. pharmacy@smarthms.pk, admin@smarthms.pk, or bilal.khan@gmail.com) and password.
                  </p>
                </div>

                {loginError && (
                  <div
                    role="alert"
                    className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
                  >
                    {loginError}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Email Address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="bilal.khan@gmail.com"
                    required
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter password"
                    required
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingLogin}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  <span>{submittingLogin ? 'Signing In...' : 'Sign In'}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleSignupSubmit} className="space-y-4" noValidate>
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    New Patient Registration
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    Generates a permanent SmartHMS Medical Record (MR) number linked to your Pakistani CNIC.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-name" className="block text-xs font-medium text-slate-700 mb-1">
                      Full Name
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      value={signupForm.name}
                      onChange={(e) => handleSignupChange('name', e.target.value)}
                      placeholder="Hamza Tariq"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    {signupErrors.name && (
                      <p className="text-xs text-red-700 mt-1">{signupErrors.name}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 mb-1">
                      Email Address
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      value={signupForm.email}
                      onChange={(e) => handleSignupChange('email', e.target.value)}
                      placeholder="hamza@example.pk"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    {signupErrors.email && (
                      <p className="text-xs text-red-700 mt-1">{signupErrors.email}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="reg-password" className="block text-xs font-medium text-slate-700 mb-1">
                      Password
                    </label>
                    <input
                      id="reg-password"
                      type="password"
                      value={signupForm.password}
                      onChange={(e) => handleSignupChange('password', e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    {signupErrors.password && (
                      <p className="text-xs text-red-700 mt-1">{signupErrors.password}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-700 mb-1">
                      Phone Number
                    </label>
                    <input
                      id="reg-phone"
                      type="tel"
                      value={signupForm.phone}
                      onChange={(e) => handleSignupChange('phone', e.target.value)}
                      placeholder="0300-1234567"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    {signupErrors.phone && (
                      <p className="text-xs text-red-700 mt-1">{signupErrors.phone}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="reg-cnic" className="block text-xs font-medium text-slate-700 mb-1">
                      CNIC (13 Digits)
                    </label>
                    <input
                      id="reg-cnic"
                      type="text"
                      value={signupForm.cnic}
                      onChange={(e) => handleSignupChange('cnic', e.target.value)}
                      placeholder="35202-4819203-1"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    {signupErrors.cnic && (
                      <p className="text-xs text-red-700 mt-1">{signupErrors.cnic}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="reg-dob" className="block text-xs font-medium text-slate-700 mb-1">
                      Date of Birth
                    </label>
                    <input
                      id="reg-dob"
                      type="date"
                      value={signupForm.dob}
                      onChange={(e) => handleSignupChange('dob', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    {signupErrors.dob && (
                      <p className="text-xs text-red-700 mt-1">{signupErrors.dob}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="reg-gender" className="block text-xs font-medium text-slate-700 mb-1">
                      Gender
                    </label>
                    <select
                      id="reg-gender"
                      value={signupForm.gender}
                      onChange={(e) => handleSignupChange('gender', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                    {signupErrors.gender && (
                      <p className="text-xs text-red-700 mt-1">{signupErrors.gender}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="reg-blood" className="block text-xs font-medium text-slate-700 mb-1">
                      Blood Group
                    </label>
                    <select
                      id="reg-blood"
                      value={signupForm.bloodGroup}
                      onChange={(e) => handleSignupChange('bloodGroup', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                    >
                      {BLOOD_GROUPS.map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                    {signupErrors.bloodGroup && (
                      <p className="text-xs text-red-700 mt-1">{signupErrors.bloodGroup}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="reg-address" className="block text-xs font-medium text-slate-700 mb-1">
                      Address
                    </label>
                    <input
                      id="reg-address"
                      type="text"
                      value={signupForm.address}
                      onChange={(e) => handleSignupChange('address', e.target.value)}
                      placeholder="House 12, Street 4, F-10/2"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    {signupErrors.address && (
                      <p className="text-xs text-red-700 mt-1">{signupErrors.address}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="reg-city" className="block text-xs font-medium text-slate-700 mb-1">
                      City
                    </label>
                    <input
                      id="reg-city"
                      type="text"
                      value={signupForm.city}
                      onChange={(e) => handleSignupChange('city', e.target.value)}
                      placeholder="Islamabad"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    {signupErrors.city && (
                      <p className="text-xs text-red-700 mt-1">{signupErrors.city}</p>
                    )}
                  </div>
                </div>

                <label className="flex items-center gap-2.5 pt-1 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={signupForm.sehatCardEligible}
                    onChange={(e) => handleSignupChange('sehatCardEligible', e.target.checked)}
                    className="w-4 h-4 text-teal-700 rounded border-slate-300 focus:ring-teal-600"
                  />
                  <span>Link Qaumi Sehat Sahulat Card coverage (PKR 1,000,000/yr)</span>
                </label>

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
                >
                  Create Patient Account & Issue MR Number
                </button>
              </form>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
