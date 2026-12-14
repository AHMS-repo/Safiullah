import { ShieldAlert, ArrowLeft, LogOut } from 'lucide-react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { canAccessRoute, getDashboardHomeForRole } from '../utils/hmsHelpers';

export default function ProtectedRoute({ allowedRoles = [], children }) {
  const { user, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const hasAccess = canAccessRoute(user.role, allowedRoles);

  if (!hasAccess) {
    const isAdminAnalyticsAttempt = location.pathname.startsWith('/admin/analytics');
    const homePath = getDashboardHomeForRole(user.role);

    return (
      <div
        className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-12"
        data-testid="access-denied-screen"
      >
        <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-8">
          <div className="w-12 h-12 rounded-lg bg-red-50 border border-red-200 flex items-center justify-center text-red-700 mb-6">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>

          <p className="font-mono text-xs font-semibold tracking-wider text-red-700 mb-2">
            HTTP 403 · RESTRICTED CLINICAL ROUTE
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight mb-3">
            403 Access Denied
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            {isAdminAnalyticsAttempt
              ? 'Hospital financial and occupancy analytics (/admin/analytics) are restricted strictly to Medical Superintendent & Administrator accounts.'
              : 'Your current account role does not have authorization to view this clinical workspace.'}
          </p>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mb-6 text-xs text-slate-600 space-y-1.5">
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500">Signed in as</span>
              <span className="font-medium text-slate-900">{user.name}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500">Active Role</span>
              <span className="font-mono uppercase text-slate-900">{user.role}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500">Required Clearance</span>
              <span className="font-mono uppercase text-red-700">
                {allowedRoles.join(', ')}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(homePath)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Return to My Dashboard
            </button>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/login');
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return children ? children : <Outlet />;
}
