import axios from 'axios';

const STORAGE_SESSION_KEY = 'smarthms_auth_session';
const OFFLINE_CACHE_KEY = 'smarthms_api_offline';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 2000,
  headers: {
    'Content-Type': 'application/json',
  },
});

axiosClient.interceptors.request.use(
  (config) => {
    try {
      const raw = localStorage.getItem(STORAGE_SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.token) {
          config.headers.Authorization = `Bearer ${parsed.token}`;
          if (
            !import.meta.env.VITE_API_BASE_URL &&
            String(parsed.token).startsWith('smarthms-demo-')
          ) {
            const offlineErr = new Error('Offline preview demo session');
            offlineErr.isOfflineMode = true;
            return Promise.reject(offlineErr);
          }
        }
      }
      if (
        !import.meta.env.VITE_API_BASE_URL &&
        sessionStorage.getItem(OFFLINE_CACHE_KEY) === '1'
      ) {
        const offlineErr = new Error('Offline preview mode active');
        offlineErr.isOfflineMode = true;
        return Promise.reject(offlineErr);
      }
    } catch {
      // Ignore storage read errors
    }
    return config;
  },
  (error) => Promise.reject(error)
);

axiosClient.interceptors.response.use(
  (response) => {
    try {
      sessionStorage.removeItem(OFFLINE_CACHE_KEY);
    } catch {
      // Ignore storage errors
    }
    return response;
  },
  (error) => {
    if (
      !import.meta.env.VITE_API_BASE_URL &&
      error &&
      !error.response &&
      !error.isOfflineMode
    ) {
      try {
        sessionStorage.setItem(OFFLINE_CACHE_KEY, '1');
      } catch {
        // Ignore storage errors
      }
    }
    return Promise.reject(error);
  }
);

export function isNetworkOrOfflineError(error) {
  return Boolean(
    error &&
      (error.isOfflineMode ||
        !error.response ||
        error.code === 'ERR_NETWORK' ||
        error.code === 'ECONNABORTED')
  );
}

export default axiosClient;
