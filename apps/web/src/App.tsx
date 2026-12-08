import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { Layout, ScrollToTop } from "./components/Layout";
import { LoadingPanel } from "./components/ui";
import { useAuth } from "./context/AuthContext";
import { HomePage } from "./pages/HomePage";
import { LandingPage } from "./pages/LandingPage";
import { ExplorePage } from "./pages/ExplorePage";
import { FestivalsPage } from "./pages/FestivalsPage";
import { CalendarPage } from "./pages/CalendarPage";
import { EventDetailPage } from "./pages/EventDetailPage";
import { LoginPage } from "./pages/LoginPage";
import { SignupPage } from "./pages/SignupPage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { SavedPage } from "./pages/SavedPage";
import { BookingsPage } from "./pages/BookingsPage";
import { BookingDetailPage } from "./pages/BookingDetailPage";
import { ProfilePage } from "./pages/ProfilePage";
import { AboutPage } from "./pages/AboutPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { AdminLayout } from "./pages/admin/AdminLayout";
import { AdminOverviewPage } from "./pages/admin/AdminOverviewPage";
import { AdminEventsPage } from "./pages/admin/AdminEventsPage";
import { AdminSourcesPage } from "./pages/admin/AdminSourcesPage";
import { AdminBookingsPage } from "./pages/admin/AdminBookingsPage";
import { AdminAuditPage } from "./pages/admin/AdminAuditPage";
import { AdminUsersPage } from "./pages/admin/AdminUsersPage";
import { AdminImportPage } from "./pages/admin/AdminImportPage";

function RequireUser({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <LoadingPanel label="Checking your session" rows={2} />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <LoadingPanel label="Checking your admin role" rows={2} />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (user.role !== "admin") {
    return <Navigate to="/profile" replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="welcome" element={<LandingPage />} />
          <Route path="explore" element={<ExplorePage />} />
          <Route path="festivals" element={<FestivalsPage />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="events/:slug" element={<EventDetailPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="signup" element={<SignupPage />} />
          <Route
            path="onboarding"
            element={
              <RequireUser>
                <OnboardingPage />
              </RequireUser>
            }
          />
          <Route
            path="saved"
            element={
              <RequireUser>
                <SavedPage />
              </RequireUser>
            }
          />
          <Route
            path="bookings"
            element={
              <RequireUser>
                <BookingsPage />
              </RequireUser>
            }
          />
          <Route
            path="bookings/:id"
            element={
              <RequireUser>
                <BookingDetailPage />
              </RequireUser>
            }
          />
          <Route
            path="profile"
            element={
              <RequireUser>
                <ProfilePage />
              </RequireUser>
            }
          />
          <Route path="about" element={<AboutPage />} />
          <Route
            path="admin"
            element={
              <RequireAdmin>
                <AdminLayout />
              </RequireAdmin>
            }
          >
            <Route index element={<AdminOverviewPage />} />
            <Route path="events" element={<AdminEventsPage />} />
            <Route path="sources" element={<AdminSourcesPage />} />
            <Route path="bookings" element={<AdminBookingsPage />} />
            <Route path="audit" element={<AdminAuditPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="import" element={<AdminImportPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </>
  );
}
