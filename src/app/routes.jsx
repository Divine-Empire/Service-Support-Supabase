import { lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Layout from "./layout";
import ProtectedRoute from "../components/ProtectedRoute";
import Login from "../pages/Login/Login";
import useAuthStore from "../store/authStore";

// Each page is its own chunk, loaded on first visit (Layout wraps <Outlet /> in Suspense).
const Dashboard = lazy(() => import("../pages/Dashboard/Dashboard"));
const ServiceInstallation = lazy(() => import("../pages/ServiceInstallation/ServiceInstallation"));
const TicketAndEnquiry = lazy(() => import("../pages/Ticket-and-Enquiry/Ticket-and-Enquiry"));
const VideoCallSolution = lazy(() => import("../pages/VideoCallSolution/VideoCallSolution"));
const WarrantyCheck = lazy(() => import("../pages/Warranty-Check/Warranty-Check"));
const Quotation = lazy(() => import("../pages/Quotation/Quotation"));
const FollowUp = lazy(() => import("../pages/FollowUp/FollowUp"));
const Warehouse = lazy(() => import("../pages/Warehouse/Warehouse"));
const SiteVisitPlan = lazy(() => import("../pages/SiteVisitPlan/SiteVisitPlan"));
const TADA = lazy(() => import("../pages/TADA/TADA"));
const TadaApproval = lazy(() => import("../pages/TadaApproval/TadaApproval"));
const TadaDecision = lazy(() => import("../pages/TadaDecision/TadaDecision"));
const SeniorDecision = lazy(() => import("../pages/SeniorDecision/SeniorDecision"));
const SiteVisitOTPVerification = lazy(() => import("../pages/SiteVisitOTPVerification/SiteVisitOTPVerification"));
const CrmVerification = lazy(() => import("../pages/CrmVerification/CrmVerification"));
const Invoice = lazy(() => import("../pages/Invoice/Invoice"));
const Calibration = lazy(() => import("../pages/Calibration/Calibration"));
const CalibrationWhatsapp = lazy(() => import("../pages/CalibrationWhatsapp/CalibrationWhatsapp"));
const CalibrationCertificate = lazy(() => import("../pages/CalibrationCertificate/CalibrationCertificate"));
const SpareDispatchDetails = lazy(() => import("../pages/SpareDispatchDetails/SpareDispatchDetails"));
const CancelledTickets = lazy(() => import("../pages/Cancelled_Tickets/Cancelled_Tickets"));
const Report = lazy(() => import("../pages/Report/Report"));
const Settings = lazy(() => import("../pages/Settings/Settings"));
const MasterDropdown = lazy(() => import("../pages/Master/DropdownMaster"));
const MasterCompany = lazy(() => import("../pages/Master/CompanyDetails"));
const MasterSections = lazy(() => import("../pages/Master/MasterSections"));
const TatConfig = lazy(() => import("../pages/Master/tat-config"));
const CrmDistribution = lazy(() => import("../pages/Master/CrmDistribution"));

// Page-access guard: key = `name` of the matching entry in config/navigation.js.
const guard = (name, element) => <ProtectedRoute pageKey={name}>{element}</ProtectedRoute>;
const admin = (element) => <ProtectedRoute requiredRole="admin">{element}</ProtectedRoute>;

// /master lands on Dropdown for admins (their first sub-page) and on Client Master for everyone else.
function MasterIndexRedirect() {
  const isAdmin = useAuthStore((s) => s.user?.role === "admin");
  return <Navigate to={isAdmin ? "/master/dropdown" : "/master/company"} replace />;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      {/* Public — no login. Reached only via the token link in the
          Senior Approval email (sss-send-tada-approval-email). Outside Layout,
          so it has its own Suspense. */}
      <Route path="/tada-decision" element={<TadaDecision />} />
      <Route path="/senior-approval" element={<SeniorDecision />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={guard("Dashboard", <Dashboard />)} />
        <Route path="serviceinstallation" element={guard("Service Installation", <ServiceInstallation />)} />
        <Route path="ticket-and-enquiry" element={guard("Ticket-and-Enquiry", <TicketAndEnquiry />)} />
        <Route path="videocall" element={guard("Video Call Solution", <VideoCallSolution />)} />
        <Route path="warranty-check" element={guard("Warranty Check", <WarrantyCheck />)} />
        <Route path="quotation" element={guard("Quotation", <Quotation />)} />
        <Route path="followup" element={guard("Follow-Up", <FollowUp />)} />
        <Route path="warehouse" element={guard("Warehouse", <Warehouse />)} />
        <Route path="siteplan" element={guard("Site Visit Plan", <SiteVisitPlan />)} />
        <Route path="tada" element={guard("TADA", <TADA />)} />
        <Route path="tada-approval" element={guard("TADA Approval", <TadaApproval />)} />
        <Route path="approval" element={guard("Site Visit (Verification OTP)", <SiteVisitOTPVerification />)} />
        <Route path="crm-verification" element={guard("CRM Verification", <CrmVerification />)} />
        <Route path="invoice" element={guard("Invoice", <Invoice />)} />
        <Route path="calibration" element={guard("Calibration", <Calibration />)} />
        <Route path="whatsapp" element={admin(<CalibrationWhatsapp />)} />
        <Route path="calibrationCertificate" element={guard("Calibration Certificate", <CalibrationCertificate />)} />
        <Route path="sparedispatch" element={guard("Spare Dispatch Details", <SpareDispatchDetails />)} />
        <Route path="cancel" element={guard("Cancel", <CancelledTickets />)} />
        <Route path="report" element={guard("Report", <Report />)} />
        <Route path="master" element={<MasterIndexRedirect />} />
        <Route path="master/dropdown" element={admin(<MasterDropdown />)} />
        {/* Client Master and Item Master: open to every signed-in user. */}
        <Route path="master/company" element={<MasterCompany />} />
        <Route path="master/items" element={<MasterSections section="items" />} />
        <Route path="master/engineers" element={<Navigate to="/settings" replace />} />
        <Route path="master/recipients" element={admin(<MasterSections section="recipients" />)} />
        <Route path="master/tat" element={admin(<TatConfig />)} />
        <Route path="master/crm-distribution" element={admin(<CrmDistribution />)} />
        <Route path="tat-config" element={<Navigate to="/master/tat" replace />} />
        <Route path="settings" element={admin(<Settings />)} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
