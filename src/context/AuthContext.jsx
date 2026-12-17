import { createContext, useContext, useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import {
  VALID_ROLES,
  validatePatientRegistration,
} from '../utils/hmsHelpers';

const STORAGE_SESSION_KEY = 'smarthms_auth_session';
const AuthContext = createContext(null);

function readStoredSession() {
  try {
    const raw = localStorage.getItem(STORAGE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.token && !String(parsed.token).startsWith('smarthms-demo-') && VALID_ROLES.includes(parsed.role)) {
      return parsed;
    }
    localStorage.removeItem(STORAGE_SESSION_KEY);
    return null;
  } catch {
    return null;
  }
}

function normalizeAuthSession(payload, fallbackRole = null) {
  const userObj = payload?.user || payload || {};
  const role = userObj.role || fallbackRole;
  const token = payload?.access_token || payload?.token || userObj.token || null;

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
    sehatCardEligible: Boolean(userObj.sehatCardEligible ?? userObj.sehat_card_active),
    sehatCardNumber: userObj.sehatCardNumber ?? null,
    sehatCardRemainingPkr: userObj.sehatCardRemainingPkr ?? 0,
    assistantName: userObj.assistantName ?? null,
    assistantPhone: userObj.assistantPhone ?? null,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readStoredSession());

  useEffect(() => {
    try {
      if (user) {
        localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(STORAGE_SESSION_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [user]);

  const quickLogin = async () => ({
    success: false,
    error: 'Demo login is disabled. Please sign in with your registered credentials.',
  });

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
      return { success: false, error: 'Invalid server response.' };
    } catch (error) {
      return {
        success: false,
        error: error?.response?.data?.detail || 'Invalid email or password, or backend server is offline.',
      };
    }
  };

  const registerPatient = async (formData) => {
    const validation = validatePatientRegistration(formData);
    if (!validation.valid) {
      return { success: false, errors: validation.errors };
    }

    try {
      const response = await axiosClient.post('/api/auth/register', {
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        phone: formData.phone.trim(),
        cnic: formData.cnic.trim(),
        dob: formData.dob,
        gender: formData.gender,
        blood_group: formData.bloodGroup,
        address: formData.address.trim(),
        city: formData.city.trim(),
        payment_mode: formData.sehatCardEligible ? 'sehat_card' : 'self_pay',
      });
      const sessionUser = normalizeAuthSession(response.data, 'patient');
      if (sessionUser?.token) {
        setUser(sessionUser);
        return { success: true, user: sessionUser };
      }
      return { success: false, errors: { email: 'Registration failed.' } };
    } catch (error) {
      const detail = error?.response?.data?.detail || 'Could not register patient account.';
      return { success: false, errors: { email: detail } };
    }
  };

  const logout = () => {
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user && user.token),
        quickLogin,
        login,
        registerPatient,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}