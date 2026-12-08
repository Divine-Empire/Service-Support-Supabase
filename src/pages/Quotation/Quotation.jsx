import { useState, useEffect } from "react";
import { Button } from "../../components/ui/button";
import { Modal } from "../../components/ui/modal";
import { useToast } from "../../hooks/use-toast";
import MakeQuotation from "./MakeQuotation";
import { supabase } from "../../lib/supabase/client";
import { enquiryTypeText, enquiryTypeList } from "../../lib/enquiryType";
import { fetchDropdownRows } from "../../lib/supabase/dropdown";
import { ListToolbar, ListTable } from "../../components/shared";
import { filterControlClass } from "../../components/shared/FilterBar";
import { FilterSection } from "../../components/shared/FilterDialog";
import { useClientList } from "../../hooks/useClientList";
import { COLUMNS, REVISION_COLUMNS } from "./columns";
import RevisionRequestModal from "./RevisionRequestModal";
import useAuthStore from "../../store/authStore";
import QuotationFormModal from "./QuotationFormModal";
import ItemListModal from "./ItemListModal";

export default function Quotation() {
  const [masterData, setMasterData] = useState({});
  // The Create / Revise form: null = closed, { ticket, historyEdit } = open.
  const [quotationForm, setQuotationForm] = useState(null);

  const [pendingData, setPendingData] = useState([]);
  const [historyData, setHistoryData] = useState([]);
  const [fetchLoading, setFetchLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [showMakeQuotationModal, setShowMakeQuotationModal] = useState(false);
  const [showItemListModal, setShowItemListModal] = useState(false);
  const [selectedItemList, setSelectedItemList] = useState([]);
  const { toast } = useToast();
  const currentUser = useAuthStore((s) => s.user);

  // "Revision Requests" tab (table sss_quotation_change_requests), newest raised first.
  const [revisions, setRevisions] = useState([]);
  const [revStatus, setRevStatus] = useState("pending"); // pending | resolved | all
  const [showRevisionModal, setShowRevisionModal] = useState(false);
  const [solvingId, setSolvingId] = useState(null);

  const fetchRevisions = async () => {
    const { data, error } = await supabase
      .from("sss_quotation_change_requests")
      .select("*")
      .order("raised_at", { ascending: false });
    if (error) {
      console.error("Error fetching revision requests:", error);
      toast({ title: "Error", description: "Failed to load revision requests", variant: "destructive" });
      return;
    }
    setRevisions((data || []).map((r) => ({
      id: r.uuid,
      quotationNo: r.quotation_no,
      requirements: r.requirements,
      status: r.status,
      raisedBy: r.raised_by,
      raisedAt: r.raised_at,
      solvedBy: r.solved_by || "",
      solvedAt: r.solved_at || "",
      planned: r.raised_at, // the list sorts every tab newest "planned" first: for this tab that is raised_at DESC
    })));
  };

  const handleSolve = async (row) => {
    const solver = String(currentUser?.name || "").trim();
    if (!solver) {
      toast({ title: "Error", description: "Could not find the logged-in user's name. Please log in again.", variant: "destructive" });
      return;
    }
    if (!window.confirm(`Mark the revision request for quotation ${row.quotationNo} as solved?`)) return;
    setSolvingId(row.id);
    try {
      // status = pending in the WHERE: a request someone else already solved is never overwritten.
      const { data, error } = await supabase
        .from("sss_quotation_change_requests")
        .update({ status: "resolved", solved_by: solver, solved_at: new Date().toISOString() })
        .eq("uuid", row.id)
        .eq("status", "pending")
        .select("uuid");
      if (error) throw error;
      if (!data || data.length === 0) toast({ title: "Already solved", description: "Someone else already marked this request as solved." });
      else toast({ title: "Marked as solved", description: `Quotation ${row.quotationNo}` });
      await fetchRevisions();
    } catch (err) {
      console.error("Solve failed:", err);
      toast({ title: "Error", description: err.message || "Failed to update", variant: "destructive" });
    } finally {
      setSolvingId(null);
    }
  };

  const fetchData = async () => {
    setFetchLoading(true);
    setLoadError(null);
    try {
      // Tickets ready for Quotation (warranty_check.quotation_planned set).
      const { data: warrantyRows, error: warrantyError } = await supabase
        .from("sss_warranty_check")
        .select("ticket_id, quotation_planned")
        .not("quotation_planned", "is", null);

      if (warrantyError) throw warrantyError;

      const plannedByTicket = new Map(
        (warrantyRows || []).map((w) => [w.ticket_id, w.quotation_planned])
      );
      const ticketIds = (warrantyRows || []).map((w) => w.ticket_id);

      if (ticketIds.length === 0) {
        setPendingData([]);
        setHistoryData([]);
        return;
      }

      const { data: ticketsData, error: ticketsError } = await supabase
        .from("sss_tickets")
        .select("*")
        .in("ticket_id", ticketIds)
        .order("created_at", { ascending: true });

      if (ticketsError) throw ticketsError;

      const { data: quotationRows, error: quotationError } = await supabase
        .from("sss_quotation")
        .select("*")
        .in("ticket_id", ticketIds);

      if (quotationError) throw quotationError;

      const quotationByTicket = new Map(
        (quotationRows || []).map((q) => [q.ticket_id, q])
      );

      // Latest Video-Call attempt per ticket, for the "OTP Status" column and
      // the item list (a ticket only reaches Quotation via Video-Call's 'no'
      // outcome, or by skipping Video-Call entirely).
      const { data: videoCallRows, error: videoCallError } = await supabase
        .from("sss_video_call")
        .select("ticket_id, regeneration_status, item_qty, remarks, created_at")
        .in("ticket_id", ticketIds)
        .order("created_at", { ascending: false });

      if (videoCallError) throw videoCallError;

      const latestVideoCallByTicket = new Map();
      (videoCallRows || []).forEach((v) => {
        if (!latestVideoCallByTicket.has(v.ticket_id)) {
          latestVideoCallByTicket.set(v.ticket_id, v);
        }
      });

      // Pending = the quotation PDF has not been uploaded yet (no sss_quotation row, or a row with
      // no quotation_pdf_link). Uploading it moves the ticket from Pending to History, where it can
      // still be revised via "Edit".
      const pending = [];
      const history = [];

      (ticketsData || []).forEach((t) => {
        const latestVideoCall = latestVideoCallByTicket.get(t.ticket_id);
        const q = quotationByTicket.get(t.ticket_id);

        const base = {
          ticketId: t.ticket_id,
          ticketUuid: t.uuid,
          timeStemp: t.created_at || "",
          planned: plannedByTicket.get(t.ticket_id) || "",
          actual: q?.created_at || "",
          enquiryType: enquiryTypeText(t.enquiry_type),
          enquiryTypes: enquiryTypeList(t.enquiry_type),
          sourceOfEnquiry: t.source_of_enquiry || "",
          callType: t.call_type || "",
          enquiryReceiverName: t.enquiry_receiver_name || "",
          clientType: t.client_type || "",
          companyName: t.company_name || "",
          crmName: t.crm_name || "",
          clientName: t.client_name || "",
          phoneNumber: t.phone_number || "",
          siteAddress: t.site_address || "",
          gstNo: t.gst_no || "",
          machineName: t.machine_name || "",
          mentionIssue: t.mention_issue || "",
          serviceLocation: t.service_location || "",
          CREName: t.cre_name || "",
          engineerAssign: t.engineer_assign || "",
          ticketAttachment: t.ticket_attachment || "",
          otpVarificationStatus: latestVideoCall?.regeneration_status || "",
          itemQty: latestVideoCall?.item_qty ? JSON.stringify(latestVideoCall.item_qty) : "",
          videoCallRemarks: latestVideoCall?.remarks || "",
          hasQuotation: !!q,
          quotationNo: q?.quotation_no || "",
          basicAmount: q?.basic_amount ?? "",
          totalQutation: q?.total_amount ?? "",
          quotationPdfLink: q?.quotation_pdf_link || "",
          quotationShareBy: q?.quotation_share_by || "",
          shareThrough: q?.share_through || "",
          remarks: q?.remarks || "",
          delayMinutes: q?.delay_minutes,
        };

        if (!String(q?.quotation_pdf_link || "").trim()) {
          pending.push(base);
        }
        if (q) history.push(base);
      });

      setPendingData(pending);
      setHistoryData(history);
    } catch (error) {
      console.error("Error fetching data:", error);
      setLoadError(error.message || "Failed to load data");
      toast({
        title: "Error",
        description: "Failed to load data",
        variant: "destructive",
      });
    } finally {
      setFetchLoading(false);
    }
  };

  const DROPDOWN_CATEGORY_TO_KEY = {
    quotation_share_by: "Quotation Share by",
  };

  const fetchMasterSheet = async () => {
    try {
      const data = await fetchDropdownRows(Object.keys(DROPDOWN_CATEGORY_TO_KEY));

      const structuredData = {};
      (data || []).forEach(({ category, value }) => {
        const key = DROPDOWN_CATEGORY_TO_KEY[category];
        if (!key) return;
        if (!structuredData[key]) structuredData[key] = [];
        structuredData[key].push(value);
      });

      setMasterData([structuredData]);
    } catch (error) {
      console.error("Error fetching master data:", error);
      toast({
        title: "Error",
        description: "Failed to load master data",
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    fetchMasterSheet();
    fetchData();
    fetchRevisions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openItemList = (rawJson) => {
    try {
      const parsed = rawJson ? JSON.parse(rawJson) : [];
      setSelectedItemList(Array.isArray(parsed) ? parsed : []);
    } catch {
      setSelectedItemList([]);
    }
    setShowItemListModal(true);
  };

  // isHistoryEdit: opened from the History tab's "Edit" action (all roles), which lets a later
  // sss_make_quotation revision be pulled in for a ticket already past this stage. "Cancel Ticket" is
  // hidden in that mode (see migration 0063 for the current_stage-regression fix this relies on).
  const handleQuotationClick = (ticket, { isHistoryEdit = false } = {}) =>
    setQuotationForm({ ticket, historyEdit: isHistoryEdit });

  const list = useClientList({
    sortBy: "planned",
    key: "quotation",
    data: {
      pending: pendingData,
      history: historyData,
      revisions: revStatus === "all" ? revisions : revisions.filter((r) => r.status === (revStatus === "resolved" ? "resolved" : "pending")),
    },
    tabLabels: { pending: "Pending", history: "History", revisions: "Revision Requests" },
    loading: fetchLoading,
    error: loadError,
    onRetry: fetchData,
    searchKeys: ["ticketId", "clientName", "companyName", "phoneNumber", "quotationNo", "requirements", "raisedBy", "solvedBy"],
    filters: [
      { key: "crmName", label: "CRM Name", allLabel: "All CRMs", get: (r) => r.crmName, tabs: ["pending", "history"] },
      { key: "enquiryType", label: "Enquiry Type", allLabel: "All Enquiry Types", multi: true, get: (r) => r.enquiryType, getAll: (r) => r.enquiryTypes },
      { key: "shareBy", label: "Share By", allLabel: "All Share By", get: (r) => r.quotationShareBy, tabs: ["history"] },
    ],
    columns: [...COLUMNS.map((c) => (c.tabs ? c : { ...c, tabs: ["pending", "history"] })), ...REVISION_COLUMNS],
  });

  return (
    <div className="space-y-3">
      <ListToolbar
        list={list}
        searchPlaceholder="Search by ticket ID, client, company, phone or quotation no..."
        filtersInDialog
        dialogFilters={
          list.tab === "revisions" && (
            <FilterSection title="Status">
              <select
                aria-label="Status"
                value={revStatus}
                onChange={(e) => setRevStatus(e.target.value)}
                className={`${filterControlClass} w-full`}
              >
                <option value="pending">Pending</option>
                <option value="resolved">Solved</option>
                <option value="all">All</option>
              </select>
            </FilterSection>
          )
        }
        onDialogClear={() => setRevStatus("pending")}
        dialogActiveCount={list.tab === "revisions" && revStatus !== "pending" ? 1 : 0}
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => setShowRevisionModal(true)}>
              Request Revision
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setShowMakeQuotationModal(true);
              }}
            >
              Make Quotation
            </Button>
          </>
        }
      />
      <ListTable
        list={list}
        ctx={{
          onQuote: (t) => handleQuotationClick(t),
          onEdit: (t) => handleQuotationClick(t, { isHistoryEdit: true }),
          onItems: openItemList,
          onSolve: handleSolve,
          solvingId,
        }}
        rowKey={(r) => r.id || r.ticketId}
        cardTitle={(r) => r.quotationNo || r.ticketId}
        emptyTitle={{ pending: "No pending quotations found.", history: "No quotation history found.", revisions: "No revision requests found." }}
        ariaLabel="Quotations"
      />

      {showRevisionModal && <RevisionRequestModal onClose={() => setShowRevisionModal(false)} onSaved={fetchRevisions} />}

      {quotationForm && (
        <QuotationFormModal
          key={quotationForm.ticket.ticketId}
          ticket={quotationForm.ticket}
          historyEdit={quotationForm.historyEdit}
          masterData={masterData}
          onClose={() => setQuotationForm(null)}
          onSaved={fetchData}
          onCancelled={(ticketId) => setPendingData((prev) => prev.filter((t) => t.ticketId !== ticketId))}
        />
      )}

      <Modal
        isOpen={showMakeQuotationModal}
        onClose={() => setShowMakeQuotationModal(false)}
        title="Make Quotation"
        size="6xl"
      >
        <MakeQuotation ticket={null} />
      </Modal>

      {showItemListModal && <ItemListModal items={selectedItemList} onClose={() => setShowItemListModal(false)} />}
    </div>
  );
}
