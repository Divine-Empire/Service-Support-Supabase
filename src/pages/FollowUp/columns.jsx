import { Eye } from "lucide-react";
import { Button } from "../../components/ui/button";
import { formatDate, formatDateTime } from "../../lib/format";

// Column definitions for the Follow-Up tables. `text(row)` is the plain value
// (used for CSV export and as the default cell); `cell(row)` overrides the
// on-screen rendering (links). The Action column is `fixed` and never exported.

const linkCell = (url, label = "View") =>
  url ? (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="text-blue-600 hover:text-blue-800 hover:underline font-medium"
    >
      {label}
    </a>
  ) : (
    <span className="text-gray-400">No file</span>
  );

const col = (key, label, text, extra = {}) => ({
  key,
  label,
  text,
  width: 150,
  defaultVisible: false,
  ...extra,
});

// Senior credit approval (WhatsApp link, public /senior-approval page). Plain text for CSV export.
const seniorDecisionText = (r) => {
  if (!r.senior_approval || r.payment_mode === "FOC") return "";
  if (r.senior_decision === "Approved" || r.senior_decision === "Rejected") {
    return r.senior_decision + (r.senior_decided_at ? " (" + formatDateTime(r.senior_decided_at) + ")" : "") + (r.senior_decision_remarks ? " - " + r.senior_decision_remarks : "");
  }
  if (r.senior_decision === "Pending") return "Pending";
  return r.senior_request_error ? "Not sent: " + r.senior_request_error : "";
};

const seniorDecisionCell = (r, ctx) => {
  const text = seniorDecisionText(r);
  if (!text) return "";
  const badge = (cls, label, title) => (
    <span title={title} className={"inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium " + cls}>
      {label}
    </span>
  );
  if (r.senior_decision === "Approved") return badge("bg-green-100 text-green-700", "Approved", text);
  if (r.senior_decision === "Rejected") return badge("bg-red-100 text-red-700", "Rejected", text);
  if (r.senior_decision === "Pending") return badge("bg-amber-100 text-amber-700", "Pending", "Waiting for " + (r.senior_approved_by || "the senior"));
  return (
    <span className="inline-flex items-center gap-2">
      {badge("bg-gray-100 text-gray-600", "Not sent", r.senior_request_error || "")}
      {ctx?.onResendSenior && (
        <button type="button" onClick={() => ctx.onResendSenior(r)} className="text-xs text-blue-600 hover:underline font-medium">
          Resend
        </button>
      )}
    </span>
  );
};

