import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import IntersectObserver from '@/components/common/IntersectObserver';
import { ScrollToTop } from '@/components/common/ScrollToTop';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider } from '@/contexts/AuthContext';
import { RouteGuard } from '@/components/common/RouteGuard';
import { RoleGuard } from '@/components/common/RoleGuard';
import { PublicLayout } from '@/components/layouts/PublicLayout';
import { ProShell } from '@/components/layouts/ProShell';
import { AdminShell } from '@/components/layouts/AdminShell';

import HomePage from '@/pages/public/HomePage';
import SearchPage from '@/pages/public/SearchPage';
import NearbyPage from '@/pages/public/NearbyPage';
import FavoritesPage from '@/pages/public/FavoritesPage';
import ListingDetailPage from '@/pages/public/ListingDetailPage';
import LegalPage from '@/pages/public/LegalPage';
import ReelsPage from '@/pages/public/ReelsPage';
import LoginPage from '@/pages/auth/LoginPage';
import RegisterPage from '@/pages/auth/RegisterPage';
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage';
import ProOverviewPage from '@/pages/pro/ProOverviewPage';
import ProProfilePage from '@/pages/pro/ProProfilePage';
import ProListingsPage from '@/pages/pro/ProListingsPage';
import ProListingFormPage from '@/pages/pro/ProListingFormPage';
import ProGalleryPage from '@/pages/pro/ProGalleryPage';
import ProMessagesPage from '@/pages/pro/ProMessagesPage';
import ProReviewsPage from '@/pages/pro/ProReviewsPage';
import ProStatsPage from '@/pages/pro/ProStatsPage';
import ProSubscriptionPage from '@/pages/pro/ProSubscriptionPage';
import ProPaymentsPage from '@/pages/pro/ProPaymentsPage';
import ProNotificationsPage from '@/pages/pro/ProNotificationsPage';
import ProSettingsPage from '@/pages/pro/ProSettingsPage';
import ProSecurityPage from '@/pages/pro/ProSecurityPage';
import AdminDashboardPage from '@/pages/admin/AdminDashboardPage';
import AdminUsersPage from '@/pages/admin/AdminUsersPage';
import AdminListingsPage from '@/pages/admin/AdminListingsPage';
import AdminSubscriptionsPage from '@/pages/admin/AdminSubscriptionsPage';
import AdminSettingsPage from '@/pages/admin/AdminSettingsPage';
import NotFound from '@/pages/NotFound';

const App: React.FC = () => {
  return (
    <Router basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <RouteGuard>
          <IntersectObserver />
          <ScrollToTop />
          <div className="flex min-h-screen flex-col">
            <main className="flex-grow">
              <Routes>
                {/* Portail public */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/hotels" element={<SearchPage category="hotel" />} />
                  <Route path="/apartments" element={<SearchPage category="apartment" />} />
                  <Route path="/restaurants" element={<SearchPage category="restaurant" />} />
                  <Route path="/cars" element={<SearchPage category="car_rental" />} />
                  <Route path="/nearby" element={<NearbyPage />} />
                  <Route path="/favorites" element={<FavoritesPage />} />
                  <Route path="/listing/:id" element={<ListingDetailPage />} />
                  <Route path="/legal" element={<LegalPage />} />
                </Route>

                {/* Flux de vidéos verticales (plein écran, hors layout public) */}
                <Route path="/videos" element={<ReelsPage />} />

                {/* Authentification */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />

                {/* Espace professionnel */}
                <Route
                  path="/pro"
                  element={
                    <RoleGuard require="pro">
                      <ProShell />
                    </RoleGuard>
                  }
                >
                  <Route index element={<ProOverviewPage />} />
                  <Route path="profile" element={<ProProfilePage />} />
                  <Route path="listings" element={<ProListingsPage />} />
                  <Route path="listings/new" element={<ProListingFormPage />} />
                  <Route path="listings/:id/edit" element={<ProListingFormPage />} />
                  <Route path="gallery" element={<ProGalleryPage />} />
                  <Route path="messages" element={<ProMessagesPage />} />
                  <Route path="reviews" element={<ProReviewsPage />} />
                  <Route path="stats" element={<ProStatsPage />} />
                  <Route path="subscription" element={<ProSubscriptionPage />} />
                  <Route path="payments" element={<ProPaymentsPage />} />
                  <Route path="notifications" element={<ProNotificationsPage />} />
                  <Route path="settings" element={<ProSettingsPage />} />
                  <Route path="security" element={<ProSecurityPage />} />
                </Route>

                {/* Espace super administrateur */}
                <Route
                  path="/admin"
                  element={
                    <RoleGuard require="admin">
                      <AdminShell />
                    </RoleGuard>
                  }
                >
                  <Route index element={<AdminDashboardPage />} />
                  <Route path="users" element={<AdminUsersPage />} />
                  <Route path="listings" element={<AdminListingsPage />} />
                  <Route path="subscriptions" element={<AdminSubscriptionsPage />} />
                  <Route path="settings" element={<AdminSettingsPage />} />
                </Route>

                <Route path="/404" element={<NotFound />} />
                <Route path="*" element={<Navigate to="/404" replace />} />
              </Routes>
            </main>
          </div>
          <Toaster />
        </RouteGuard>
      </AuthProvider>
    </Router>
  );
};

export default App;
