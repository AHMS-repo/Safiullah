import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import SidebarLayout from './components/SidebarLayout';
import TopNavbar from './components/TopNavbar';
import { AuthProvider } from './context/AuthContext';
import {
  AdminAnalytics,
  AdminOverview,
  AdminStaffDirectory,
  DoctorDashboard,
  PatientDashboard,
  ReceptionDashboard,
  SehatCardEstimator,
} from './pages/dashboards/RoleDashboards';
import PharmacyDashboard from './pages/pharmacy/PharmacyDashboard';
import DoctorsDirectoryPage from './pages/public/DoctorsDirectoryPage';
import FindUsPage from './pages/public/FindUsPage';
import LandingPage from './pages/public/LandingPage';
import LoginRegister from './pages/public/LoginRegister';
import PharmacyPortalPage from './pages/public/PharmacyPortalPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col">
          <TopNavbar />
          <div className="flex-1">
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/find-us" element={<FindUsPage />} />
              <Route path="/doctors" element={<DoctorsDirectoryPage />} />
              <Route path="/pharmacy-portal" element={<PharmacyPortalPage />} />
              <Route path="/login" element={<LoginRegister />} />
              <Route path="/register" element={<LoginRegister />} />

              {/* Admin Routes (Strictly Admin Only) */}
              <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                <Route element={<SidebarLayout />}>
                  <Route path="/admin" element={<AdminOverview />} />
                  <Route path="/admin/analytics" element={<AdminAnalytics />} />
                  <Route path="/admin/staff" element={<AdminStaffDirectory />} />
                  <Route
                    path="/admin/sehat-card"
                    element={<SehatCardEstimator initialBalance={1000000} />}
                  />
                </Route>
              </Route>

              {/* Doctor Routes */}
              <Route element={<ProtectedRoute allowedRoles={['doctor']} />}>
                <Route element={<SidebarLayout />}>
                  <Route path="/doctor" element={<DoctorDashboard />} />
                  <Route path="/doctor/queue" element={<DoctorDashboard />} />
                  <Route path="/doctor/prescriptions" element={<DoctorDashboard />} />
                </Route>
              </Route>

              {/* Receptionist Routes */}
              <Route element={<ProtectedRoute allowedRoles={['receptionist']} />}>
                <Route element={<SidebarLayout />}>
                  <Route path="/reception" element={<ReceptionDashboard />} />
                  <Route path="/reception/register" element={<ReceptionDashboard />} />
                  <Route path="/reception/appointments" element={<ReceptionDashboard />} />
                </Route>
              </Route>

              {/* Clinical Pharmacist Routes */}
              <Route element={<ProtectedRoute allowedRoles={['pharmacist', 'admin']} />}>
                <Route element={<SidebarLayout />}>
                  <Route path="/pharmacy/dashboard" element={<PharmacyDashboard />} />
                  <Route path="/pharmacy/prescriptions" element={<PharmacyDashboard />} />
                  <Route path="/pharmacy/inventory" element={<PharmacyDashboard />} />
                </Route>
              </Route>

              {/* Patient Routes */}
              <Route element={<ProtectedRoute allowedRoles={['patient']} />}>
                <Route element={<SidebarLayout />}>
                  <Route path="/patient" element={<PatientDashboard />} />
                  <Route path="/patient/dashboard" element={<PatientDashboard />} />
                  <Route path="/patient/appointments" element={<PatientDashboard />} />
                  <Route path="/patient/records" element={<PatientDashboard />} />
                  <Route
                    path="/patient/sehat-card"
                    element={<SehatCardEstimator initialBalance={845000} />}
                  />
                </Route>
              </Route>

              {/* Fallback Route */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

