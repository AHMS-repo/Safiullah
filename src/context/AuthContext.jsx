import { createContext, useContext, useEffect, useState } from 'react';
import axiosClient, { isNetworkOrOfflineError } from '../api/axiosClient';
import { DEMO_ACCOUNTS, PATIENT_QUEUE_MOCK } from '../data/mockData';
import {
  VALID_ROLES,
  generateMRNumber,
  validatePatientRegistration,
} from '../utils/hmsHelpers';

const STORAGE_SESSION_KEY = 'smarthms_auth_session';
const STORAGE_PATIENTS_KEY = 'smarthms_registered_patients';

const AuthContext = createContext(null);

function readStoredSession() {
  try {
    const raw = localStorage.getItem(STORAGE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.token && VALID_ROLES.includes(parsed.role)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function readStoredPatients() {
  try {
    const raw = localStorage.getItem(STORAGE_PATIENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function normalizeAuthSession(payload, fallbackRole = null) {
  const userObj = payload?.user || payload || {};
  const role = userObj.role || fallbackRole;
  const token =
    payload?.access_token || payload?.token || userObj.token || null;

  return {
    token,
    id: userObj.id ?? null,
    role,
    name: userObj.name || 'SmartHMS User',
    mr_number: userObj.mr_number ?? payload?.mr_number ?? null,
    email: userObj.email || '',
    title: userObj.title || '',
    department: userObj.department || '',
    specialization: userObj.specialization ?? null,
    doctor_id: userObj.doctor_id ?? payload?.doctor_id ?? null,
    phone: userObj.phone || '',
    cnic: userObj.cnic ?? null,
    city: userObj.city ?? null,
    bloodGroup: userObj.bloodGroup ?? userObj.blood_group ?? null,
    sehatCardEligible: Boolean(
      userObj.sehatCardEligible ?? userObj.sehat_card_active
    ),
    sehatCardNumber: userObj.sehatCardNumber ?? null,
    sehatCardRemainingPkr: userObj.sehatCardRemainingPkr ?? 0,
    assistantName: userObj.assistantName ?? null,
    assistantPhone: userObj.assistantPhone ?? null,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readStoredSession());
  const [registeredPatients, setRegisteredPatients] = useState(() =>
    readStoredPatients()
  );

  useEffect(() => {
    try {
      if (user) {
        localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(STORAGE_SESSION_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [user]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_PATIENTS_KEY,
        JSON.stringify(registeredPatients)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [registeredPatients]);

  const buildLocalDemoSession = (role) => {
    const template = DEMO_ACCOUNTS[role];
    if (!template) {
      return { success: false, error: `Unsupported role: ${role}` };
    }
    const sessionUser = normalizeAuthSession(template, template.role);
    setUser(sessionUser);
    return { success: true, user: sessionUser };
  };

  const quickLogin = async (role) => {
    try {
      const response = await axiosClient.post(`/api/auth/demo-login/${role}`);
      const sessionUser = normalizeAuthSession(response.data, role);
      if (sessionUser?.token && VALID_ROLES.includes(sessionUser.role)) {
        setUser(sessionUser);
        return { success: true, user: sessionUser };
      }
    } catch (error) {
      if (!isNetworkOrOfflineError(error)) {
        return {
          success: false,
          error:
            error?.response?.data?.detail ||
            `Unable to sign in as demo ${role}.`,
        };
      }
    }

    return buildLocalDemoSession(role);
  };

  const login = async (email, password) => {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');

    if (!normalizedEmail || !rawPassword) {
      return { success: false, error: 'Email and password are required.' };
    }

    try {
      const response = await axiosClient.post('/api/auth/login', {
        email: normalizedEmail,
        password: rawPassword,
      });
      const sessionUser = normalizeAuthSession(response.data);
      if (sessionUser?.token && VALID_ROLES.includes(sessionUser.role)) {
        setUser(sessionUser);
        return { success: true, user: sessionUser };
      }
    } catch (error) {
      if (!isNetworkOrOfflineError(error)) {
        return {
          success: false,
          error:
            error?.response?.data?.detail || 'Invalid email or password.',
        };
      }
    }

    // Offline / Vite Preview fallback credentials
    const emailAliases = {
      'doctor@smarthms.pk': DEMO_ACCOUNTS.doctor,
      'dr.hamza@smarthms.pk': DEMO_ACCOUNTS.doctor,
      'patient@smarthms.pk': DEMO_ACCOUNTS.patient,
    };

    const demoMatch =
      emailAliases[normalizedEmail] ||
      Object.values(DEMO_ACCOUNTS).find(
        (acct) => acct.email.toLowerCase() === normalizedEmail
      );

    if (demoMatch) {
      if (rawPassword.length < 4) {
        return {
          success: false,
          error:
            'Invalid credentials. Password must be at least 4 characters.',
        };
      }
      return buildLocalDemoSession(demoMatch.role);
    }

    const customPatient = registeredPatients.find(
      (p) =>
        p.email.toLowerCase() === normalizedEmail && p.password === rawPassword
    );
    if (customPatient) {
      const { password: _removed, ...safePatient } = customPatient;
      setUser(safePatient);
      return { success: true, user: safePatient };
    }

    return {
      success: false,
      error:
        'No account matched those credentials. Use a Demo Login button or register a new patient account.',
    };
  };

  const registerPatient = (formData) => {
    const validation = validatePatientRegistration(formData);
    if (!validation.valid) {
      return { success: false, errors: validation.errors };
    }

    const emailNormalized = formData.email.trim().toLowerCase();
    const emailTaken =
      Object.values(DEMO_ACCOUNTS).some(
        (a) => a.email.toLowerCase() === emailNormalized
      ) ||
      registeredPatients.some(
        (p) => p.email.toLowerCase() === emailNormalized
      );

    if (emailTaken) {
      return {
        success: false,
        errors: { email: 'An account with this email already exists.' },
      };
    }

    const existingMRs = [
      ...PATIENT_QUEUE_MOCK.map((item) => item.mr_number),
      ...registeredPatients.map((item) => item.mr_number),
      DEMO_ACCOUNTS.patient.mr_number,
    ];
    const mrNumber = generateMRNumber(existingMRs);
    const cnicDigits = formData.cnic.replace(/\D/g, '').slice(0, 5);

    const newPatientRecord = {
      token: `smarthms-patient-${mrNumber.toLowerCase()}-${Date.now()}`,
      role: 'patient',
      name: formData.name.trim(),
      mr_number: mrNumber,
      email: emailNormalized,
      password: formData.password,
      title: 'Registered Patient',
      department: 'OPD Patient Portal',
      phone: formData.phone.trim(),
      cnic: formData.cnic.trim(),
      dob: formData.dob,
      gender: formData.gender,
      bloodGroup: formData.bloodGroup,
      address: formData.address.trim(),
      city: formData.city.trim(),
      sehatCardEligible: Boolean(formData.sehatCardEligible),
      sehatCardNumber: formData.sehatCardEligible
        ? `QSC-${cnicDigits}-109240`
        : null,
      sehatCardRemainingPkr: formData.sehatCardEligible ? 1000000 : 0,
    };

    setRegisteredPatients((prev) => [...prev, newPatientRecord]);
    const { password: _removed, ...sessionUser } = newPatientRecord;
    setUser(sessionUser);
    return { success: true, user: sessionUser };
  };

  const logout = () => {
    setUser(null);
  };

  const value = {
    user,
    isAuthenticated: Boolean(user && user.token),
    quickLogin,
    login,
    registerPatient,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
