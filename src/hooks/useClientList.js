import { useState, useEffect, useMemo } from "react";
import { useColumnPrefs } from "./useColumnPrefs";
import { useSessionState } from "./useSessionState";
import { useCrmScope } from "./useCrmScope";
import { inCrmScope } from "../lib/crm";

// The UI half of useStageList for pages whose data is still loaded in the browser
// (one fetch, then Pending / History split in JS). It returns the SAME shape, so a page
// moves to server paging later by swapping this hook for useStageList — the toolbar,
// table and columns do not change.
//
//   const list = useClientList({
//     key: "warehouse",                       // localStorage key for the column choice
//     data: { pending: pendingRows, history: historyRows },
//     loading: fetchLoading, error: loadError, onRetry: fetchData,
//     tabLabels: { pending: "Pending", history: "History" },
//     searchKeys: ["ticketId", "clientName", "companyName", "phoneNumber"],  // or (row) => string
//     filters: [{ key: "priority", label: "Priority", allLabel: "All Priorities",
//                 get: (row) => row.priority, tabs: ["history"] }],   // + optional getAll: (row) => string[]
//     columns: [{ key, label, defaultVisible, fixed, tabs, cell(row, {tab}), text(row), strong }],
//     sort: "reverse",                        // rows arrive oldest-first; show newest first
//   })
//
// Tab counts are the full tab sizes (like the server version), not the filtered size.
export { PAGE_SIZES } from "./useStageList";

const norm = (v) => String(v ?? "").toLowerCase();

// CRM scoping (see lib/crm.js), cached per source array so a re-render does not refilter.
const scopeCache = new WeakMap();
const scopeRows = (rows, crm) => {
  if (!crm || !Array.isArray(rows)) return rows;
  let byCrm = scopeCache.get(rows);
  if (!byCrm) scopeCache.set(rows, (byCrm = {}));
  return (byCrm[crm] ??= rows.filter((r) => inCrmScope(r, crm)));
};
const NO_ROWS = [];

// A filter may set `getAll: (row) => string[]` for multi-valued fields (e.g. enquiry types): a row
// matches when ANY of its values equals the selected value (or is among the selected ones).
const rowValues = (f, row) => (f.getAll ? f.getAll(row) || [] : [f.get(row)]).map((x) => String(x ?? ""));

// A filter with `multi: true` holds an array of selected values ([] = no filter); others hold "all" or a value.
// ISO / Date / dd/mm/yyyy[ hh:mm] -> ms; blank or unparseable sorts last.
const plannedTime = (v) => {
  if (v == null || v === "") return -Infinity;
  if (v instanceof Date) return v.getTime();
  let t = Date.parse(v);
  if (Number.isNaN(t)) {
    const m = String(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2}))?/);
    t = m ? new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)).getTime() : NaN;
  }
  return Number.isNaN(t) ? -Infinity : t;
};

export const emptyFilter = (f) => (f.multi ? [] : "all");
export const isFilterActive = (f, v) => (f.multi ? Array.isArray(v) && v.length > 0 : !!v && v !== "all");

