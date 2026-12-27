import React, { Suspense, lazy, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";

import ProtectedRoute from "@/components/ProtectedRoute";
import Layout from "@/router/Layout";
import AdminLayout from "@/components/layouts/AdminLayout";
import { ChunkErrorBoundary } from "@/components/ChunkErrorBoundary";
import { PageLoader } from "@/components/ui/AppSpinner";
import { Toaster } from "@/components/ui/toaster";
import { DeployVersionWatcher } from "@/components/DeployVersionWatcher";
import { useAuth } from "@/contexts/AuthContext";
import { prefetchRoleRoutes } from "@/lib/routePrefetch";

// Eager public entry views for instant first paint (zero lazy-chunk waterfall)
import Home from "@/pages/Home";
import Login from "@/pages/Login";
import Register from "@/pages/Register";

// Lazy secondary public & clinical routes
const FindKiosk = lazy(() => import("@/pages/FindKiosk"));
const NotFound = lazy(() => import("@/pages/NotFound"));
const AdminSetup = lazy(() => import("@/pages/AdminSetup"));
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const Subscription = lazy(() => import("@/pages/Subscription"));
const Vitals = lazy(() => import("@/pages/Vitals"));
const Video = lazy(() => import("@/pages/Video"));
const PreConsultationForm = lazy(() => import("@/pages/patient/PreConsultationForm"));
const DownloadApp = lazy(() => import("@/pages/DownloadApp"));
const PricingCatalog = lazy(() => import("@/pages/PricingCatalog"));
const PrivacyPolicy = lazy(() => import("@/pages/PrivacyPolicy"));
const TermsOfService = lazy(() => import("@/pages/TermsOfService"));

// Clinical & shared workflow pages
const Onboarding = lazy(() => import("@/pages/Onboarding"));
const Profile = lazy(() => import("@/pages/Profile"));
const Appointments = lazy(() => import("@/pages/Appointments"));
const Consultation = lazy(() => import("@/pages/Consultation"));
const Reports = lazy(() => import("@/pages/Reports"));
const Prescriptions = lazy(() => import("@/pages/Prescriptions"));
const VendorSelection = lazy(() => import("@/pages/VendorSelection"));
const LabSelection = lazy(() => import("@/pages/LabSelection"));
const Chat = lazy(() => import("@/pages/Chat"));
const AIVisionScan = lazy(() => import("@/pages/AIVisionScan"));

// Role-based consoles
const PatientDashboard = lazy(() => import("@/pages/dashboards/PatientDashboard"));
const DoctorDashboard = lazy(() => import("@/pages/dashboards/DoctorDashboard"));
const PrescriptionComposer = lazy(() => import("@/pages/dashboards/doctor/PrescriptionComposer"));
const DoctorWallet = lazy(() => import("@/pages/dashboards/DoctorWallet"));
const DoctorSchedule = lazy(() => import("@/pages/dashboards/doctor/DoctorSchedule"));
const PharmacyDashboard = lazy(() => import("@/pages/dashboards/PharmacyDashboard"));
const LabDashboard = lazy(() => import("@/pages/dashboards/LabDashboard"));
const KioskPartnerDashboard = lazy(() => import("@/pages/dashboards/KioskPartnerDashboard"));
const RiderDashboard = lazy(() => import("@/pages/dashboards/RiderDashboard"));
const RoleWallet = lazy(() => import("@/pages/dashboards/RoleWallet"));

// Admin workspace views
const AdminOverview = lazy(() => import("@/pages/dashboards/admin/AdminOverview"));
const AdminUsers = lazy(() => import("@/pages/dashboards/admin/AdminUsers"));
const AdminApprovals = lazy(() => import("@/pages/dashboards/admin/AdminApprovals"));
const AdminFinance = lazy(() => import("@/pages/dashboards/admin/AdminFinance"));
const AdminSettings = lazy(() => import("@/pages/dashboards/admin/AdminSettings"));
const AdminSecurity = lazy(() => import("@/pages/dashboards/admin/AdminSecurity"));

const App: React.FC = () => {
  const { user, userRole } = useAuth();

  useEffect(() => {
    if (!user || !userRole) return;
    return prefetchRoleRoutes(userRole);
  }, [user, userRole]);

  return (
    <ChunkErrorBoundary>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/landing" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/find-kiosk" element={<FindKiosk />} />
            <Route path="/admin-setup" element={<AdminSetup />} />
            <Route path="/download" element={<DownloadApp />} />
            <Route path="/install" element={<DownloadApp />} />
            <Route path="/apps" element={<DownloadApp />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<TermsOfService />} />

            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/app/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/app/profile" element={<ProtectedRoute><Navigate to="/profile" replace /></ProtectedRoute>} />
            <Route path="/subscription" element={<ProtectedRoute><Subscription /></ProtectedRoute>} />
            <Route path="/pricing" element={<ProtectedRoute allowedRoles={["Doctor", "Pharmacy Partner", "Laboratory Partner", "Admin"]}><PricingCatalog /></ProtectedRoute>} />
            <Route path="/vitals" element={<ProtectedRoute><Vitals /></ProtectedRoute>} />
            <Route path="/video" element={<ProtectedRoute><Video /></ProtectedRoute>} />
            <Route path="/pre-consultation" element={<ProtectedRoute><PreConsultationForm /></ProtectedRoute>} />
            <Route path="/records" element={<ProtectedRoute><Reports /></ProtectedRoute>} />
            <Route path="/Reports" element={<ProtectedRoute><Reports /></ProtectedRoute>} />
            <Route path="/onboarding/patient" element={<Navigate to="/onboarding" replace />} />

            <Route path="/onboarding" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
            <Route path="/appointments" element={<ProtectedRoute><Appointments /></ProtectedRoute>} />
            <Route path="/consultation" element={<ProtectedRoute><Consultation /></ProtectedRoute>} />
            <Route path="/consult" element={<ProtectedRoute><Consultation /></ProtectedRoute>} />
            <Route path="/consults" element={<ProtectedRoute><Consultation /></ProtectedRoute>} />
            <Route path="/reports" element={<ProtectedRoute><Reports /></ProtectedRoute>} />
            <Route path="/prescriptions" element={<ProtectedRoute><Prescriptions /></ProtectedRoute>} />
            <Route path="/vendor-selection" element={<ProtectedRoute><VendorSelection /></ProtectedRoute>} />
            <Route path="/lab-selection" element={<ProtectedRoute><LabSelection /></ProtectedRoute>} />
            <Route path="/chat" element={<ProtectedRoute><Chat /></ProtectedRoute>} />
            <Route path="/vision" element={<ProtectedRoute><AIVisionScan /></ProtectedRoute>} />

            <Route path="/dashboards/patient" element={<ProtectedRoute allowedRoles={["Patient", "Admin"]}><PatientDashboard /></ProtectedRoute>} />
            <Route path="/dashboards/doctor" element={<ProtectedRoute allowedRoles={["Doctor", "Admin"]}><DoctorDashboard /></ProtectedRoute>} />
            <Route path="/dashboards/doctor/prescribe" element={<ProtectedRoute allowedRoles={["Doctor", "Admin"]}><PrescriptionComposer /></ProtectedRoute>} />
            <Route path="/dashboards/doctor/wallet" element={<ProtectedRoute allowedRoles={["Doctor", "Admin"]}><DoctorWallet /></ProtectedRoute>} />
            <Route path="/dashboards/doctor/schedule" element={<ProtectedRoute allowedRoles={["Doctor", "Admin"]}><DoctorSchedule /></ProtectedRoute>} />
            <Route path="/dashboards/pharmacy" element={<ProtectedRoute allowedRoles={["Pharmacy Partner", "Admin"]}><PharmacyDashboard /></ProtectedRoute>} />
            <Route path="/dashboards/pharmacy/wallet" element={<ProtectedRoute allowedRoles={["Pharmacy Partner", "Admin"]}><RoleWallet roleKey="pharmacy" /></ProtectedRoute>} />
            <Route path="/dashboards/lab" element={<ProtectedRoute allowedRoles={["Laboratory Partner", "Admin"]}><LabDashboard /></ProtectedRoute>} />
            <Route path="/dashboards/lab/wallet" element={<ProtectedRoute allowedRoles={["Laboratory Partner", "Admin"]}><RoleWallet roleKey="lab" /></ProtectedRoute>} />
            <Route path="/dashboards/kiosk" element={<ProtectedRoute allowedRoles={["Health Kiosk Partner", "Admin"]}><KioskPartnerDashboard /></ProtectedRoute>} />
            <Route path="/dashboards/kiosk/wallet" element={<ProtectedRoute allowedRoles={["Health Kiosk Partner", "Admin"]}><RoleWallet roleKey="kiosk" /></ProtectedRoute>} />
            <Route path="/dashboards/rider" element={<ProtectedRoute allowedRoles={["Delivery Rider", "Admin"]}><RiderDashboard /></ProtectedRoute>} />
            <Route path="/dashboards/rider/wallet" element={<ProtectedRoute allowedRoles={["Delivery Rider", "Admin"]}><RoleWallet roleKey="rider" /></ProtectedRoute>} />

            <Route path="*" element={<NotFound />} />
          </Route>

          <Route path="/dashboards/admin" element={<ProtectedRoute allowedRoles={["Admin"]}><AdminLayout /></ProtectedRoute>}>
            <Route index element={<Navigate to="overview" replace />} />
            <Route path="overview" element={<AdminOverview />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="approvals" element={<AdminApprovals />} />
            <Route path="finance" element={<AdminFinance />} />
            <Route path="settings" element={<AdminSettings />} />
            <Route path="security" element={<AdminSecurity />} />
          </Route>
        </Routes>
      </Suspense>
      <Toaster />
      <DeployVersionWatcher />
    </ChunkErrorBoundary>
  );
};

export default App;
