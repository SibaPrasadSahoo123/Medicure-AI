import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DashboardLayout } from "@/components/layout/DashboardLayout";

// Public pages
import Landing from "@/pages/Landing";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import ForgotPassword from "@/pages/ForgotPassword";
import VerifyEmail from "@/pages/VerifyEmail";
import Unauthorized from "@/pages/Unauthorized";
import PendingApproval from "@/pages/PendingApproval";
import NoAccount from "@/pages/NoAccount";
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
import PatientMedicalHistory from "@/pages/patient/PatientMedicalHistory";
import PatientHealthAnalytics from "@/pages/patient/PatientHealthAnalytics";

// Caregiver pages
import CaregiverPatientView from "@/pages/caregiver/CaregiverPatientView";
import MedicationSchedule from "@/pages/caregiver/MedicationSchedule";
import CarePhotoUpload from "@/pages/caregiver/CarePhotoUpload";
import CaregiverReminders from "@/pages/caregiver/CaregiverReminders";
import CaregiverPermissions from "@/pages/caregiver/CaregiverPermissions";

// Super Admin sub-pages
import Hospitals from "@/pages/superadmin/Hospitals";
import Users from "@/pages/superadmin/Users";
import AuditLogs from "@/pages/superadmin/AuditLogs";
import CommissionSettingsPage from "@/pages/superadmin/CommissionSettings";
import AdminPayments from "@/pages/payments/AdminPayments";

// Hospital Admin sub-pages
import Staff from "@/pages/hospitaladmin/Staff";
import Departments from "@/pages/hospitaladmin/Departments";
import Schedules from "@/pages/hospitaladmin/Schedules";
import HAAppointments from "@/pages/hospitaladmin/Appointments";

// Doctor sub-pages
import Queue from "@/pages/doctor/Queue";
import DoctorPrescriptions from "@/pages/doctor/Prescriptions";
import DoctorLabOrders from "@/pages/doctor/LabOrders";
import DoctorHistory from "@/pages/doctor/DoctorHistory";

// Nurse sub-pages
import MyPatients from "@/pages/nurse/MyPatients";
import Vitals from "@/pages/nurse/Vitals";
import MedicationRounds from "@/pages/nurse/MedicationRounds";

// Lab sub-pages
import LabOrdersPage from "@/pages/lab/LabOrders";
import LabResultsPage from "@/pages/lab/LabResults";
import LabHistoryPage from "@/pages/lab/LabHistory";

// Pharmacy sub-pages
import PharmacyPrescriptions from "@/pages/pharmacy/PharmacyPrescriptions";
import PharmacyDispensing from "@/pages/pharmacy/PharmacyDispensing";
import PharmacyInventory from "@/pages/pharmacy/PharmacyInventory";
import PharmacyHistory from "@/pages/pharmacy/PharmacyHistory";
import PharmacyBills from "@/pages/pharmacy/PharmacyBills";

