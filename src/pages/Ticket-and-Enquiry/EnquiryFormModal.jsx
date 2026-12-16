import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { Modal } from "../../components/ui/modal";
import { MultiSelect } from "../../components/ui/multi-select";
import { enquiryTypeList, enquiryTypeText } from "../../lib/enquiryType";
import { Textarea } from "../../components/ui/textarea";
import { ClipboardList, Loader2Icon } from "lucide-react";
import { useToast } from "../../hooks/use-toast";
import { supabase } from "../../lib/supabase/client";
import { computeStagePlanned } from "../../lib/supabase/stagePlanning";
import { STATE_NAMES } from "../../lib/clientState";
import {
  sendServiceRequestRegisteredNotification,
  sendVideoCallScheduledNotifications,
} from "../../lib/notifications/whatsapp";
import { formatDate, formatTime12hr } from "../../lib/format";
import { normCrm, fetchCrmNames, fetchSalesCrmNames } from "../../lib/crm";
import useAuthStore from "../../store/authStore";

const EMPTY_FORM = {
  clientType: "New",
  sourceOfEnquiry: "",
  callType: "",
  enquiryReceiverName: "",
  companyName: "",
  crmName: "",
  clientName: "",
  phoneNumber: "",
  siteAddress: "",
  gstNo: "",
  gstAddress: "",
  clientState: "",
  machineName: "",
  enquiryType: [],
  mentionIssue: "",
  serviceLocation: "",
  challanCopy: "",
  machinePhoto: "",
  videoCall: "",
  videoCallTime: "",
  sitePersonName: "",
  sitePersonNumber: "",
  engineerAssign: "",
  ticketAttachment: "",
  remarks: "",
};

// sss_tickets.video_call_time is one text column: new rows hold the local date-time
// "YYYY-MM-DDTHH:MM" (what <input type="datetime-local"> uses); legacy rows hold just "HH:MM".

const splitList = (v) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []);

