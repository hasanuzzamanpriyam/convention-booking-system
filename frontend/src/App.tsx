import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '@hooks/useAuth';
import { Role } from '@types';
import Layout from '@components/Layout';
import LoginPage from '@pages/LoginPage';
import RegisterPage from '@pages/RegisterPage';
import ForgotPasswordPage from '@pages/ForgotPasswordPage';
import ResetPasswordPage from '@pages/ResetPasswordPage';
import DashboardPage from '@pages/DashboardPage';
import HallsPage from '@pages/HallsPage';
import PackagesPage from '@pages/PackagesPage';
import BookingsPage from '@pages/BookingsPage';
import ReportsPage from '@pages/ReportsPage';
import PublicVenuesPage from '@pages/PublicVenuesPage';
import PublicVenueDetailPage from '@pages/PublicVenueDetailPage';
import SuperAdminPage from '@pages/SuperAdminPage';
import OwnerSettingsPage from '@pages/OwnerSettingsPage';
import CashHandoverPage from '@pages/CashHandoverPage';
import AuditLogsPage from '@pages/AuditLogsPage';
import ProfilePage from '@pages/ProfilePage';

function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: Role[];
}) {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen text-slate-600 font-medium">
        Loading...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === 'SUPER_ADMIN' ? '/super-admin' : '/'} replace />;
  }

  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen text-slate-600 font-medium">
        Loading...
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={user?.role === 'SUPER_ADMIN' ? '/super-admin' : '/'} replace />;
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      {/* Public Customer Venue Browser & Guest Booking */}
      <Route path="/venues" element={<PublicVenuesPage />} />
      <Route path="/venues/:slug" element={<PublicVenueDetailPage />} />

      <Route
        path="/forgot-password"
        element={
          <PublicRoute>
            <ForgotPasswordPage />
          </PublicRoute>
        }
      />
      <Route
        path="/reset-password"
        element={
          <PublicRoute>
            <ResetPasswordPage />
          </PublicRoute>
        }
      />
      <Route
        path="/login"
        element={
          <PublicRoute>
            <LoginPage />
          </PublicRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicRoute>
            <RegisterPage />
          </PublicRoute>
        }
      />

      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route
          path="/"
          element={
            <ProtectedRoute allowedRoles={['OWNER', 'MANAGER']}>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/halls"
          element={
            <ProtectedRoute allowedRoles={['OWNER', 'MANAGER']}>
              <HallsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/packages"
          element={
            <ProtectedRoute allowedRoles={['OWNER', 'MANAGER']}>
              <PackagesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bookings"
          element={
            <ProtectedRoute allowedRoles={['OWNER', 'MANAGER']}>
              <BookingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cash-handover"
          element={
            <ProtectedRoute allowedRoles={['OWNER', 'MANAGER']}>
              <CashHandoverPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/reports"
          element={
            <ProtectedRoute allowedRoles={['OWNER']}>
              <ReportsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/audit-logs"
          element={
            <ProtectedRoute allowedRoles={['OWNER', 'SUPER_ADMIN']}>
              <AuditLogsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute allowedRoles={['OWNER']}>
              <OwnerSettingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute allowedRoles={['OWNER', 'MANAGER']}>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/super-admin"
          element={
            <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <SuperAdminPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <SuperAdminPage />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/venues" replace />} />
    </Routes>
  );
}