export function useClientList({
  key,
  data: rawData,
  loading: rawLoading = false,
  error = null,
  onRetry,
  tabLabels = { pending: "Pending", history: "History" },
  searchKeys = [],
  filters: filterSpec = [],
  columns = [],
  sort = "reverse",
  sortBy = null, // row field (or fn) holding the stage planned time: newest planned first, blanks last
  defaultPageSize = 20,
  initialTab = Object.keys(rawData)[0],
}) {
  // A CRM user sees only their own tickets (plus tickets with no CRM). Until the CRM list has
  // loaded, every tab is empty and the list shows as loading, so no other CRM rows flash by.
  const { ready: crmReady, crm } = useCrmScope();
  const data = Object.fromEntries(
    Object.entries(rawData).map(([t, rows]) => [t, crmReady ? scopeRows(rows, crm) : NO_ROWS])
  );
  const loading = rawLoading || !crmReady;
  const tabIds = Object.keys(data);
  // Tab, search, filters and page size are remembered for the browser tab (sessionStorage),
  // per user and stage, so a refetch / remount after processing a record keeps them.
  const emptyFilters = () => Object.fromEntries(filterSpec.map((f) => [f.key, emptyFilter(f)]));
  const [tab, setTabState] = useSessionState(key, "tab", initialTab, (v) => tabIds.includes(v));
  const [search, setSearchState] = useSessionState(key, "search", "", (v) => typeof v === "string");
  const [filterValues, setFilterValues] = useSessionState(key, "filters", emptyFilters(), (v) =>
    v && typeof v === "object" && filterSpec.every((f) => (f.multi ? Array.isArray(v[f.key]) : typeof v[f.key] === "string"))
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeState] = useSessionState(key, "pageSize", defaultPageSize, (v) => Number.isInteger(v) && v > 0);

  const resetPage = () => setPage(1);
  const setTab = (t) => { setTabState(t); resetPage(); };
  const setSearch = (v) => { setSearchState(v); resetPage(); };
  const setFilter = (k, v) => { setFilterValues({ ...filterValues, [k]: v }); resetPage(); };
  const setPageSize = (n) => { setPageSizeState(n); resetPage(); };
  const clearAll = () => {
    setSearchState("");
    setFilterValues(emptyFilters());
    resetPage();
  };

  // ── data ────────────────────────────────────────────────────────────────
  const activeFilters = filterSpec.filter((f) => !f.tabs || f.tabs.includes(tab));
  const source = data[tab] || [];

  const filtered = useMemo(() => {
    const q = norm(search).trim();
    const matches = typeof searchKeys === "function"
      ? (row) => searchKeys(row).some((v) => norm(v).includes(q))
      : (row) => searchKeys.some((k) => norm(row[k]).includes(q));
    let rows = source.filter((row) => {
      if (q && !matches(row)) return false;
      for (const f of activeFilters) {
        const v = filterValues[f.key];
        if (f.multi) {
          if (Array.isArray(v) && v.length > 0 && !rowValues(f, row).some((x) => v.includes(x))) return false;
        } else if (v && v !== "all" && !rowValues(f, row).includes(v)) return false;
      }
      return true;
    });
    if (sortBy) {
      const get = typeof sortBy === "function" ? sortBy : (r) => r[sortBy];
      const t = (r) => plannedTime(get(r));
      rows = rows.map((r, i) => [r, i]).sort((x, y) => ((t(y[0]) === t(x[0]) ? 0 : t(y[0]) > t(x[0]) ? 1 : -1)) || (x[1] - y[1])).map((p) => p[0]);
    } else if (typeof sort === "function") rows = [...rows].sort(sort);
    else if (sort === "reverse") rows = [...rows].reverse();
    return rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, search, filterValues, tab, sort, sortBy]);

  const filterOptions = Object.fromEntries(
    filterSpec.map((f) => {
      const all = tabIds.flatMap((t) => (!f.tabs || f.tabs.includes(t) ? data[t] || [] : []));
      return [f.key, Array.from(new Set(all.flatMap((r) => rowValues(f, r)).filter((v) => v !== ""))).sort()];
    })
  );

  // A remembered value that no longer exists in the data (its rows were all processed) would
  // leave a hidden filter on an empty list — drop it once the data has loaded.
  useEffect(() => {
    if (loading || tabIds.every((t) => (data[t] || []).length === 0)) return;
    let changed = false;
    const next = { ...filterValues };
    for (const f of filterSpec) {
      const opts = filterOptions[f.key] || [];
      const v = filterValues[f.key];
      if (f.multi) {
        const kept = (v || []).filter((x) => opts.includes(x));
        if (kept.length !== (v || []).length) { next[f.key] = kept; changed = true; }
      } else if (v && v !== "all" && !opts.includes(v)) {
        next[f.key] = "all";
        changed = true;
      }
    }
    if (changed) setFilterValues(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, loading]);

  const total = filtered.length;
  const totalPages = Math.max(Math.ceil(total / pageSize), 1);
  // Keep the page in range if the data shrank underneath us (e.g. after a submit).
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);

  // ── columns ─────────────────────────────────────────────────────────────
  // Visible-column choice is remembered per user, stage and tab (see useColumnPrefs).
  const { columnPanel, activeColumns } = useColumnPrefs({ stageKey: key, tab, columns });

  const chips = [
    ...(search.trim() ? [{ key: "search", label: `Search: ${search.trim()}`, onRemove: () => setSearch("") }] : []),
    ...activeFilters
      .filter((f) => isFilterActive(f, filterValues[f.key]))
      .map((f) => ({
        key: f.key,
        label: `${f.label}: ${f.multi ? filterValues[f.key].join(", ") : filterValues[f.key]}`,
        onRemove: () => setFilter(f.key, emptyFilter(f)),
      })),
  ];

  const tabs = tabIds.map((id) => ({ id, label: tabLabels[id] ?? id, count: (data[id] || []).length }));

  return {
    tab, setTab, tabs,
    search, setSearch,
    filterSpec: activeFilters, filterValues, setFilter, filterOptions, chips, clearAll,
    page, setPage, pageSize, setPageSize, totalPages, total,
    allFiltered: filtered, // every row matching search/filters, for Export CSV
    rows,
    loading,
    fetching: loading,
    error,
    retry: onRetry,
    columnPanel,
    activeColumns,
  };
}
