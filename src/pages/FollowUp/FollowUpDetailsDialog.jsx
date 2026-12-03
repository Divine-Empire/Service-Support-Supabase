import { useEffect, useState } from "react";
import { Modal } from "../../components/ui/modal";
import { Button } from "../../components/ui/button";
import { supabase } from "../../lib/supabase/client";
import { formatDate } from "../../lib/format";

// Read-only list of every follow-up call logged for one ticket (oldest first).
export default function FollowUpDetailsDialog({ row, onClose }) {
  const [calls, setCalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const ticketId = row?.ticketId;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    supabase
      .from("sss_follow_up")
      .select("id, stage, what_did_customer_say, next_action, next_date_of_call, engineer_assign, last_updated_by, created_at")
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: true })
      .then(({ data, error: err }) => {
        if (cancelled) return;
        if (err) setError(err.message || "Failed to load follow-up history");
        else setCalls(data || []);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ticketId]);

  const title = (
    <span className="block">
      Follow-up Details
      <span className="block text-xs font-normal text-slate-500">
        {[row?.ticketId, row?.companyName].filter(Boolean).join(" · ")}
      </span>
    </span>
  );

  return (
    <Modal isOpen onClose={onClose} title={title} size="lg">
      <div className="space-y-4 max-h-[70vh] overflow-y-auto text-sm">
        <div>
          <span className="text-xs font-semibold text-muted-foreground block mb-2">Follow-up History</span>
          {loading ? (
            <p className="text-xs text-muted-foreground italic" role="status">Loading follow-up history...</p>
          ) : error ? (
            <p className="text-xs text-muted-foreground italic">{error}</p>
          ) : calls.length === 0 ? (
            <p className="text-xs text-muted-foreground italic">No follow-up calls logged yet.</p>
          ) : (
            <div className="space-y-2">
              {calls.map((c, idx) => {
                const by = c.last_updated_by || c.engineer_assign;
                return (
                  <div key={c.id} className="rounded-lg bg-secondary border p-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-semibold text-primary">Follow-up {idx + 1}</span>
                      <span className="text-xs text-muted-foreground">
                        {formatDate(c.created_at)}
                        {by ? ` · ${by}` : ""}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed">{c.what_did_customer_say || "No notes recorded."}</p>
                    {(c.stage || c.next_action || c.next_date_of_call) && (
                      <div className="mt-1.5 pt-1.5 border-t flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                        {c.stage && <span>Status: {c.stage}</span>}
                        {c.next_action && <span>Next Action: {c.next_action}</span>}
                        {c.next_date_of_call && <span>Next Call: {formatDate(c.next_date_of_call)}</span>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      <div className="flex justify-end pt-4">
        <Button type="button" variant="outline" onClick={onClose}>
          Close
        </Button>
      </div>
    </Modal>
  );
}
