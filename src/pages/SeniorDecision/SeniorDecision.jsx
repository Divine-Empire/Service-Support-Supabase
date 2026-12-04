import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Textarea } from "../../components/ui/textarea";
import { Label } from "../../components/ui/label";
import { Loader2Icon, LoaderIcon, CheckCircle2, XCircle, AlertTriangle, FileText } from "lucide-react";
import { supabase } from "../../lib/supabase/client";

// Public page (NOT behind ProtectedRoute): opened from the WhatsApp message "Credit Approval Request" that
// sss-send-followup-senior-approval sends to the senior. The unguessable ?token= is the only key, no login.
// Approve / Reject is stored on the same sss_follow_up row (senior_decision*), through two SECURITY DEFINER
// functions (migration 0095). It only records the answer; it does not block the ticket's movement.
// One decision per link; Reject needs a reason.
export default function SeniorDecision() {
  const token = new URLSearchParams(window.location.search).get("token");
  const [loading, setLoading] = useState(true);
  const [info, setInfo] = useState(null);
  const [error, setError] = useState("");
  const [showReject, setShowReject] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [remarksError, setRemarksError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // "Approved" | "Rejected"

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!token) {
        setError("Missing approval token.");
        setLoading(false);
        return;
      }
      const { data, error: err } = await supabase.rpc("senior_followup_get", { p_token: token });
      if (cancelled) return;
      if (err) setError("Failed to load this approval request. Please try again.");
      else if (!data) setError("This approval link is invalid.");
      else setInfo(data);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const fmt = (value) => {
    if (!value) return "-";
    const d = new Date(value);
    return isNaN(d.getTime()) ? String(value) : d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  };

  const decide = async (decision) => {
    if (decision === "Rejected" && !remarks.trim()) {
      setRemarksError("Please enter a reason for rejection.");
      return;
    }
    setRemarksError("");
    setBusy(true);
    try {
      const { data, error: err } = await supabase.rpc("senior_followup_decide", {
        p_token: token,
        p_decision: decision,
        p_remarks: decision === "Rejected" ? remarks.trim() : null,
      });
      if (err) throw err;
      if (data?.ok) {
        setDone(decision);
      } else if (data?.error === "already_decided") {
        const { data: fresh } = await supabase.rpc("senior_followup_get", { p_token: token });
        if (fresh) setInfo(fresh);
        else setError("This request has already been decided.");
      } else if (data?.error === "remarks_required") {
        setRemarksError("Please enter a reason for rejection.");
      } else {
        setError("This approval link is invalid.");
      }
    } catch (err) {
      console.error("Error saving decision:", err);
      setError("Failed to record your decision. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const wrap = "min-h-screen bg-background flex items-center justify-center p-4";

  if (loading) {
    return (
      <div className={wrap}>
        <LoaderIcon className="animate-spin w-10 h-10 text-primary" aria-label="Loading" />
      </div>
    );
  }

  if (done) {
    return (
      <div className={wrap}>
        <Card className="max-w-md w-full shadow-lg">
          <CardContent className="p-8 text-center space-y-3">
            {done === "Approved" ? <CheckCircle2 className="w-14 h-14 text-success mx-auto" /> : <XCircle className="w-14 h-14 text-destructive mx-auto" />}
            <h2 className="text-xl font-bold text-foreground">Credit {done === "Approved" ? "Approved" : "Rejected"}</h2>
            <p className="text-muted-foreground">
              Thank you. Your decision on ticket <strong>{info?.ticket_id}</strong> has been recorded.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className={wrap}>
        <Card className="max-w-md w-full shadow-lg">
          <CardContent className="p-8 text-center space-y-3">
            <AlertTriangle className="w-14 h-14 text-warning mx-auto" />
            <h2 className="text-xl font-bold text-foreground">Unable to process</h2>
            <p className="text-muted-foreground">{error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (info.decision && info.decision !== "Pending") {
    return (
      <div className={wrap}>
        <Card className="max-w-md w-full shadow-lg">
          <CardContent className="p-8 text-center space-y-3">
            {info.decision === "Approved" ? <CheckCircle2 className="w-14 h-14 text-success mx-auto" /> : <XCircle className="w-14 h-14 text-destructive mx-auto" />}
            <h2 className="text-xl font-bold text-foreground">Already Decided</h2>
            <p className="text-muted-foreground">
              Ticket <strong>{info.ticket_id}</strong> was already <strong>{info.decision.toLowerCase()}</strong> on {fmt(info.decided_at)}.
              {info.remarks && (
                <>
                  <br />
                  Reason: {info.remarks}
                </>
              )}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className={wrap}>
      <Card className="max-w-2xl w-full shadow-lg">
        <CardHeader className="bg-primary rounded-t-lg">
          <CardTitle className="text-primary-foreground">Credit Approval Request</CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <p className="text-sm text-muted-foreground">Please review the details and approve or reject the service on credit.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <Field label="Ticket ID" value={info.ticket_id} />
            <Field label="Company" value={info.company_name} />
            <Field label="Client Name" value={info.client_name} />
            <Field label="Machine Name" value={info.machine_name} />
            <Field label="Credit Days / Payment Term" value={info.payment_term} />
            <Field label="Payment Mode" value={info.payment_mode} />
            <Field label="Quotation No." value={info.quotation_no} />
            <Field label="Quotation Total" value={info.quotation_total != null ? `₹${info.quotation_total}` : "-"} />
          </div>
          <div className="flex flex-wrap gap-3 text-sm">
            {info.quotation_pdf && (
              <a href={info.quotation_pdf} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-blue-600 hover:underline font-medium">
                <FileText className="w-4 h-4" /> Quotation copy
              </a>
            )}
            {info.senior_attachment && (
              <a href={info.senior_attachment} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-blue-600 hover:underline font-medium">
                <FileText className="w-4 h-4" /> Approval attachment
              </a>
            )}
          </div>

          {!showReject ? (
            <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-border">
              <Button onClick={() => decide("Approved")} disabled={busy} className="flex-1 bg-success text-success-foreground hover:bg-success/90">
                {busy ? <Loader2Icon className="animate-spin w-4 h-4 mr-2" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
                Approve
              </Button>
              <Button onClick={() => setShowReject(true)} disabled={busy} variant="outline" className="flex-1 border-destructive/40 text-destructive hover:bg-destructive/10">
                <XCircle className="w-4 h-4 mr-2" />
                Reject
              </Button>
            </div>
          ) : (
            <div className="space-y-3 pt-4 border-t border-border">
              <Label htmlFor="rejectRemarks">Reason for rejection *</Label>
              <Textarea
                id="rejectRemarks"
                rows={3}
                value={remarks}
                aria-invalid={remarksError ? true : undefined}
                onChange={(e) => {
                  setRemarks(e.target.value);
                  if (remarksError) setRemarksError("");
                }}
                placeholder="Please explain why this request is being rejected"
              />
              {remarksError && (
                <p role="alert" className="text-sm text-destructive">
                  {remarksError}
                </p>
              )}
              <div className="flex gap-3">
                <Button onClick={() => decide("Rejected")} disabled={busy} variant="destructive" className="flex-1">
                  {busy && <Loader2Icon className="animate-spin w-4 h-4 mr-2" />}
                  Confirm Rejection
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowReject(false);
                    setRemarksError("");
                  }}
                  disabled={busy}
                  className="flex-1"
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div>
      <p className="text-muted-foreground font-medium">{label}</p>
      <p className="text-foreground">{value || "-"}</p>
    </div>
  );
}