// Pending-tab rows (built from sss_quotation + tickets + latest follow-up log).
export const PENDING_COLUMNS = [
  { key: "action", label: "Action", fixed: true, width: 120 },
  col("date", "Date", (r) => formatDate(r.timeStemp), { defaultVisible: true, width: 120, strong: true }),
  col("ticketId", "Ticket-ID", (r) => r.ticketId, { defaultVisible: true, width: 120, strong: true }),
  col("planned", "Planned", (r) => formatDateTime(r.plannedAt), { defaultVisible: true, width: 160 }),
  col("enquiryType", "Enquiry Type", (r) => r.enquiryType || "-", { defaultVisible: true }),
  col("sourceOfEnquiry", "Source of enquiry", (r) => r.sourceOfEnquiry),
  col("callType", "Call type", (r) => r.callType),
  col("enquiryReceiverName", "Enquiry Receiver Name", (r) => r.enquiryReceiverName, { width: 180 }),
  col("clientType", "Client Type", (r) => r.clientType),
  col("companyName", "Company Name", (r) => r.companyName, { defaultVisible: true, width: 200 }),
  col("clientName", "Client Name", (r) => r.clientName, { defaultVisible: true }),
  col("phoneNumber", "Phone Number", (r) => r.phoneNumber, { defaultVisible: true }),
  col("siteAddress", "Site Address", (r) => r.siteAddress, { width: 200 }),
  col("gstNo", "GST No.", (r) => r.gstNo),
  col("machineName", "Machine Name", (r) => r.machineName),
  col("mentionIssue", "Mention Issue", (r) => r.mentionIssue, { wrap: true, width: 220 }),
  col("serviceLocation", "Service Location", (r) => r.serviceLocation),
  col("quotationNo", "Quotation No.", (r) => r.quotationNo, { defaultVisible: true, width: 120, strong: true }),
  col("basicAmount", "Basic Amount", (r) => r.basicAmount),
  col("totalAmount", "Total Amount", (r) => r.totalAmoutWithTex, { defaultVisible: true }),
  col("quotationPdf", "Quotation PDF", (r) => r.quotationPdfLink, {
    cell: (r) => linkCell(r.quotationPdfLink, "Download"),
  }),
  col("clientApproval", "Client Approval", (r) => r.clientAttachment, {
    cell: (r) => linkCell(r.clientAttachment),
  }),
  col("sharedBy", "Shared By", (r) => r.quotationShareByPersonName),
  col("shareThrough", "Share Through", (r) => r.ShareThrough),
  col("lastCallDate", "Last Call Date", (r) => formatDate(r.lastCallDate), { defaultVisible: true }),
  col("lastRemarks", "Last Remarks", (r) => r.lastRemarks, { defaultVisible: true, wrap: true, width: 220 }),
  col("nextCallDate", "Next Call Date", (r) => formatDate(r.nextCallDate), { defaultVisible: true }),
  col("nextAction", "Next Action", (r) => r.nextAction, { defaultVisible: true, wrap: true, width: 200 }),
  col("details", "Details", () => "", { defaultVisible: true, width: 90, noExport: true }),
  col("lastUpdatedBy", "Last Updated By", (r) => r.lastUpdatedBy ?? r.last_updated_by ?? "", { defaultVisible: true, width: 160 }),
];

// History-tab rows (raw sss_follow_up rows enriched with ticket details).
export const HISTORY_COLUMNS = [
  { key: "action", label: "Action", fixed: true, width: 120 },
  col("date", "Date", (r) => formatDate(r.timeStemp), { defaultVisible: true, strong: true }),
  col("ticketId", "Ticket-ID", (r) => r.ticketId, { defaultVisible: true, strong: true }),
  col("planned", "Planned", (r) => formatDateTime(r.plannedAt), { defaultVisible: true, width: 160 }),
  col("actual", "Actual", (r) => formatDateTime(r.actualAt), { defaultVisible: true, width: 160 }),
  col("enquiryType", "Enquiry Type", (r) => r.enquiryType || "-"),
  col("sourceOfEnquiry", "Source of enquiry", (r) => r.sourceOfEnquiry),
  col("callType", "Call type", (r) => r.callType),
  col("enquiryReceiverName", "Enquiry Receiver Name", (r) => r.enquiryReceiverName, { width: 180 }),
  col("clientType", "Client Type", (r) => r.clientType),
  col("companyName", "Company Name", (r) => r.companyName, { defaultVisible: true, width: 200 }),
  col("clientName", "Client Name", (r) => r.clientName, { defaultVisible: true }),
  col("phoneNumber", "Phone Number", (r) => r.phoneNumber),
  col("siteAddress", "Site Address", (r) => r.siteAddress, { width: 200 }),
  col("gstNo", "GST No.", (r) => r.gstNo),
  col("machineName", "Machine Name", (r) => r.machineName),
  col("mentionIssue", "Mention Issue", (r) => r.mentionIssue, { wrap: true, width: 220 }),
  col("serviceLocation", "Service Location", (r) => r.serviceLocation),
  col("quotationNo", "Quotation No.", (r) => r.quotationNo, { defaultVisible: true, strong: true }),
  col("stage", "Stage", (r) => r.stage, { defaultVisible: true, strong: true }),
  col("engineerAssign", "Engineer Assign", (r) => r.engineer_assign),
  col("clientApproval", "Client Approval", (r) => r["client-attachment"], {
    cell: (r) => (r["client-attachment"] ? linkCell(r["client-attachment"]) : ""),
  }),
  col("customerSay", "What Did The Customer Say", (r) => r.what_did_the_customer_say, {
    defaultVisible: true,
    wrap: true,
    width: 240,
  }),
  col("nextAction", "Next Action", (r) => r.next_action, { defaultVisible: true }),
  col("nextDate", "Next Date Of Call", (r) => formatDate(r.next_date_of_call), { defaultVisible: true }),
  col("paymentTerm", "Payment Term", (r) => r.payment_term),
  col("acceptanceVia", "Acceptance Via", (r) => r.acceptance_via),
  col("paymentMode", "Payment Mode", (r) => r.payment_mode, { defaultVisible: true }),
  col("advancePayment", "Advance Payment", (r) => r.advance_payment_attachment, {
    cell: (r) => (r.advance_payment_attachment ? linkCell(r.advance_payment_attachment) : ""),
  }),
  col("seniorApproval", "Senior Approval", (r) => r.senior_approval, {
    cell: (r) => (r.senior_approval ? linkCell(r.senior_approval) : ""),
  }),
  col("seniorApprovedBy", "Senior Approved By", (r) => r.senior_approved_by),
  col("seniorDecision", "Senior Decision", seniorDecisionText, { defaultVisible: true, width: 170, cell: seniorDecisionCell }),
  col("seniorRemarks", "Senior Remarks", (r) => r.senior_decision_remarks, { wrap: true, width: 220 }),
  col("lastUpdatedBy", "Last Updated By", (r) => r.lastUpdatedBy ?? r.last_updated_by ?? "", { defaultVisible: true, width: 160 }),
];

