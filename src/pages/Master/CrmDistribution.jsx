import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { StatusBadge } from "../../components/shared";
import { useToast } from "../../hooks/use-toast";
import { supabase } from "../../lib/supabase/client";

// Service-Support's own turn / counter columns on the shared rotation tables (migrations 0104-0108).
const SYSTEM = "sss";
const NEXT_COL = SYSTEM === "sss" ? "is_next" : "inbound_is_next";
const COUNT_COL = SYSTEM === "sss" ? "sss_count" : "inbound_count";

const RULES = [
  { table: "sss_crm_rotation", title: "Service CRM", hint: "Takes the Service CRM of each New client, in turn." },
  { table: "sss_sales_crm_rotation", title: "Sales CRM", hint: "Takes the Sales CRM of each New client, in turn." },
];

// CRM Distribution (admin only): who gets the next New client, for the Service CRM and the Sales CRM.
// Setting someone as "Next" moves only this system's turn; the other system keeps its own.
export default function CrmDistribution() {
  const { toast } = useToast();
  const [data, setData] = useState({}); // table -> rows
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null); // "table:crm" being saved

  const load = useCallback(async () => {
    setError(null);
    try {
      const out = {};
      for (const r of RULES) {
        const { data: rows, error: err } = await supabase
          .from(r.table)
          .select(`crm_name, ${NEXT_COL}, ${COUNT_COL}, sort_order`)
          .order("sort_order", { ascending: true });
        if (err) throw err;
        out[r.table] = rows || [];
      }
      setData(out);
    } catch (e) {
      console.error("Error loading CRM distribution:", e);
      setError("Failed to load CRM distribution.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const setNext = async (table, crm) => {
    setBusy(table + ":" + crm);
    const { error: err } = await supabase.rpc("sss_set_next_crm", { p_table: table, p_system: SYSTEM, p_crm: crm });
    setBusy(null);
    if (err) {
      toast({ title: "Error", description: err.message || "Could not change the next CRM", variant: "destructive" });
      return;
    }
    toast({ title: "Updated", description: `${crm} will be assigned next.` });
    load();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> Loading...
      </div>
    );
  }
  if (error) {
    return (
      <div className="space-y-2 py-10 text-center text-sm text-destructive">
        <p>{error}</p>
        <Button variant="outline" size="sm" onClick={load}>Retry</Button>
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {RULES.map((rule) => (
        <Card key={rule.table} className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{rule.title}</CardTitle>
            <p className="text-xs text-muted-foreground">{rule.hint} Round-robin, in the order below.</p>
          </CardHeader>
          <CardContent className="space-y-2">
            {(data[rule.table] || []).map((row, i) => {
              const isNext = !!row[NEXT_COL];
              return (
                <div key={row.crm_name} className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium text-foreground">{i + 1}. {row.crm_name}</p>
                    <p className="text-xs text-muted-foreground">Assigned so far: {row[COUNT_COL] ?? 0}</p>
                  </div>
                  {isNext ? (
                    <StatusBadge tone="success">Next</StatusBadge>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy !== null}
                      onClick={() => setNext(rule.table, row.crm_name)}
                    >
                      {busy === rule.table + ":" + row.crm_name ? "Saving..." : "Set as next"}
                    </Button>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
