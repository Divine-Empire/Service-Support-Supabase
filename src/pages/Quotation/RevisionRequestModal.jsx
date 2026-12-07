import { useState } from "react";
import { Modal } from "../../components/ui/modal";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Textarea } from "../../components/ui/textarea";
import { Label } from "../../components/ui/label";
import { useToast } from "../../hooks/use-toast";
import { supabase } from "../../lib/supabase/client";
import useAuthStore from "../../store/authStore";

// "Quotation Revision Request": two mandatory text fields. raised_by is the logged-in user's full
// name, set here (not typed); raised_at / status / uuid come from the table defaults.
export default function RevisionRequestModal({ onClose, onSaved }) {
  const { toast } = useToast();
  const user = useAuthStore((s) => s.user);
  const [quotationNo, setQuotationNo] = useState("");
  const [requirements, setRequirements] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const no = quotationNo.trim();
    const req = requirements.trim();
    if (!no || !req) {
      toast({ title: "Validation Error", description: "Quotation No and Requirements are required", variant: "destructive" });
      return;
    }
    const raisedBy = String(user?.name || "").trim();
    if (!raisedBy) {
      toast({ title: "Error", description: "Could not find the logged-in user's name. Please log in again.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase
        .from("sss_quotation_change_requests")
        .insert({ quotation_no: no, requirements: req, raised_by: raisedBy });
      if (error) throw error;
      toast({ title: "Revision request raised", description: `Quotation ${no}` });
      onSaved?.();
      onClose();
    } catch (err) {
      console.error("Revision request failed:", err);
      toast({ title: "Error", description: err.message || "Failed to raise the request", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Quotation Revision Request" size="lg">
      <form onSubmit={submit} className="space-y-4 p-4 sm:p-6">
        <div className="space-y-1.5">
          <Label htmlFor="qrr-no">Quotation No *</Label>
          <Input id="qrr-no" value={quotationNo} onChange={(e) => setQuotationNo(e.target.value)} placeholder="Enter quotation no" autoFocus />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="qrr-req">Requirements *</Label>
          <Textarea id="qrr-req" rows={4} value={requirements} onChange={(e) => setRequirements(e.target.value)} placeholder="What needs to change in this quotation?" />
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? "Submitting..." : "Submit"}</Button>
        </div>
      </form>
    </Modal>
  );
}
