import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/layout/AppShell';
import { PublicLayout } from '@/layout/PublicLayout';
import { LoginPage } from '@/features/auth/LoginPage';
import { RequestAccessPage } from '@/features/auth/RequestAccessPage';
import { AccessPendingPage } from '@/features/auth/AccessPendingPage';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import { GuestOnlyRoute } from '@/features/auth/GuestOnlyRoute';
import { PostAuthRouter } from '@/features/auth/PostAuthRouter';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { HomePage } from '@/features/home/HomePage';
import { PrivacyPolicyPage } from '@/features/legal/PrivacyPolicyPage';

const CareersPage = lazy(() =>
  import('@/features/public/CareersPage').then((m) => ({ default: m.CareersPage })),
);
const ContactPage = lazy(() =>
  import('@/features/public/ContactPage').then((m) => ({ default: m.ContactPage })),
);
import { PlatformAdminRoute } from '@/features/platform/PlatformAdminRoute';
import { PlatformShell } from '@/layout/PlatformShell';
import { PageLoading } from '@/components/ui/PageState';

const DashboardPage = lazy(() =>
  import('@/features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const CalendarPage = lazy(() =>
  import('@/features/calendar/CalendarPage').then((m) => ({ default: m.CalendarPage })),
);
const PosPage = lazy(() => import('@/features/pos/PosPage').then((m) => ({ default: m.PosPage })));
const CustomersPage = lazy(() =>
  import('@/features/customers/CustomersPage').then((m) => ({ default: m.CustomersPage })),
);
const StaffPage = lazy(() => import('@/features/staff/StaffPage').then((m) => ({ default: m.StaffPage })));
const InventoryPage = lazy(() =>
  import('@/features/inventory/InventoryPage').then((m) => ({ default: m.InventoryPage })),
);
const MarketingPage = lazy(() =>
  import('@/features/marketing/MarketingPage').then((m) => ({ default: m.MarketingPage })),
);
const WhatsAppInboxPage = lazy(() =>
  import('@/features/whatsapp-inbox/WhatsAppInboxPage').then((m) => ({ default: m.WhatsAppInboxPage })),
);
const AiStudioPage = lazy(() =>
  import('@/features/ai-studio/AiStudioPage').then((m) => ({ default: m.AiStudioPage })),
);
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const PlatformAccessRequestsPage = lazy(() =>
  import('@/features/platform/PlatformAccessRequestsPage').then((m) => ({
    default: m.PlatformAccessRequestsPage,
  })),
);
const PlatformOrganizationsPage = lazy(() =>
  import('@/features/platform/PlatformOrganizationsPage').then((m) => ({
    default: m.PlatformOrganizationsPage,
  })),
);
const PlatformRequestsPage = lazy(() =>
  import('@/features/platform/PlatformRequestsPage').then((m) => ({ default: m.PlatformRequestsPage })),
);
const PlatformPasswordResetsPage = lazy(() =>
  import('@/features/platform/PlatformPasswordResetsPage').then((m) => ({
    default: m.PlatformPasswordResetsPage,
  })),
);
const PlatformGuestCategoriesPage = lazy(() =>
  import('@/features/platform/PlatformGuestCategoriesPage').then((m) => ({
    default: m.PlatformGuestCategoriesPage,
  })),
);
const PlatformServiceSuggestionsPage = lazy(() =>
  import('@/features/platform/PlatformServiceSuggestionsPage').then((m) => ({
    default: m.PlatformServiceSuggestionsPage,
  })),
);
const PlatformGuestBrandingPage = lazy(() =>
  import('@/features/platform/PlatformGuestBrandingPage').then((m) => ({
    default: m.PlatformGuestBrandingPage,
  })),
);
const PublicBookingPage = lazy(() =>
  import('@/features/public-booking/PublicBookingPage').then((m) => ({ default: m.PublicBookingPage })),
);
const PublicFeedbackPage = lazy(() =>
  import('@/features/public-feedback/PublicFeedbackPage').then((m) => ({ default: m.PublicFeedbackPage })),
);
const CustomerSalonAppPage = lazy(() =>
  import('@/features/customer-salon-app/CustomerSalonAppPage').then((m) => ({
    default: m.CustomerSalonAppPage,
  })),
);
const StaffMobileAppPage = lazy(() =>
  import('@/features/staff-mobile-app/StaffMobileAppPage').then((m) => ({
    default: m.StaffMobileAppPage,
  })),
);
const SmartLinkPage = lazy(() =>
  import('@/features/smart-link/SmartLinkPage').then((m) => ({ default: m.SmartLinkPage })),
);
const SmartLinkBannersPage = lazy(() =>
  import('@/features/smart-link/SmartLinkBannersPage').then((m) => ({ default: m.SmartLinkBannersPage })),
);
const SmartLinkTimingsPage = lazy(() =>
  import('@/features/smart-link/SmartLinkTimingsPage').then((m) => ({ default: m.SmartLinkTimingsPage })),
);
const GuestServicesPage = lazy(() =>
  import('@/features/smart-link/GuestServicesPage').then((m) => ({ default: m.GuestServicesPage })),
);
const GuestPackagesPage = lazy(() =>
  import('@/features/smart-link/GuestPackagesPage').then((m) => ({ default: m.GuestPackagesPage })),
);
const GuestCategoriesPage = lazy(() =>
  import('@/features/smart-link/GuestCategoriesPage').then((m) => ({ default: m.GuestCategoriesPage })),
);
const SmartLinkGuestRoutesLayout = lazy(() =>
  import('@/features/smart-link/SmartLinkGuestRoutesLayout').then((m) => ({
    default: m.SmartLinkGuestRoutesLayout,
  })),
);

function ModuleFallback() {
  return <PageLoading />;
}

export default function App() {
  return (
    <Suspense fallback={<ModuleFallback />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/careers" element={<CareersPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/request-access" element={<RequestAccessPage />} />
        <Route path="/signup" element={<Navigate to="/request-access" replace />} />

        <Route element={<GuestOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<LoginPage initialMode="forgot" />} />
        </Route>

        <Route element={<PlatformAdminRoute />}>
          <Route path="/platform" element={<PlatformShell />}>
            <Route index element={<Navigate to="/platform/organizations" replace />} />
            <Route path="access-requests" element={<PlatformAccessRequestsPage />} />
            <Route path="password-resets" element={<PlatformPasswordResetsPage />} />
            <Route path="organizations" element={<PlatformOrganizationsPage />} />
            <Route path="platform-requests" element={<PlatformRequestsPage />} />
            <Route path="guest-categories" element={<PlatformGuestCategoriesPage />} />
            <Route path="service-suggestions" element={<PlatformServiceSuggestionsPage />} />
            <Route path="guest-branding" element={<PlatformGuestBrandingPage />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route path="/access-pending" element={<AccessPendingPage />} />
          <Route path="/app" element={<PostAuthRouter />} />
          <Route element={<AppShell />}>
            <Route
              path="/dashboard"
              element={
                <RequirePermission>
                  <DashboardPage />
                </RequirePermission>
              }
            />
            <Route
              path="/calendar"
              element={
                <RequirePermission>
                  <CalendarPage />
                </RequirePermission>
              }
            />
            <Route
              path="/pos"
              element={
                <RequirePermission>
                  <PosPage />
                </RequirePermission>
              }
            />
            <Route
              path="/customers"
              element={
                <RequirePermission>
                  <CustomersPage />
                </RequirePermission>
              }
            />
            <Route
              path="/staff"
              element={
                <RequirePermission>
                  <StaffPage />
                </RequirePermission>
              }
            />
            <Route
              path="/inventory"
              element={
                <RequirePermission>
                  <InventoryPage />
                </RequirePermission>
              }
            />
            <Route
              path="/smart-link"
              element={
                <RequirePermission>
                  <SmartLinkGuestRoutesLayout />
                </RequirePermission>
              }
            >
              <Route index element={<SmartLinkPage />} />
              <Route path="categories" element={<GuestCategoriesPage />} />
              <Route path="banners" element={<SmartLinkBannersPage />} />
              <Route path="timings" element={<SmartLinkTimingsPage />} />
              <Route path="services" element={<GuestServicesPage />} />
              <Route path="packages" element={<GuestPackagesPage />} />
            </Route>
            <Route
              path="/inbox"
              element={
                <RequirePermission>
                  <WhatsAppInboxPage />
                </RequirePermission>
              }
            />
            <Route
              path="/marketing"
              element={
                <RequirePermission>
                  <MarketingPage />
                </RequirePermission>
              }
            />
            <Route
              path="/ai"
              element={
                <RequirePermission>
                  <AiStudioPage />
                </RequirePermission>
              }
            />
            <Route
              path="/settings"
              element={
                <RequirePermission>
                  <SettingsPage />
                </RequirePermission>
              }
            />
          </Route>
        </Route>

        <Route path="/s/:orgSlug" element={<CustomerSalonAppPage />} />
        <Route path="/team/:orgSlug" element={<StaffMobileAppPage />} />

        <Route element={<PublicLayout />}>
          <Route path="/book" element={<PublicBookingPage />} />
          <Route path="/feedback" element={<PublicFeedbackPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}