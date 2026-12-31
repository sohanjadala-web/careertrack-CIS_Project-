import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { StudentDashboard } from './pages/student/StudentDashboard';
import { ApplicationFormPage } from './pages/student/ApplicationFormPage';
import { ApplicationTrackingPage } from './pages/student/ApplicationTrackingPage';
import { FacultyDashboard } from './pages/faculty/FacultyDashboard';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { InternshipsPage } from './pages/shared/InternshipsPage';
import { InternshipDetailsPage } from './pages/shared/InternshipDetailsPage';
import { DocumentsPage } from './pages/shared/DocumentsPage';
import { ProgressPage } from './pages/shared/ProgressPage';
import { NotificationsPage } from './pages/shared/NotificationsPage';
import { ReportsPage } from './pages/shared/ReportsPage';
import { ProfileSettingsPage } from './pages/shared/ProfileSettingsPage';
import type { UserRole } from './types';

const ProtectedRoute: React.FC<{ roles?: UserRole[]; children: React.ReactElement }> = ({
  roles,
  children,
}) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f9fc]">
        <div className="w-8 h-8 rounded-full border-3 border-navy-900 border-t-transparent animate-spin" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/unauthorized" replace />;
  return children;
};

export const App: React.FC = () => (
  <BrowserRouter>
    <ToastProvider>
      <AuthProvider>
        <Routes>
          {/* Public routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/internships" element={<InternshipsPage />} />
          <Route path="/internships/:id" element={<InternshipDetailsPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />

          {/* Student routes */}
          <Route
            path="/student"
            element={<ProtectedRoute roles={['student']}><StudentDashboard /></ProtectedRoute>}
          />
          <Route
            path="/internships/:id/apply"
            element={<ProtectedRoute roles={['student']}><ApplicationFormPage /></ProtectedRoute>}
          />

          {/* Faculty routes */}
          <Route
            path="/faculty"
            element={<ProtectedRoute roles={['faculty', 'admin']}><FacultyDashboard /></ProtectedRoute>}
          />

          {/* Admin routes */}
          <Route
            path="/admin"
            element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>}
          />

          {/* Shared authenticated workflow routes */}
          <Route
            path="/applications"
            element={<ProtectedRoute><ApplicationTrackingPage /></ProtectedRoute>}
          />
          <Route
            path="/applications/:id"
            element={<ProtectedRoute><ApplicationTrackingPage /></ProtectedRoute>}
          />
          <Route
            path="/documents"
            element={<ProtectedRoute><DocumentsPage /></ProtectedRoute>}
          />
          <Route
            path="/progress"
            element={<ProtectedRoute><ProgressPage /></ProtectedRoute>}
          />
          <Route
            path="/notifications"
            element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>}
          />
          <Route
            path="/reports"
            element={<ProtectedRoute roles={['faculty', 'admin']}><ReportsPage /></ProtectedRoute>}
          />
          <Route
            path="/settings"
            element={<ProtectedRoute><ProfileSettingsPage /></ProtectedRoute>}
          />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
    </ToastProvider>
  </BrowserRouter>
);

export default App;
