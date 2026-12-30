import { supabase } from "./supabase/client";

// Service CRM scoping (migration 0104).
// Every sss_tickets row has crm_name (upper-case, or NULL). The CRMs are the rows of
// sss_crm_rotation. A signed-in user whose full name (trimmed, upper-cased) is one of those
// CRMs sees only their own tickets plus tickets with no CRM; everyone else, and every admin, sees all tickets.

export const normCrm = (v) => String(v ?? "").trim().toUpperCase();

let crmNamesPromise = null;

// The CRM names, loaded once per page load.
export function fetchCrmNames() {
  if (!crmNamesPromise) {
    crmNamesPromise = supabase
      .from("sss_crm_rotation")
      .select("crm_name")
      .order("sort_order", { ascending: true })
      .then(({ data, error }) => {
        if (error) throw error;
        return (data || []).map((r) => normCrm(r.crm_name)).filter(Boolean);
      })
      .catch((err) => {
        console.error("Failed to load CRM names:", err);
        crmNamesPromise = null; // try again next time
        return [];
      });
  }
  return crmNamesPromise;
}

// The CRM whose tickets this user is limited to: their own name when it is in the CRM list,
// or null (sees all). Admins are never limited, even when they are a CRM themselves.
export const crmScopeOf = (user, names) => {
  const me = normCrm(user?.name);
  return user?.role !== "admin" && me && names.includes(me) ? me : null;
};

// True when `row` may be shown to the CRM `crm` (null = no scoping).
// Rows with no crmName field (not ticket rows) and rows with a blank CRM are always shown.
export const inCrmScope = (row, crm) => !crm || !row?.crmName || normCrm(row.crmName) === crm;

let salesCrmNamesPromise = null;

// The sales CRM names (sss_sales_crm_rotation, migration 0106), loaded once per page load.
export function fetchSalesCrmNames() {
  if (!salesCrmNamesPromise) {
    salesCrmNamesPromise = supabase
      .from("sss_sales_crm_rotation")
      .select("crm_name")
      .order("sort_order", { ascending: true })
      .then(({ data, error }) => {
        if (error) throw error;
        return (data || []).map((r) => normCrm(r.crm_name)).filter(Boolean);
      })
      .catch((err) => {
        console.error("Failed to load sales CRM names:", err);
        salesCrmNamesPromise = null; // try again next time
        return [];
      });
  }
  return salesCrmNamesPromise;
}
