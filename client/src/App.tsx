import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/context/AuthContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DashboardLayout } from "@/components/layout/DashboardLayout";

// Public pages
import Landing from "@/pages/Landing";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import NotFound from "@/pages/NotFound";

// Profile / Settings
import Profile from "@/pages/Profile";
import Settings from "@/pages/Settings";

// Role dashboards
import SuperAdminDashboard from "@/pages/dashboards/SuperAdminDashboard";
import HospitalAdminDashboard from "@/pages/dashboards/HospitalAdminDashboard";
import DoctorDashboard from "@/pages/dashboards/DoctorDashboard";
import NurseDashboard from "@/pages/dashboards/NurseDashboard";
import PatientDashboard from "@/pages/dashboards/PatientDashboard";
import LabDashboard from "@/pages/dashboards/LabDashboard";
import PharmacyDashboard from "@/pages/dashboards/PharmacyDashboard";
import CaregiverDashboard from "@/pages/dashboards/CaregiverDashboard";

// AI pages
import PatientAiHub from "@/pages/ai/PatientAiHub";
import PatientAiReview from "@/pages/ai/PatientAiReview";
import DoctorAiApproval from "@/pages/ai/DoctorAiApproval";
import AiSummaryList from "@/pages/ai/AiSummaryList";
// Patient pages
import BookAppointment from "@/pages/patient/BookAppointment";
import PatientConsents from "@/pages/patient/PatientConsents";
import PatientBills from "@/pages/patient/PatientBills";
import PatientHistory from "@/pages/patient/PatientHistory";
import PatientRecords from "@/pages/patient/PatientRecords";

// Lab pages
import LabOrders from "@/pages/lab/LabOrders";
import LabResults from "@/pages/lab/LabResults";
import LabHistory from "@/pages/lab/LabHistory";
import Placeholder from "@/pages/Placeholder";
import { RequireRole, RoleRedirect } from "@/routes/RequireRole";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <TooltipProvider>
          <Routes>
            {/* Public */}
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* App shell — authenticated */}
            <Route path="/app" element={
              <RequireRole roles={[
                "super_admin", "hospital_admin", "doctor", "nurse",
                "patient", "lab_staff", "pharmacist", "caregiver"
              ]}>
                <DashboardLayout />
              </RequireRole>
            }>
              {/* Default redirect based on role */}
              <Route index element={<RoleRedirect />} />

              {/* Profile & Settings (all roles) */}
              <Route path="profile" element={<Profile />} />
              <Route path="settings" element={<Settings />} />

              {/* Super Admin */}
              <Route path="super-admin" element={
                <RequireRole roles={["super_admin"]}>
                  <SuperAdminDashboard />
                </RequireRole>
              } />
              <Route path="super-admin/:section" element={
                <RequireRole roles={["super_admin"]}>
                  <Placeholder />
                </RequireRole>
              } />

              {/* Hospital Admin */}
              <Route path="hospital-admin" element={
                <RequireRole roles={["hospital_admin"]}>
                  <HospitalAdminDashboard />
                </RequireRole>
              } />
              <Route path="hospital-admin/:section" element={
                <RequireRole roles={["hospital_admin"]}>
                  <Placeholder />
                </RequireRole>
              } />

              {/* Doctor */}
              <Route path="doctor" element={
                <RequireRole roles={["doctor"]}>
                  <DoctorDashboard />
                </RequireRole>
              } />
              <Route path="doctor/ai-summaries" element={
                <RequireRole roles={["doctor"]}>
                  <DoctorAiApproval />
                </RequireRole>
              } />
              <Route path="doctor/:section" element={
                <RequireRole roles={["doctor"]}>
                  <Placeholder />
                </RequireRole>
              } />

              {/* Nurse */}
              <Route path="nurse" element={
                <RequireRole roles={["nurse"]}>
                  <NurseDashboard />
                </RequireRole>
              } />
              <Route path="nurse/:section" element={
                <RequireRole roles={["nurse"]}>
                  <Placeholder />
                </RequireRole>
              } />

              {/* Patient */}
              <Route path="patient" element={
                <RequireRole roles={["patient"]}>
                  <PatientDashboard />
                </RequireRole>
              } />
              <Route path="patient/ai-upload" element={
                <RequireRole roles={["patient"]}>
                  <PatientAiHub />
                </RequireRole>
              } />
              <Route path="patient/ai-summary" element={
                <RequireRole roles={["patient"]}>
                  <AiSummaryList />
                </RequireRole>
              } />
              <Route path="patient/ai-review/:id" element={
                <RequireRole roles={["patient"]}>
                  <PatientAiReview />
                </RequireRole>
              } />
              <Route path="patient/book" element={
                <RequireRole roles={["patient"]}>
                  <BookAppointment />
                </RequireRole>
              } />
              <Route path="patient/records" element={
                <RequireRole roles={["patient"]}>
                  <PatientRecords />
                </RequireRole>
              } />
              <Route path="patient/consents" element={
                <RequireRole roles={["patient"]}>
                  <PatientConsents />
                </RequireRole>
              } />
              <Route path="patient/bills" element={
                <RequireRole roles={["patient"]}>
                  <PatientBills />
                </RequireRole>
              } />
              <Route path="patient/history" element={
                <RequireRole roles={["patient"]}>
                  <PatientHistory />
                </RequireRole>
              } />
              <Route path="patient/:section" element={
                <RequireRole roles={["patient"]}>
                  <Placeholder />
                </RequireRole>
              } />

              {/* Lab */}
              <Route path="lab" element={
                <RequireRole roles={["lab_staff"]}>
                  <LabDashboard />
                </RequireRole>
              } />
              <Route path="lab/orders" element={
                <RequireRole roles={["lab_staff"]}>
                  <LabOrders />
                </RequireRole>
              } />
              <Route path="lab/results" element={
                <RequireRole roles={["lab_staff"]}>
                  <LabResults />
                </RequireRole>
              } />
              <Route path="lab/history" element={
                <RequireRole roles={["lab_staff"]}>
                  <LabHistory />
                </RequireRole>
              } />
              <Route path="lab/:section" element={
                <RequireRole roles={["lab_staff"]}>
                  <Placeholder />
                </RequireRole>
              } />

              {/* Pharmacy */}
              <Route path="pharmacy" element={
                <RequireRole roles={["pharmacist"]}>
                  <PharmacyDashboard />
                </RequireRole>
              } />
              <Route path="pharmacy/:section" element={
                <RequireRole roles={["pharmacist"]}>
                  <Placeholder />
                </RequireRole>
              } />

              {/* Caregiver */}
              <Route path="caregiver" element={
                <RequireRole roles={["caregiver"]}>
                  <CaregiverDashboard />
                </RequireRole>
              } />
              <Route path="caregiver/:section" element={
                <RequireRole roles={["caregiver"]}>
                  <Placeholder />
                </RequireRole>
              } />
            </Route>

            {/* 404 */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          <Toaster />
        </TooltipProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