// New / edit enquiry form. `ticket` = the row being edited, or null for a new enquiry. Render it
// only while open; onClose closes it, onSaved runs after a successful save (page reloads).
export default function EnquiryFormModal({ ticket, masterData, companyDetails, onClose, onSaved }) {
  const { toast } = useToast();
  const isEditMode = !!ticket;
  const editingTicket = ticket;
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Unique company names for the suggestion list (the client master repeats names).
  const companyNames = useMemo(
    () => [...new Set(companyDetails.map((c) => c.company_name).filter(Boolean))],
    [companyDetails]
  );
  const [newEnquiryData, setNewEnquiryData] = useState(() =>
    ticket
      ? {
        clientType: ticket.clientType || "New",
        sourceOfEnquiry: ticket.sourceOfEnquiry || "",
        callType: ticket.callType || "",
        enquiryReceiverName: ticket.enquiryReceiverName || "",
        companyName: ticket.companyName || "",
        crmName: ticket.crmName || "",
        clientName: ticket.clientName || "",
        phoneNumber: ticket.phoneNumber || "",
        siteAddress: ticket.siteAddress || "",
        gstNo: ticket.gstNo || "",
        gstAddress: ticket.gstAddress || "",
        clientState: ticket.clientState || "",
        machineName: ticket.machineName || "",
        enquiryType: enquiryTypeList(ticket.enquiryTypes ?? ticket.enquiryType),
        mentionIssue: ticket.mentionIssue || "",
        serviceLocation: ticket.serviceLocation || "",
        challanCopy: ticket.challanCopy || "",
        machinePhoto: ticket.machinePhoto || "",
        videoCall: ticket.videoCall || "",
        videoCallTime: String(ticket.videoCallTime || "").includes("T") ? String(ticket.videoCallTime).slice(0, 16) : "",
        sitePersonName: ticket.sitePersonName || "",
        sitePersonNumber: ticket.sitePersonNumber || "",
        engineerAssign: ticket.engineerAssign || "",
        ticketAttachment: ticket.ticketAttachment || "",
        remarks: ticket.remarks || "",
        }
      : EMPTY_FORM
  );
  // CRM (the ticket's Service CRM) and Sales CRM are read-only while a ticket is being created.
  // Only an admin editing a ticket gets dropdowns. The CRM change is saved on the ticket; when the
  // company is a New service client on the client master, the same change (and the Sales CRM) is
  // also mirrored there through sss_set_new_client_crms.
  const isAdmin = useAuthStore((s) => s.user?.role === "admin");
  const [crmOptions, setCrmOptions] = useState([]);
  const [salesCrmOptions, setSalesCrmOptions] = useState([]);
  const [salesCrmPick, setSalesCrmPick] = useState(null); // null = not changed
  useEffect(() => {
    let alive = true;
    fetchCrmNames().then((list) => alive && setCrmOptions(list));
    fetchSalesCrmNames().then((list) => alive && setSalesCrmOptions(list));
    return () => {
      alive = false;
    };
  }, []);
  const serviceCrmChoices = useMemo(() => {
    const cur = normCrm(newEnquiryData.crmName);
    return cur && !crmOptions.includes(cur) ? [...crmOptions, cur] : crmOptions;
  }, [crmOptions, newEnquiryData.crmName]);
  // The company's client-master row (prefers a service row) and whether it is a New service client.
  const masterRow = useMemo(() => {
    const key = (newEnquiryData.companyName || "").trim().toLowerCase();
    if (!key) return null;
    const rows = companyDetails.filter((c) => (c.company_name || "").trim().toLowerCase() === key);
    return rows.find((c) => c.category === "service") || rows[0] || null;
  }, [newEnquiryData.companyName, companyDetails]);
  const isNewServiceClient = !!masterRow && masterRow.category === "service" && masterRow.client_type === "New";
  const canEditCrms = isEditMode && isAdmin;
  const canEditSalesCrm = canEditCrms && isNewServiceClient;
  // Sales CRM of the company (client master crm_name). A new client gets one when the ticket is saved.
  const masterSalesCrm = useMemo(() => {
    if (newEnquiryData.clientType === "New" && !isEditMode) return "Auto-assigned on save";
    const key = (newEnquiryData.companyName || "").trim().toLowerCase();
    const withCrm = companyDetails.find(
      (c) => c.crm_name && (c.company_name || "").trim().toLowerCase() === key
    );
    return withCrm ? normCrm(withCrm.crm_name) : "";
  }, [newEnquiryData.clientType, newEnquiryData.companyName, isEditMode, companyDetails]);
  const salesCrm = salesCrmPick ?? masterSalesCrm;
  const salesCrmChoices = useMemo(
    () => (salesCrm && !salesCrmOptions.includes(salesCrm) ? [...salesCrmOptions, salesCrm] : salesCrmOptions),
    [salesCrmOptions, salesCrm]
  );

  const [newFormSelectedMachines, setNewFormSelectedMachines] = useState(() => splitList(ticket?.machineName));
  const [showMachineDropdown, setShowMachineDropdown] = useState(false);
  const [machineSearchQuery, setMachineSearchQuery] = useState("");
  // Warehouse attachments are only uploaded on final submit (not on file selection): picking a
  // file just holds it here, so closing the form never leaves an orphaned upload behind.
  const [warehouseFiles, setWarehouseFiles] = useState({
    challanCopy: null,
    machinePhoto: null,
  });
  // Same held-until-submit pattern as warehouseFiles above.
  const [ticketAttachmentFile, setTicketAttachmentFile] = useState(null);

  // Just holds the picked file for later — actual upload happens at submit
  // time in handleNewEnquirySubmit, so cancelling the form uploads nothing.
  const handleWarehouseFileSelect = (field, file) => {
    setWarehouseFiles(prev => ({ ...prev, [field]: file }));
  };

  const removeWarehouseFile = (field) => {
    setWarehouseFiles(prev => ({ ...prev, [field]: null }));
    setNewEnquiryData(prev => ({ ...prev, [field]: "" }));
  };

  const uploadWarehouseFile = async (file, field) => {
    const path = `warehouse/${field}_${Date.now()}_${file.name}`;

    const { error: uploadError } = await supabase.storage
      .from("ticket_enquiry")
      .upload(path, file, { contentType: file.type });

    if (uploadError) throw uploadError;

    const { data } = supabase.storage.from("ticket_enquiry").getPublicUrl(path);
    return data.publicUrl;
  };

  // Same held-until-submit pattern as the warehouse attachments above —
  // optional, applies to every ticket regardless of service location.
  const handleTicketAttachmentFileSelect = (file) => {
    setTicketAttachmentFile(file);
  };

  const removeTicketAttachmentFile = () => {
    setTicketAttachmentFile(null);
    setNewEnquiryData((prev) => ({ ...prev, ticketAttachment: "" }));
  };

  const uploadTicketAttachmentFile = async (file) => {
    const path = `ticket_attachment/${Date.now()}_${file.name}`;

    const { error: uploadError } = await supabase.storage
      .from("ticket_enquiry")
      .upload(path, file, { contentType: file.type });

    if (uploadError) throw uploadError;

    const { data } = supabase.storage.from("ticket_enquiry").getPublicUrl(path);
    return data.publicUrl;
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.dropdown-container')) {
        setShowMachineDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const generateSixDigitOTP = () => {
    let result = "";
    for (let i = 0; i < 6; i++) {
      result += Math.floor(Math.random() * 10).toString();
    }
    return result;
  };

  const handleNewEnquiryCompanyChange = (value) => {
    setNewEnquiryData((prev) => {
      const updated = { ...prev, companyName: value };

      if (prev.clientType === "Existing") {
        const match = companyDetails.find(
          (c) => c.company_name && c.company_name.toLowerCase() === value.toLowerCase()
        );

        if (match) {
          updated.gstNo = match.gst_number || "";
          updated.gstAddress = match.billing_address || "";
          updated.clientState = match.state || "";
        }
        // Service CRM of the company (blank when the client master has none).
        updated.crmName = match ? normCrm(match.service_crm_name) : "";
      }
      return updated;
    });
  };

  const userName = localStorage.getItem("currentUsername");

  const isValidVideoCallTime = (timeStr) => {
    if (!timeStr) return false;
    const [hoursStr, minutesStr] = timeStr.split(":");
    const hours = parseInt(hoursStr, 10);
    const minutes = parseInt(minutesStr, 10);
    if (isNaN(hours) || isNaN(minutes)) return false;
    const totalMinutes = hours * 60 + minutes;
    const startMinutes = 9 * 60 + 30; // 9:30 AM = 570 mins
    const endMinutes = 19 * 60 + 30;   // 7:30 PM = 1170 mins
    return totalMinutes >= startMinutes && totalMinutes <= endMinutes;
  };

  const handleNewEnquirySubmit = async (e) => {
    e.preventDefault();

    if (!newEnquiryData.clientName) {
      toast({ title: "Validation Error", description: "Client Name is required", variant: "destructive" });
      return;
    }
    if (!newEnquiryData.phoneNumber) {
      toast({ title: "Validation Error", description: "Phone Number is required", variant: "destructive" });
      return;
    }
    if (newEnquiryData.enquiryType.length === 0) {
      toast({ title: "Validation Error", description: "Enquiry Type is required", variant: "destructive" });
      return;
    }
    if (!newEnquiryData.videoCall) {
      toast({ title: "Validation Error", description: "Video-Call is required", variant: "destructive" });
      return;
    }
    if (newEnquiryData.videoCall === "Yes") {
      // A legacy ticket (time only, no date) may be re-saved without picking a date-time.
      const legacyTimeOnly = isEditMode && !newEnquiryData.videoCallTime && /^\d{1,2}:\d{2}$/.test(String(editingTicket?.videoCallTime || "").trim());
      if (!newEnquiryData.videoCallTime && !legacyTimeOnly) {
        toast({ title: "Validation Error", description: "Video-Call Date & Time is required", variant: "destructive" });
        return;
      }
      if (newEnquiryData.videoCallTime && !isValidVideoCallTime(newEnquiryData.videoCallTime.split("T")[1])) {
        toast({ title: "Validation Error", description: "Video Call time must be between 9:30 AM and 7:30 PM.", variant: "destructive" });
        return;
      }
      if (!newEnquiryData.engineerAssign) {
        toast({ title: "Validation Error", description: "Engineer-Assigned is required", variant: "destructive" });
        return;
      }
      const sitePhone = (newEnquiryData.sitePersonNumber || "").trim();
      if (sitePhone && !/^\d{10}$/.test(sitePhone)) {
        toast({ title: "Validation Error", description: "Site-Person Number must be 10 digits", variant: "destructive" });
        return;
      }
    }
    if (!newEnquiryData.callType) {
      toast({ title: "Validation Error", description: "Call Type is required", variant: "destructive" });
      return;
    }
    if (!newEnquiryData.sourceOfEnquiry) {
      toast({ title: "Validation Error", description: "Source of Enquiry is required", variant: "destructive" });
      return;
    }
    if (!newEnquiryData.enquiryReceiverName) {
      toast({ title: "Validation Error", description: "Enquiry Receiver Name is required", variant: "destructive" });
      return;
    }
    if (!newEnquiryData.serviceLocation) {
      toast({ title: "Validation Error", description: "Service Location is required", variant: "destructive" });
      return;
    }
    if (!newEnquiryData.companyName || !newEnquiryData.companyName.trim()) {
      toast({ title: "Validation Error", description: "Company Name is required", variant: "destructive" });
      return;
    }
    if (newEnquiryData.clientType === "New" && !newEnquiryData.clientState) {
      toast({ title: "Validation Error", description: "State is required for a New client", variant: "destructive" });
      return;
    }
    if (!newEnquiryData.siteAddress || !newEnquiryData.siteAddress.trim()) {
      toast({ title: "Validation Error", description: "Site Address is required", variant: "destructive" });
      return;
    }
    if (newFormSelectedMachines.length === 0) {
      toast({ title: "Validation Error", description: "Machine Name is required", variant: "destructive" });
      return;
    }
    if (!newEnquiryData.mentionIssue || !newEnquiryData.mentionIssue.trim()) {
      toast({ title: "Validation Error", description: "Mention Issue is required", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);
    const isLocWarehouse = newEnquiryData.serviceLocation?.trim() === "Warehouse";
    const isVideoCall = newEnquiryData.videoCall === "Yes";
    // One text value: "YYYY-MM-DDTHH:MM" (local), or the bare time for a legacy ticket.
    const videoCallTimeValue = !isVideoCall
      ? ""
      : newEnquiryData.videoCallTime || (isEditMode ? String(editingTicket?.videoCallTime || "").trim() : "");

    try {
      let challanCopyUrl = newEnquiryData.challanCopy || "";
      let machinePhotoUrl = newEnquiryData.machinePhoto || "";

      if (isLocWarehouse) {
        if (warehouseFiles.challanCopy) {
          challanCopyUrl = await uploadWarehouseFile(warehouseFiles.challanCopy, "challanCopy");
        }
        if (warehouseFiles.machinePhoto) {
          machinePhotoUrl = await uploadWarehouseFile(warehouseFiles.machinePhoto, "machinePhoto");
        }
      } else {
        challanCopyUrl = "";
        machinePhotoUrl = "";
      }

      // Optional, regardless of service location — unlike the warehouse
      // attachments above.
      let ticketAttachmentUrl = newEnquiryData.ticketAttachment || "";
      if (ticketAttachmentFile) {
        ticketAttachmentUrl = await uploadTicketAttachmentFile(ticketAttachmentFile);
      }

      if (isEditMode && editingTicket) {
        const updatePayload = {
          source_of_enquiry: newEnquiryData.sourceOfEnquiry || "",
          call_type: newEnquiryData.callType || "",
          enquiry_receiver_name: newEnquiryData.enquiryReceiverName || "",
          client_type: newEnquiryData.clientType || "",
          company_name: newEnquiryData.companyName || "",
          client_name: newEnquiryData.clientName || "",
          phone_number: newEnquiryData.phoneNumber || "",
          site_address: newEnquiryData.siteAddress || "",
          gst_no: newEnquiryData.gstNo || "",
          gst_address: newEnquiryData.gstAddress || "",
          client_state: newEnquiryData.clientState || null,
          machine_name: newFormSelectedMachines.join(", "),
          enquiry_type: newEnquiryData.enquiryType,
          mention_issue: newEnquiryData.mentionIssue || "",
          service_location: newEnquiryData.serviceLocation || "",
          challan_copy: challanCopyUrl,
          machine_photo: machinePhotoUrl,
          video_call: newEnquiryData.videoCall || "",
          video_call_time: videoCallTimeValue,
          site_person_name: isVideoCall ? (newEnquiryData.sitePersonName || "").trim() : "",
          site_person_number: isVideoCall ? (newEnquiryData.sitePersonNumber || "").trim() : "",
          engineer_assign: newEnquiryData.engineerAssign || "",
          ticket_attachment: ticketAttachmentUrl,
          remarks: newEnquiryData.remarks || "",
          // An Existing client takes its company CRM; an admin may set it for this ticket.
          // Everyone else leaves a New client's CRM as it is.
          ...(isAdmin || newEnquiryData.clientType === "Existing" ? { crm_name: newEnquiryData.crmName || null } : {}),
          updated_at: new Date().toISOString(),
          updated_by: userName || null,
        };

        // Two requests at the same time: the ticket, and (admin, New service client only) the
        // client master's Service CRM / Sales CRM.
        const syncMaster = canEditSalesCrm
          ? supabase.rpc("sss_set_new_client_crms", {
              p_company: newEnquiryData.companyName,
              p_service_crm: newEnquiryData.crmName || null,
              p_sales_crm: salesCrmPick,
            })
          : Promise.resolve({ error: null });
        const [{ error }, { error: masterError }] = await Promise.all([
          supabase
            .from("sss_tickets")
            .update(updatePayload)
            .eq("ticket_id", editingTicket.ticketId),
          syncMaster,
        ]);

        const failure = error || masterError;
        const result = failure ? { success: false, error: failure.message } : { success: true };

        if (result.success) {
          toast({
            title: "Success",
            description: `Enquiry updated successfully for Ticket ID: ${editingTicket.ticketId}`,
          });
          onClose();
          onSaved();
        } else {
          throw new Error(result.error || "Failed to update enquiry");
        }
      } else {
        const submittedAt = new Date();
        const warrantyCheckPlanned = await computeStagePlanned("warrantyCheck", {
          ticketSubmittedAt: submittedAt,
        });
        // Only generate an OTP when Video-Call is "Yes" — also doubles as
        // the "Service Reference" sent to the client in the video-call
        // WhatsApp notification below.
        const videoCallOtp = newEnquiryData.videoCall === "Yes" ? generateSixDigitOTP() : "";

        const insertPayload = {
          source_of_enquiry: newEnquiryData.sourceOfEnquiry || "",
          call_type: newEnquiryData.callType || "",
          enquiry_receiver_name: newEnquiryData.enquiryReceiverName || "",
          client_type: newEnquiryData.clientType || "",
          company_name: newEnquiryData.companyName || "",
          client_name: newEnquiryData.clientName || "",
          phone_number: newEnquiryData.phoneNumber || "",
          site_address: newEnquiryData.siteAddress || "",
          gst_no: newEnquiryData.gstNo || "",
          gst_address: newEnquiryData.gstAddress || "",
          client_state: newEnquiryData.clientState || null,
          machine_name: newFormSelectedMachines.join(", "),
          enquiry_type: newEnquiryData.enquiryType,
          mention_issue: newEnquiryData.mentionIssue || "",
          service_location: newEnquiryData.serviceLocation || "",
          challan_copy: challanCopyUrl,
          machine_photo: machinePhotoUrl,
          video_call: newEnquiryData.videoCall || "",
          video_call_time: videoCallTimeValue,
          site_person_name: isVideoCall ? (newEnquiryData.sitePersonName || "").trim() : "",
          site_person_number: isVideoCall ? (newEnquiryData.sitePersonNumber || "").trim() : "",
          engineer_assign: newEnquiryData.engineerAssign || "",
          ticket_attachment: ticketAttachmentUrl,
          remarks: newEnquiryData.remarks || "",
          otp: videoCallOtp,
          // Existing client: the company CRM. New client: empty; the DB trigger then assigns the
          // CRMs in turn and adds the client to the client master (migrations 0104, 0106).
          crm_name: newEnquiryData.clientType === "Existing" ? newEnquiryData.crmName || null : null,
          updated_by: userName || null,
          // Stamps this ticket ready for the next stage (Warranty-Check):
          // this row's own submit-time timestamp + tat_config['Warranty-Check'].
          // See stagePlanning.js.
          warranty_check_planned: warrantyCheckPlanned,
        };

        const { data: inserted, error } = await supabase
          .from("sss_tickets")
          .insert(insertPayload)
          .select("ticket_id, crm_name")
          .single();

        const result = error
          ? { success: false, error: error.message }
          : { success: true, ticketId: inserted.ticket_id, crmName: inserted.crm_name };

        if (result.success) {
          toast({
            title: "Success",
            description: `Enquiry created successfully with Ticket ID: ${result.ticketId}${result.crmName ? ` (CRM: ${result.crmName})` : ""}`,
          });

          // Fire-and-forget: a WhatsApp failure should never block ticket
          // creation, which has already succeeded at this point.
          //
          // When Video-Call = "Yes", the "registered" + "video-call-
          // scheduled" client messages must land in that order — a race
          // between two separate requests here previously let Meta deliver
          // them out of order. So in that case skip the standalone
          // "registered" call entirely and let the video-call notification
          // below send both, in order, itself (see the Edge Function).
          if (newEnquiryData.videoCall !== "Yes") {
            sendServiceRequestRegisteredNotification({
              phoneNumber: newEnquiryData.phoneNumber,
              clientName: newEnquiryData.clientName,
              companyName: newEnquiryData.companyName || newEnquiryData.clientName,
              ticketId: result.ticketId,
              category: enquiryTypeText(newEnquiryData.enquiryType),
              issue: newEnquiryData.mentionIssue,
            }).then(({ success, error }) => {
              if (!success) {
                toast({
                  title: "WhatsApp notification not sent",
                  description: error || "Ticket was created, but the WhatsApp message could not be sent.",
                  variant: "destructive",
                });
              }
            });
          }

          // Additionally notify the client + assigned engineer over WhatsApp
          // when a video call was scheduled on this ticket.
          if (newEnquiryData.videoCall === "Yes") {
            sendVideoCallScheduledNotifications({
              clientPhoneNumber: newEnquiryData.phoneNumber,
              clientName: newEnquiryData.clientName,
              companyName: newEnquiryData.companyName || newEnquiryData.clientName,
              category: enquiryTypeText(newEnquiryData.enquiryType),
              ticketId: result.ticketId,
              issue: newEnquiryData.mentionIssue,
              engineerName: newEnquiryData.engineerAssign,
              dateStr: formatDate(newEnquiryData.videoCallTime.split("T")[0] || submittedAt),
              timeStr: formatTime12hr(newEnquiryData.videoCallTime.split("T")[1] || ""),
              otp: videoCallOtp,
            }).then(({ success, error, engineerNotified, engineerError }) => {
              if (!success) {
                toast({
                  title: "Video-call WhatsApp notification not sent",
                  description: error || "Ticket was created, but the client could not be notified over WhatsApp.",
                  variant: "destructive",
                });
              }
              if (!engineerNotified) {
                toast({
                  title: "Engineer not notified over WhatsApp",
                  description: engineerError || `No WhatsApp number on file for ${newEnquiryData.engineerAssign}.`,
                  variant: "destructive",
                });
              }
            });
          }

          onClose();
          onSaved();
        } else {
          throw new Error(result.error || "Failed to create enquiry");
        }
      }
    } catch (error) {
      console.error("Error saving enquiry:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to save enquiry",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
      <Modal
        isOpen
        onClose={onClose}
        title={
          <div className="flex items-center space-x-2">
            <ClipboardList className="w-5 h-5 text-brand-600" />
            <span>{isEditMode ? `Edit Enquiry: ${editingTicket?.ticketId}` : "New Enquiry"}</span>
          </div>
        }
        size="4xl"
        className="rounded-lg max-h-[90vh] overflow-y-auto"
      >
        <form
          onSubmit={handleNewEnquirySubmit}
          className="space-y-6 max-h-[70vh] overflow-y-auto p-2"
        >
          <Card className="border-0 shadow-sm">
            <CardHeader className="bg-gray-50 px-4 py-3">
              <CardTitle className="text-sm font-medium flex items-center bg-transparent border-0 shadow-none text-gray-800">
                Client Details
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label htmlFor="tk-clientType" className="text-sm">Client Type *</Label>
                <Select
                  onValueChange={(value) => {
                    setNewEnquiryData(prev => ({
                      ...prev,
                      clientType: value,
                      companyName: value === "New" ? "" : prev.companyName,
                      gstNo: value === "New" ? "" : prev.gstNo,
                      gstAddress: value === "New" ? "" : prev.gstAddress,
                      clientState: value === "New" ? "" : prev.clientState,
                      crmName: value === "New" && !isEditMode ? "" : prev.crmName
                    }));
                  }}
                  value={newEnquiryData.clientType}
                >
                  <SelectTrigger id="tk-clientType">
                    <SelectValue placeholder="Select Client Type" />
                  </SelectTrigger>
                  <SelectContent className="bg-white border border-gray-300 rounded-md shadow-lg">
                    <SelectItem value="New">New</SelectItem>
                    <SelectItem value="Existing">Existing</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="tk-company" className="text-sm">Company Name *</Label>
                {newEnquiryData.clientType === "Existing" ? (
                  <div className="relative">
                    <Input id="tk-company"
                      value={newEnquiryData.companyName || ""}
                      onChange={(e) => handleNewEnquiryCompanyChange(e.target.value)}
                      placeholder="Type to search or select company name"
                      list="new-company-suggestions"
                      required
                    />
                    <datalist id="new-company-suggestions">
                      {companyNames.map((name) => (
                        <option key={name} value={name} />
                      ))}
                    </datalist>
                  </div>
                ) : (
                  <Input id="tk-company"
                    value={newEnquiryData.companyName || ""}
                    onChange={(e) => setNewEnquiryData(prev => ({ ...prev, companyName: e.target.value }))}
                    placeholder="Enter company name"
                    required
                  />
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="tk-clientName" className="text-sm">Client Name *</Label>
                <Input id="tk-clientName"
                  value={newEnquiryData.clientName || ""}
                  onChange={(e) => setNewEnquiryData(prev => ({ ...prev, clientName: e.target.value }))}
                  placeholder="Enter client name"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="tk-phone" className="text-sm">Phone Number *</Label>
                <Input id="tk-phone"
                  value={newEnquiryData.phoneNumber || ""}
                  onChange={(e) => setNewEnquiryData(prev => ({ ...prev, phoneNumber: e.target.value }))}
                  placeholder="Enter phone number"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="tk-crmName" className="text-sm">CRM</Label>
                {canEditCrms ? (
                  <Select
                    onValueChange={(value) => setNewEnquiryData((prev) => ({ ...prev, crmName: value }))}
                    value={newEnquiryData.crmName || undefined}
                  >
                    <SelectTrigger id="tk-crmName">
                      <SelectValue placeholder="Select CRM" />
                    </SelectTrigger>
                    <SelectContent className="bg-white border border-gray-300 rounded-md shadow-lg">
                      {serviceCrmChoices.map((name) => (
                        <SelectItem key={name} value={name}>{name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input id="tk-crmName"
                    value={
                      newEnquiryData.crmName ||
                      (newEnquiryData.clientType === "New" && !isEditMode ? "Auto-assigned on save" : "")
                    }
                    readOnly
                    tabIndex={-1}
                    placeholder={newEnquiryData.clientType === "Existing" ? "Fills from the selected company" : "-"}
                    className="bg-gray-100"
                  />
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="tk-salesCrm" className="text-sm">Sales CRM</Label>
                {canEditSalesCrm ? (
                  <Select onValueChange={setSalesCrmPick} value={salesCrm || undefined}>
                    <SelectTrigger id="tk-salesCrm">
                      <SelectValue placeholder="Select Sales CRM" />
                    </SelectTrigger>
                    <SelectContent className="bg-white border border-gray-300 rounded-md shadow-lg">
                      {salesCrmChoices.map((name) => (
                        <SelectItem key={name} value={name}>{name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input id="tk-salesCrm"
                    value={salesCrm}
                    readOnly
                    tabIndex={-1}
                    placeholder={newEnquiryData.clientType === "Existing" ? "Fills from the selected company" : "-"}
                    className="bg-gray-100"
                  />
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-sm">
            <CardHeader className="bg-gray-50 px-4 py-3">
              <CardTitle className="text-sm font-medium flex items-center bg-transparent border-0 shadow-none text-gray-800">
                Enquiry Information
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Row 1: Call Type, Source of Enquiry, Enquiry Receiver Name */}
              <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <Label htmlFor="tk-callType" className="text-sm">Call Type *</Label>
                  <Select
                    onValueChange={(value) => setNewEnquiryData(prev => ({ ...prev, callType: value }))}
                    value={newEnquiryData.callType}
                  >
                    <SelectTrigger id="tk-callType">
                      <SelectValue placeholder="Select Call Type" />
                    </SelectTrigger>
                    <SelectContent className="bg-white border border-gray-300 rounded-md shadow-lg">
                      {(masterData[0]?.["Call type"] || [])
                        .filter(Boolean)
                        .map((option) => (
                          <SelectItem key={option} value={option}>
                            {option}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="tk-source" className="text-sm">Source of Enquiry *</Label>
                  <Select
                    onValueChange={(value) => setNewEnquiryData(prev => ({ ...prev, sourceOfEnquiry: value }))}
                    value={newEnquiryData.sourceOfEnquiry || undefined}
                  >
                    <SelectTrigger id="tk-source">
                      <SelectValue placeholder="Select source" />
                    </SelectTrigger>
                    <SelectContent className="bg-white border border-gray-300 rounded-md shadow-lg">
                      {[...new Set(masterData[0]?.["Source of enquiry"] || [])]
                        .filter(Boolean)
                        .map((option) => (
                          <SelectItem key={option} value={option}>
                            {option}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="tk-receiver" className="text-sm">Enquiry Receiver Name *</Label>
                  <Select
                    onValueChange={(value) => setNewEnquiryData(prev => ({ ...prev, enquiryReceiverName: value }))}
                    value={newEnquiryData.enquiryReceiverName || undefined}
                  >
                    <SelectTrigger id="tk-receiver">
                      <SelectValue placeholder="Select receiver name" />
                    </SelectTrigger>
                    <SelectContent className="bg-white border border-gray-300 rounded-md shadow-lg">
                      {[...new Set(masterData[0]?.["Enquiry Receiver Name"] || [])]
                        .filter(Boolean)
                        .map((option) => (
                          <SelectItem key={option} value={option}>
                            {option}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Row 2: Enquiry Type (multi-select) */}
              <div className="md:col-span-2 grid grid-cols-1 gap-4">
                <div className="space-y-1">
                  <Label htmlFor="tk-enquiryType" className="text-sm">Enquiry Type *</Label>
                  <MultiSelect
                    options={[...new Set(masterData[0]?.["Enquiry Type"] || [])].filter(Boolean)}
                    value={newEnquiryData.enquiryType}
                    onChange={(value) => setNewEnquiryData((prev) => ({ ...prev, enquiryType: value }))}
                    placeholder="Select Enquiry Type(s)"
                  />
                </div>
              </div>

              <div className={`md:col-span-2 grid grid-cols-1 ${newEnquiryData.videoCall === "Yes" ? "md:grid-cols-6" : "md:grid-cols-2"} gap-4`}>
                <div className={`space-y-1${newEnquiryData.videoCall === "Yes" ? " md:col-span-2" : ""}`}>
                  <Label htmlFor="tk-videoCall" className="text-sm">Video-Call *</Label>
                  <Select
                    value={newEnquiryData.videoCall || ""}
                    onValueChange={(value) => setNewEnquiryData(prev => ({ ...prev, videoCall: value }))}
                  >
                    <SelectTrigger id="tk-videoCall">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent className="bg-white border border-gray-300 rounded-md shadow-lg">
                      <SelectItem value="Yes">Yes</SelectItem>
                      <SelectItem value="No">No</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {newEnquiryData.videoCall === "Yes" && (
                  <>
                    <div className="space-y-1 animate-in fade-in duration-300 md:col-span-2">
                      <Label htmlFor="tk-videoCallTime" className="text-sm">Video-Call Time (9:30 AM-7:30 PM)*</Label>
                      <Input id="tk-videoCallTime"
                        type="datetime-local"
                        value={newEnquiryData.videoCallTime || ""}
                        onChange={(e) => setNewEnquiryData(prev => ({ ...prev, videoCallTime: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-1 animate-in fade-in duration-300 md:col-span-2">
                      <Label htmlFor="tk-engineer" className="text-sm">Engineer-Assigned *</Label>
                      <Select
                        onValueChange={(value) => setNewEnquiryData(prev => ({ ...prev, engineerAssign: value }))}
                        value={newEnquiryData.engineerAssign || ""}
                      >
                        <SelectTrigger id="tk-engineer">
                          <SelectValue placeholder="Select Engineer" />
                        </SelectTrigger>
                        <SelectContent className="bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-y-auto">
                          {(masterData[0]?.["Engineer Assign Name"] || [])
                            .filter(Boolean)
                            .map((name) => (
                              <SelectItem key={name} value={name}>
                                {name}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1 animate-in fade-in duration-300 md:col-span-3">
                      <Label htmlFor="tk-sitePersonName" className="text-sm">Site-Person Name</Label>
                      <Input id="tk-sitePersonName"
                        value={newEnquiryData.sitePersonName || ""}
                        onChange={(e) => setNewEnquiryData(prev => ({ ...prev, sitePersonName: e.target.value }))}
                        placeholder="Enter site person name"
                      />
                    </div>
                    <div className="space-y-1 animate-in fade-in duration-300 md:col-span-3">
                      <Label htmlFor="tk-sitePersonNumber" className="text-sm">Site-Person Number</Label>
                      <Input id="tk-sitePersonNumber"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={newEnquiryData.sitePersonNumber || ""}
                        onChange={(e) => setNewEnquiryData(prev => ({ ...prev, sitePersonNumber: e.target.value.replace(/\D/g, "").slice(0, 10) }))}
                        placeholder="Enter 10-digit number"
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="tk-gstNo" className="text-sm">GST No.</Label>
                <Input id="tk-gstNo"
                  value={newEnquiryData.gstNo || ""}
                  onChange={(e) => setNewEnquiryData(prev => ({ ...prev, gstNo: e.target.value }))}
                  placeholder="Enter GST No."
                  disabled={newEnquiryData.clientType === "Existing" && newEnquiryData.companyName !== ""}
                  className={newEnquiryData.clientType === "Existing" && newEnquiryData.companyName !== "" ? "bg-gray-100" : ""}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="tk-gstAddress" className="text-sm">GST Address</Label>
                <Input id="tk-gstAddress"
                  value={newEnquiryData.gstAddress || ""}
                  onChange={(e) => setNewEnquiryData(prev => ({ ...prev, gstAddress: e.target.value }))}
                  placeholder="Enter GST Address"
                  disabled={newEnquiryData.clientType === "Existing" && newEnquiryData.companyName !== ""}
                  className={newEnquiryData.clientType === "Existing" && newEnquiryData.companyName !== "" ? "bg-gray-100" : ""}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="tk-clientState" className="text-sm">State{newEnquiryData.clientType === "New" ? " *" : ""}</Label>
                <Select
                  onValueChange={(value) => setNewEnquiryData(prev => ({ ...prev, clientState: value }))}
                  value={newEnquiryData.clientState || undefined}
                >
                  <SelectTrigger id="tk-clientState">
                    <SelectValue placeholder="Select State" />
                  </SelectTrigger>
                  <SelectContent className="bg-white border border-gray-300 rounded-md shadow-lg">
                    {STATE_NAMES.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="tk-site" className="text-sm">Site Address *</Label>
                <Input id="tk-site"
                  value={newEnquiryData.siteAddress || ""}
                  onChange={(e) => setNewEnquiryData(prev => ({ ...prev, siteAddress: e.target.value }))}
                  placeholder="Enter Site Address"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="tk-location" className="text-sm">Service Location *</Label>
                <Select
                  onValueChange={(value) => setNewEnquiryData(prev => ({ ...prev, serviceLocation: value }))}
                  value={newEnquiryData.serviceLocation}
                >
                  <SelectTrigger id="tk-location">
                    <SelectValue placeholder="Select Service Location" />
                  </SelectTrigger>
                  <SelectContent className="bg-white border border-gray-300 rounded-md shadow-lg">
                    {[...new Set(masterData[0]?.["Service Location"] || [])]
                      .filter(Boolean)
                      .map((option) => (
                        <SelectItem key={option} value={option}>
                          {option}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>



              {newEnquiryData.serviceLocation?.trim() === "Warehouse" && (
                <div className="md:col-span-2 border border-brand-100 rounded-lg p-4 bg-brand-50/20 space-y-4">
                  <h4 className="text-sm font-semibold text-brand-800 border-b border-brand-100 pb-2">
                    Warehouse Service Details
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Challan Copy File Input */}
                    <div className="space-y-1">
                      <Label htmlFor="tk-challan" className="text-sm">Challan Copy</Label>
                      {warehouseFiles.challanCopy ? (
                        <div className="flex items-center justify-between border border-brand-200 rounded-md p-2 bg-brand-50 text-brand-800 text-sm">
                          <span className="truncate max-w-[200px]" title={warehouseFiles.challanCopy.name}>
                            {warehouseFiles.challanCopy.name}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() => removeWarehouseFile("challanCopy")}
                            className="text-red-500 hover:text-red-700 h-8 px-2 py-1 text-xs font-semibold hover:bg-red-50"
                          >
                            Remove
                          </Button>
                        </div>
                      ) : newEnquiryData.challanCopy ? (
                        <div className="flex items-center justify-between border border-emerald-200 rounded-md p-2 bg-emerald-50 text-emerald-800 text-sm">
                          <a href={newEnquiryData.challanCopy} target="_blank" rel="noopener noreferrer" className="font-semibold underline truncate max-w-[200px]">
                            View Challan Copy
                          </a>
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() => removeWarehouseFile("challanCopy")}
                            className="text-red-500 hover:text-red-700 h-8 px-2 py-1 text-xs font-semibold hover:bg-red-50"
                          >
                            Remove
                          </Button>
                        </div>
                      ) : (
                        <Input id="tk-challan"
                          type="file"
                          onChange={(e) => {
                            if (e.target.files?.[0]) {
                              handleWarehouseFileSelect("challanCopy", e.target.files[0]);
                            }
                          }}
                        />
                      )}
                    </div>

                    {/* Machine Photo File Input */}
                    <div className="space-y-1">
                      <Label htmlFor="tk-photo" className="text-sm">Machine Photo</Label>
                      {warehouseFiles.machinePhoto ? (
                        <div className="flex items-center justify-between border border-brand-200 rounded-md p-2 bg-brand-50 text-brand-800 text-sm">
                          <span className="truncate max-w-[200px]" title={warehouseFiles.machinePhoto.name}>
                            {warehouseFiles.machinePhoto.name}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() => removeWarehouseFile("machinePhoto")}
                            className="text-red-500 hover:text-red-700 h-8 px-2 py-1 text-xs font-semibold hover:bg-red-50"
                          >
                            Remove
                          </Button>
                        </div>
                      ) : newEnquiryData.machinePhoto ? (
                        <div className="flex items-center justify-between border border-emerald-200 rounded-md p-2 bg-emerald-50 text-emerald-800 text-sm">
                          <a href={newEnquiryData.machinePhoto} target="_blank" rel="noopener noreferrer" className="font-semibold underline truncate max-w-[200px]">
                            View Machine Photo
                          </a>
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() => removeWarehouseFile("machinePhoto")}
                            className="text-red-500 hover:text-red-700 h-8 px-2 py-1 text-xs font-semibold hover:bg-red-50"
                          >
                            Remove
                          </Button>
                        </div>
                      ) : (
                        <Input id="tk-photo"
                          type="file"
                          onChange={(e) => {
                            if (e.target.files?.[0]) {
                              handleWarehouseFileSelect("machinePhoto", e.target.files[0]);
                            }
                          }}
                        />
                      )}
                    </div>
                  </div>
                </div>
              )}


              <div className="space-y-1 md:col-span-2 relative">
                <Label htmlFor="tk-machine" className="text-sm">Machine Name *</Label>
                <div className="relative dropdown-container">
                  <button id="tk-machine"
                    type="button"
                    onClick={() => {
                      setShowMachineDropdown(!showMachineDropdown);
                    }}
                    className="flex h-10 w-full items-center justify-between rounded-md border border-gray-200 bg-white px-3 py-2 text-sm shadow-sm placeholder:text-gray-500 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span className="text-gray-500">Select machine(s)</span>
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-4 w-4 opacity-50"
                    >
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </button>

                  {showMachineDropdown && (
                    <div className="absolute left-0 right-0 z-50 mt-1 max-h-60 overflow-y-auto rounded-md border border-gray-200 bg-white p-1 shadow-lg">
                      <div className="px-2 py-1 sticky top-0 bg-white z-10">
                        <Input
                          placeholder="Search machine..."
                          value={machineSearchQuery}
                          onChange={(e) => setMachineSearchQuery(e.target.value)}
                          className="h-8 text-xs border-gray-200"
                        />
                      </div>
                      <div className="mt-1">
                        {[...new Set(masterData[0]?.["Machine Name"] || [])]
                          .filter(Boolean)
                          .filter(option =>
                            option.toLowerCase().includes(machineSearchQuery.toLowerCase())
                          )
                          .map((option) => (
                            <button
                              key={option}
                              type="button"
                              disabled={newFormSelectedMachines.includes(option)}
                              onClick={() => {
                                if (!newFormSelectedMachines.includes(option)) {
                                  setNewFormSelectedMachines(prev => [...prev, option]);
                                }
                                setMachineSearchQuery("");
                                setShowMachineDropdown(false);
                              }}
                              className="flex w-full items-center rounded-sm px-2 py-1.5 text-sm hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed text-left"
                            >
                              {option}
                            </button>
                          ))}
                        {[...new Set(masterData[0]?.["Machine Name"] || [])]
                          .filter(Boolean)
                          .filter(option =>
                            option.toLowerCase().includes(machineSearchQuery.toLowerCase())
                          ).length === 0 && (
                          <p className="text-xs text-gray-500 text-center py-2">No machine found</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                {newFormSelectedMachines.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {newFormSelectedMachines.map((machine) => (
                      <div
                        key={machine}
                        className="bg-brand-100 text-brand-800 text-xs px-2 py-1 rounded flex items-center"
                      >
                        {machine}
                        <button
                          type="button"
                          onClick={() => {
                            setNewFormSelectedMachines(prev => prev.filter(m => m !== machine));
                          }}
                          className="ml-1 text-brand-600 hover:text-brand-800 font-bold"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1 md:col-span-2">
                <Label htmlFor="tk-issue" className="text-sm">Mention Issue *</Label>
                <Textarea id="tk-issue"
                  value={newEnquiryData.mentionIssue || ""}
                  onChange={(e) => setNewEnquiryData(prev => ({ ...prev, mentionIssue: e.target.value }))}
                  placeholder="Describe the issue"
                  rows={3}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="tk-ticketAttachment" className="text-sm">Ticket-Attachment</Label>
                {ticketAttachmentFile ? (
                  <div className="flex items-center justify-between border border-brand-200 rounded-md p-2 bg-brand-50 text-brand-800 text-sm">
                    <span className="truncate max-w-[200px]" title={ticketAttachmentFile.name}>
                      {ticketAttachmentFile.name}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={removeTicketAttachmentFile}
                      className="text-red-500 hover:text-red-700 h-8 px-2 py-1 text-xs font-semibold hover:bg-red-50"
                    >
                      Remove
                    </Button>
                  </div>
                ) : newEnquiryData.ticketAttachment ? (
                  <div className="flex items-center justify-between border border-emerald-200 rounded-md p-2 bg-emerald-50 text-emerald-800 text-sm">
                    <a href={newEnquiryData.ticketAttachment} target="_blank" rel="noopener noreferrer" className="font-semibold underline truncate max-w-[200px]">
                      View Attachment
                    </a>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={removeTicketAttachmentFile}
                      className="text-red-500 hover:text-red-700 h-8 px-2 py-1 text-xs font-semibold hover:bg-red-50"
                    >
                      Remove
                    </Button>
                  </div>
                ) : (
                  <Input id="tk-ticketAttachment"
                    type="file"
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        handleTicketAttachmentFileSelect(e.target.files[0]);
                      }
                    }}
                  />
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="tk-remarks" className="text-sm">Remarks</Label>
                <Input id="tk-remarks"
                  value={newEnquiryData.remarks || ""}
                  onChange={(e) => setNewEnquiryData(prev => ({ ...prev, remarks: e.target.value }))}
                  placeholder="Enter remarks"
                />
              </div>
            </CardContent>
          </Card>
          <div className="flex justify-end space-x-4 pt-6">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting && (
                <Loader2Icon className="animate-spin w-4 h-4 mr-2" />
              )}
              {isEditMode ? "Save Changes" : "Create Enquiry"}
            </Button>
          </div>
        </form>
      </Modal>
  );
}