// Headers + rows for CSV: visible, non-fixed columns of the given rows.
export const toCsvTable = (visibleColumns, rows) => {
  const cols = visibleColumns.filter((c) => !c.fixed && !c.noExport);
  return {
    headers: cols.map((c) => c.label),
    rows: rows.map((r) => cols.map((c) => c.text(r) ?? "")),
  };
};

// ── Combined config for useClientList / ListTable ─────────────────────────────
// Keys are prefixed with the tab so each tab keeps its own visible-column choice.
// Fixed columns get their cell here; the handlers arrive through ListTable's `ctx`.
const scoped = (cols, tab) => cols.map((c) => ({ ...c, key: tab + ":" + c.key, tabs: [tab] }));

const CELLS = {
  "pending:action": (r, { onFollowUp }) => (
    <div>
      <Button
        size="sm"
        variant="outline"
        onClick={() => onFollowUp(r)}
        data-testid={"button-followup-" + r.ticketId}
      >
        {r.legacyOrderRow ? "Order Details" : "Follow-Up"}
      </Button>
      {r.legacyOrderRow && (
        <p className="mt-1 whitespace-nowrap text-xs text-amber-700">Order details pending</p>
      )}
    </div>
  ),
  "history:action": (r, { onEditHistory }) => (
    <Button
      size="sm"
      variant="outline"
      onClick={() => onEditHistory(r)}
      data-testid={"button-edit-history-" + r.id}
    >
      Edit
    </Button>
  ),
  "pending:details": (r, { onViewDetails }) => (
    <Button
      size="icon"
      variant="ghost"
      onClick={() => onViewDetails(r)}
      title="View follow-up details"
      aria-label="View follow-up details"
      data-testid={"button-details-" + r.ticketId}
    >
      <Eye className="h-4 w-4" />
    </Button>
  ),
};

export const FOLLOW_UP_COLUMNS = [
  ...scoped(PENDING_COLUMNS, "pending"),
  ...scoped(HISTORY_COLUMNS, "history"),
].map((c) => (CELLS[c.key] ? { ...c, cell: CELLS[c.key] } : c));