import Placeholder from "@/pages/Placeholder";
import { RequireRole, RoleRedirect } from "@/routes/RequireRole";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <LanguageProvider>
            <TooltipProvider>
          <Routes>
            {/* Public */}
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/unauthorized" element={<Unauthorized />} />
            <Route path="/pending-approval" element={<PendingApproval />} />
            <Route path="/no-account" element={<NoAccount />} />

            {/* App shell — authenticated */}
            <Route path="/app" element={
              <RequireRole roles={[
                "super_admin", "hospital_admin", "doctor", "nurse",
                "patient", "laboratory_staff", "pharmacist", "caregiver"
              ]}>
                <DashboardLayout />
              </RequireRole>
            }>
              {/* Default redirect based on role */}
              <Route index element={<RoleRedirect />} />

              {/* Profile & Settings (all roles) */}
              <Route path="profile" element={<Profile />} />
              <Route path="settings" element={<Settings />} />

              {/* Canonical per-role dashboard routes (…/dashboard) */}
              <Route path="super-admin/dashboard" element={
                <RequireRole roles={["super_admin"]}><SuperAdminDashboard /></RequireRole>
              } />
              <Route path="hospital-admin/dashboard" element={
                <RequireRole roles={["hospital_admin"]}><HospitalAdminDashboard /></RequireRole>
              } />
              <Route path="doctor/dashboard" element={
                <RequireRole roles={["doctor"]}><DoctorDashboard /></RequireRole>
              } />
              <Route path="nurse/dashboard" element={
                <RequireRole roles={["nurse"]}><NurseDashboard /></RequireRole>
              } />
              <Route path="patient/dashboard" element={
                <RequireRole roles={["patient"]}><PatientDashboard /></RequireRole>
              } />
              <Route path="laboratory/dashboard" element={
                <RequireRole roles={["laboratory_staff"]}><LabDashboard /></RequireRole>
              } />
              <Route path="pharmacy/dashboard" element={
                <RequireRole roles={["pharmacist"]}><PharmacyDashboard /></RequireRole>
              } />
              <Route path="caregiver/dashboard" element={
                <RequireRole roles={["caregiver"]}><CaregiverDashboard /></RequireRole>
              } />

              {/* Legacy /lab routes → canonical /laboratory */}
              <Route path="lab" element={<Navigate to="/app/laboratory/dashboard" replace />} />
              <Route path="lab/:section" element={<Navigate to="/app/laboratory/dashboard" replace />} />

              {/* Super Admin */}
              <Route path="super-admin" element={
                <RequireRole roles={["super_admin"]}><SuperAdminDashboard /></RequireRole>
              } />
              <Route path="super-admin/hospitals" element={
                <RequireRole roles={["super_admin"]}><Hospitals /></RequireRole>
              } />
              <Route path="super-admin/approvals" element={
                <RequireRole roles={["super_admin"]}><Hospitals /></RequireRole>
              } />
              <Route path="super-admin/users" element={
                <RequireRole roles={["super_admin"]}><Users /></RequireRole>
              } />
              <Route path="super-admin/audit-logs" element={
                <RequireRole roles={["super_admin"]}><AuditLogs /></RequireRole>
              } />
              <Route path="super-admin/commissions" element={
                <RequireRole roles={["super_admin"]}><CommissionSettingsPage /></RequireRole>
              } />
              <Route path="super-admin/payments" element={
                <RequireRole roles={["super_admin"]}><AdminPayments /></RequireRole>
              } />
              <Route path="super-admin/:section" element={
                <RequireRole roles={["super_admin"]}><Placeholder /></RequireRole>
              } />

              {/* Hospital Admin */}
              <Route path="hospital-admin" element={
                <RequireRole roles={["hospital_admin"]}><HospitalAdminDashboard /></RequireRole>
              } />
              <Route path="hospital-admin/staff" element={
                <RequireRole roles={["hospital_admin"]}><Staff /></RequireRole>
              } />
              <Route path="hospital-admin/departments" element={
                <RequireRole roles={["hospital_admin"]}><Departments /></RequireRole>
              } />
              <Route path="hospital-admin/analytics" element={
                <RequireRole roles={["hospital_admin"]}><HospitalAdminDashboard /></RequireRole>
              } />
              <Route path="hospital-admin/schedules" element={
                <RequireRole roles={["hospital_admin"]}><Schedules /></RequireRole>
              } />
              <Route path="hospital-admin/appointments" element={
                <RequireRole roles={["hospital_admin"]}><HAAppointments /></RequireRole>
              } />
              <Route path="hospital-admin/payments" element={
                <RequireRole roles={["hospital_admin"]}><AdminPayments /></RequireRole>
              } />
              <Route path="hospital-admin/:section" element={
                <RequireRole roles={["hospital_admin"]}><Placeholder /></RequireRole>
              } />

              {/* Doctor */}
              <Route path="doctor" element={
                <RequireRole roles={["doctor"]}><DoctorDashboard /></RequireRole>
              } />
              <Route path="doctor/queue" element={
                <RequireRole roles={["doctor"]}><Queue /></RequireRole>
              } />
              <Route path="doctor/consultations" element={
                <RequireRole roles={["doctor"]}><Queue /></RequireRole>
              } />
              <Route path="doctor/ai-summaries" element={
                <RequireRole roles={["doctor"]}><DoctorAiApproval /></RequireRole>
              } />
              <Route path="doctor/prescriptions" element={
                <RequireRole roles={["doctor"]}><DoctorPrescriptions /></RequireRole>
              } />
              <Route path="doctor/lab-orders" element={
                <RequireRole roles={["doctor"]}><DoctorLabOrders /></RequireRole>
              } />
              <Route path="doctor/history" element={
                <RequireRole roles={["doctor"]}><DoctorHistory /></RequireRole>
              } />
              <Route path="doctor/:section" element={
                <RequireRole roles={["doctor"]}><Placeholder /></RequireRole>
              } />

              {/* Nurse */}
              <Route path="nurse" element={
                <RequireRole roles={["nurse"]}><NurseDashboard /></RequireRole>
              } />
              <Route path="nurse/patients" element={
                <RequireRole roles={["nurse"]}><MyPatients /></RequireRole>
              } />
              <Route path="nurse/vitals" element={
                <RequireRole roles={["nurse"]}><Vitals /></RequireRole>
              } />
              <Route path="nurse/medications" element={
                <RequireRole roles={["nurse"]}><MedicationRounds /></RequireRole>
              } />
              <Route path="nurse/:section" element={
                <RequireRole roles={["nurse"]}><Placeholder /></RequireRole>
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
              <Route path="patient/medical-history" element={
                <RequireRole roles={["patient"]}>
                  <PatientMedicalHistory />
                </RequireRole>
              } />
              <Route path="patient/health-analytics" element={
                <RequireRole roles={["patient"]}>
                  <PatientHealthAnalytics />
                </RequireRole>
              } />
              <Route path="patient/:section" element={
                <RequireRole roles={["patient"]}>
                  <Placeholder />
                </RequireRole>
              } />

              {/* Laboratory Staff */}
              <Route path="laboratory" element={
                <RequireRole roles={["laboratory_staff"]}><LabDashboard /></RequireRole>
              } />
              <Route path="laboratory/orders" element={
                <RequireRole roles={["laboratory_staff"]}><LabOrdersPage /></RequireRole>
              } />
              <Route path="laboratory/results" element={
                <RequireRole roles={["laboratory_staff"]}><LabResultsPage /></RequireRole>
              } />
              <Route path="laboratory/history" element={
                <RequireRole roles={["laboratory_staff"]}><LabHistoryPage /></RequireRole>
              } />
              <Route path="laboratory/:section" element={
                <RequireRole roles={["laboratory_staff"]}><Placeholder /></RequireRole>
              } />

              {/* Pharmacy */}
              <Route path="pharmacy" element={
                <RequireRole roles={["pharmacist"]}><PharmacyDashboard /></RequireRole>
              } />
              <Route path="pharmacy/prescriptions" element={
                <RequireRole roles={["pharmacist"]}><PharmacyPrescriptions /></RequireRole>
              } />
              <Route path="pharmacy/dispensing" element={
                <RequireRole roles={["pharmacist"]}><PharmacyDispensing /></RequireRole>
              } />
              <Route path="pharmacy/inventory" element={
                <RequireRole roles={["pharmacist"]}><PharmacyInventory /></RequireRole>
              } />
              <Route path="pharmacy/history" element={
                <RequireRole roles={["pharmacist"]}><PharmacyHistory /></RequireRole>
              } />
              <Route path="pharmacy/bills" element={
                <RequireRole roles={["pharmacist"]}><PharmacyBills /></RequireRole>
              } />
              <Route path="pharmacy/:section" element={
                <RequireRole roles={["pharmacist"]}><Placeholder /></RequireRole>
              } />

              {/* Caregiver */}
              <Route path="caregiver" element={
                <RequireRole roles={["caregiver"]}>
                  <CaregiverDashboard />
                </RequireRole>
              } />
              <Route path="caregiver/patient" element={
                <RequireRole roles={["caregiver"]}>
                  <CaregiverPatientView />
                </RequireRole>
              } />
              <Route path="caregiver/schedule" element={
                <RequireRole roles={["caregiver"]}>
                  <MedicationSchedule />
                </RequireRole>
              } />
              <Route path="caregiver/updates" element={
                <RequireRole roles={["caregiver"]}>
                  <MedicationSchedule />
                </RequireRole>
              } />
              <Route path="caregiver/photo-upload" element={
                <RequireRole roles={["caregiver"]}>
                  <CarePhotoUpload />
                </RequireRole>
              } />
              <Route path="caregiver/reminders" element={
                <RequireRole roles={["caregiver"]}>
                  <CaregiverReminders />
                </RequireRole>
              } />
              <Route path="caregiver/permissions" element={
                <RequireRole roles={["caregiver"]}>
                  <CaregiverPermissions />
                </RequireRole>
              } />
              <Route path="caregiver/expiry" element={
                <RequireRole roles={["caregiver"]}>
                  <CaregiverPermissions />
                </RequireRole>
              } />
              <Route path="caregiver/:section" element={
                <RequireRole roles={["caregiver"]}>
                  <Placeholder />
                </RequireRole>
              } />
            </Route>

            {/* Public canonical dashboard URL aliases → authenticated app routes.
                These replace (not render) so the /app RequireRole guard still runs. */}
            <Route path="/super-admin/dashboard"    element={<Navigate to="/app/super-admin/dashboard" replace />} />
            <Route path="/hospital-admin/dashboard" element={<Navigate to="/app/hospital-admin/dashboard" replace />} />
            <Route path="/doctor/dashboard"          element={<Navigate to="/app/doctor/dashboard" replace />} />
            <Route path="/nurse/dashboard"           element={<Navigate to="/app/nurse/dashboard" replace />} />
            <Route path="/patient/dashboard"         element={<Navigate to="/app/patient/dashboard" replace />} />
            <Route path="/laboratory/dashboard"     element={<Navigate to="/app/laboratory/dashboard" replace />} />
            <Route path="/pharmacist/dashboard"      element={<Navigate to="/app/pharmacy/dashboard" replace />} />
            <Route path="/caregiver/dashboard"       element={<Navigate to="/app/caregiver/dashboard" replace />} />

            {/* 404 */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          <Toaster />
            </TooltipProvider>
          </LanguageProvider>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
