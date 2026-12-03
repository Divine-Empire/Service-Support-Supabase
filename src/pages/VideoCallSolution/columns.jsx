import { Button } from "../../components/ui/button";
import { StatusBadge } from "../../components/shared";
import { formatDate, formatDateTime, formatTime12hr } from "../../lib/format";

// sss_tickets.video_call_time: "YYYY-MM-DDTHH:MM" (new) or "HH:MM" only (legacy tickets).
export const formatCallingTime = (v) => {
  const s = String(v || "").trim();
  if (!s) return "";
  if (!s.includes("T")) return formatTime12hr(s);
  const [d, t] = s.split("T");
  return `${formatDate(d)} ${formatTime12hr(t)}`;
};

export const isOtpVerified = (r) => r.otpVarificationStatus === "Yes" || r.otpVarificationStatus === "Verified";
export const otpLabel = (r) => (isOtpVerified(r) ? "Verified" : r.otpVarificationStatus === "Skipped" ? "Skipped" : "Not Verified");
export const solvedLabel = (r) => (r.videoCallServicesSolve === "Solved" ? "Solved" : "Not Solved");

// Pending: Action + ticket details. History: same details plus the video-call outcome.
export const COLUMNS = [
  { key: "action", label: "Action", fixed: true, tabs: ["pending"], cell: (r, { onSolution }) => (
    <Button size="sm" variant="outline" onClick={() => onSolution(r)} data-testid={`button-solution-${r.ticketId}`}>
      Solution
    </Button>
  ) },
  { key: "date", label: "Date", defaultVisible: true, text: (r) => formatDate(r.timeStemp) },
  { key: "plannedDate", label: "Planned", defaultVisible: true, text: (r) => formatDateTime(r.plannedDate) },
  { key: "actual", label: "Actual", defaultVisible: true, tabs: ["history"], text: (r) => formatDateTime(r.actual2) },
  { key: "sitePersonName", label: "Site-Person Name", defaultVisible: true, text: (r) => r.sitePersonName },
  { key: "sitePersonNumber", label: "Site-Person Number", defaultVisible: true, text: (r) => r.sitePersonNumber },
  { key: "callingTime", label: "Calling Time", defaultVisible: true, text: (r) => formatCallingTime(r.videoCallTime) },
  { key: "ticketId", label: "Ticket-ID", defaultVisible: true, strong: true, text: (r) => r.ticketId },
  { key: "sourceOfEnquiry", label: "Source of enquiry", defaultVisible: false, text: (r) => r.sourceOfEnquiry },
  { key: "callType", label: "Call type", defaultVisible: false, text: (r) => r.callType },
  { key: "enquiryReceiverName", label: "Enquiry Receiver Name", defaultVisible: false, text: (r) => r.enquiryReceiverName },
  { key: "clientType", label: "Client Type", defaultVisible: false, text: (r) => r.clientType },
  { key: "companyName", label: "Company Name", defaultVisible: true, text: (r) => r.companyName },
  { key: "clientName", label: "Client Name", defaultVisible: true, text: (r) => r.clientName },
  { key: "phoneNumber", label: "Phone Number", defaultVisible: false, text: (r) => r.phoneNumber },
  { key: "siteAddress", label: "Site Address", defaultVisible: false, wrap: true, width: 200, text: (r) => r.siteAddress },
  { key: "gstNo", label: "GST No.", defaultVisible: false, text: (r) => r.gstNo },
  { key: "machineName", label: "Machine Name", defaultVisible: true, wrap: true, width: 180, text: (r) => r.machineName },
  { key: "enquiryType", label: "Enquiry Type", defaultVisible: false, text: (r) => r.enquiryType },
  { key: "mentionIssue", label: "Mention Issue", defaultVisible: true, wrap: true, width: 200, text: (r) => r.mentionIssue },
  { key: "ticketRemarks", label: "Ticket Remarks", defaultVisible: false, wrap: true, width: 200, text: (r) => r.ticketRemarks },
  { key: "engineerAssign", label: "Engineer Assign", defaultVisible: false, adminOnly: true, text: (r) => r.engineerAssign },
  { key: "ticketAttachment", label: "Ticket Attachment", defaultVisible: false, cell: (r) =>
    r.ticketAttachment ? (
      <a href={r.ticketAttachment} target="_blank" rel="noreferrer" className="text-primary underline hover:no-underline">View</a>
    ) : null },
  { key: "serviceLocation", label: "Service Location", defaultVisible: true, text: (r) => r.serviceLocation },
  { key: "videoCallServicesSolve", label: "Video Call Services Solve", defaultVisible: true, tabs: ["history"], cell: (r) => (
    <StatusBadge tone={r.videoCallServicesSolve === "Solved" ? "success" : "danger"}>{solvedLabel(r)}</StatusBadge>
  ) },
  { key: "rescheduleReason", label: "Reschedule Reason", defaultVisible: false, wrap: true, width: 200, text: (r) => r.rescheduleReason },
  { key: "otpVerifications", label: "OTP Verifications", defaultVisible: true, tabs: ["history"], cell: (r) => (
    <StatusBadge tone={isOtpVerified(r) ? "success" : r.otpVarificationStatus === "Skipped" ? "info" : "danger"}>{otpLabel(r)}</StatusBadge>
  ) },
  { key: "videoCallRemarks", label: "Video Call Remarks", defaultVisible: true, tabs: ["history"], wrap: true, width: 200, text: (r) => r.remarks },
];
