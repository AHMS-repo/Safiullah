import { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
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
  city: 'Mardan',
  sehatCardEligible: true,
};

export default function LoginRegister() {
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'register' ? 'register' : 'login';

  const { login, registerPatient } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [activeTab, setActiveTab] = useState(initialTab);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [submittingLogin, setSubmittingLogin] = useState(false);

  const [signupForm, setSignupForm] = useState(INITIAL_SIGNUP);
  const [signupErrors, setSignupErrors] = useState({});
  const [submittingSignup, setSubmittingSignup] = useState(false);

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

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 sm:px-6 py-12">
        {location.state?.preselectedDoctorName && (
          <div className="mb-6 bg-teal-50 border border-teal-200 rounded-xl px-4 py-3 text-sm text-teal-900">
            Sign in as a Patient or register an MR number to confirm your appointment with{' '}
            <span className="font-semibold">{location.state.preselectedDoctorName}</span>.
          </div>
        )}

        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-medium text-teal-800 mb-3">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>SmartHMS Secure Portal</span>
          </div>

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
                <h1 className="font-display text-xl font-bold text-slate-900">
                  Sign in to SmartHMS
                </h1>
                <p className="text-xs text-slate-600 mt-1">
                  Enter your registered hospital or patient email and password.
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
                <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Enter your email"
                  required
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 mb-1.5">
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
                <h1 className="font-display text-xl font-bold text-slate-900">
                  New Patient Registration
                </h1>
                <p className="text-xs text-slate-600 mt-1">
                  Generates a permanent SmartHMS Medical Record (MR) number linked to your CNIC.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-name" className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input id="reg-name" type="text" value={signupForm.name} onChange={(e) => handleSignupChange('name', e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600" />
                  {signupErrors.name && <p className="text-xs text-red-700 mt-1">{signupErrors.name}</p>}
                </div>

                <div>
                  <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
                  <input id="reg-email" type="email" value={signupForm.email} onChange={(e) => handleSignupChange('email', e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600" />
                  {signupErrors.email && <p className="text-xs text-red-700 mt-1">{signupErrors.email}</p>}
                </div>

                <div>
                  <label htmlFor="reg-password" className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                  <input id="reg-password" type="password" value={signupForm.password} onChange={(e) => handleSignupChange('password', e.target.value)} placeholder="Min 6 characters" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600" />
                  {signupErrors.password && <p className="text-xs text-red-700 mt-1">{signupErrors.password}</p>}
                </div>

                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
                  <input id="reg-phone" type="tel" value={signupForm.phone} onChange={(e) => handleSignupChange('phone', e.target.value)} placeholder="0300-1234567" className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600" />
                  {signupErrors.phone && <p className="text-xs text-red-700 mt-1">{signupErrors.phone}</p>}
                </div>

                <div>
                  <label htmlFor="reg-cnic" className="block text-xs font-medium text-slate-700 mb-1">CNIC (13 Digits)</label>
                  <input id="reg-cnic" type="text" value={signupForm.cnic} onChange={(e) => handleSignupChange('cnic', e.target.value)} placeholder="16101-1234567-1" className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600" />
                  {signupErrors.cnic && <p className="text-xs text-red-700 mt-1">{signupErrors.cnic}</p>}
                </div>

                <div>
                  <label htmlFor="reg-dob" className="block text-xs font-medium text-slate-700 mb-1">Date of Birth</label>
                  <input id="reg-dob" type="date" value={signupForm.dob} onChange={(e) => handleSignupChange('dob', e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600" />
                  {signupErrors.dob && <p className="text-xs text-red-700 mt-1">{signupErrors.dob}</p>}
                </div>

                <div>
                  <label htmlFor="reg-gender" className="block text-xs font-medium text-slate-700 mb-1">Gender</label>
                  <select id="reg-gender" value={signupForm.gender} onChange={(e) => handleSignupChange('gender', e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600">
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="reg-blood" className="block text-xs font-medium text-slate-700 mb-1">Blood Group</label>
                  <select id="reg-blood" value={signupForm.bloodGroup} onChange={(e) => handleSignupChange('bloodGroup', e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600">
                    {BLOOD_GROUPS.map((bg) => (<option key={bg} value={bg}>{bg}</option>))}
                  </select>
                </div>

                <div>
                  <label htmlFor="reg-address" className="block text-xs font-medium text-slate-700 mb-1">Address</label>
                  <input id="reg-address" type="text" value={signupForm.address} onChange={(e) => handleSignupChange('address', e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600" />
                  {signupErrors.address && <p className="text-xs text-red-700 mt-1">{signupErrors.address}</p>}
                </div>

                <div>
                  <label htmlFor="reg-city" className="block text-xs font-medium text-slate-700 mb-1">City</label>
                  <input id="reg-city" type="text" value={signupForm.city} onChange={(e) => handleSignupChange('city', e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600" />
                  {signupErrors.city && <p className="text-xs text-red-700 mt-1">{signupErrors.city}</p>}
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
                disabled={submittingSignup}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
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