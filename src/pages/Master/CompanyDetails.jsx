import { useEffect, useRef, useState } from "react";
import { Eye, Loader2 } from "lucide-react";
import { DataTable, FilterSearch, StatusBadge, filterControlClass } from "../../components/shared";
import { Button } from "../../components/ui/button";
import { Modal } from "../../components/ui/modal";
import { useDebounced } from "../../hooks/useDebounced";
import { useCrmScope } from "../../hooks/useCrmScope";
import { ltoSupabase } from "../../lib/supabase/ltoClient";
import { formatDate } from "../../lib/format";

const PAGE_SIZE = 20;
const CHUNK_PAGES = 5; // 5 pages x 20 rows = 100 rows per request
const CHUNK_SIZE = PAGE_SIZE * CHUNK_PAGES;
const CONTACT_MATCH_LIMIT = 100; // companies matched through a contact person's name / mobile

const DASH = <span className="text-muted-foreground">-</span>;
const CLIENT_TYPES = ["Existing", "New", "Lost"];
const CATEGORIES = ["sales", "service"];
const CATEGORY_LABEL = { sales: "Sales", service: "Service" };
const TYPE_TONE = { Existing: "success", New: "info", Lost: "danger" };

const SELECT_COLS =
  "uuid, company_name, client_type, category, service_crm_name, crm_name, client_name, client_mobile_number, gst_number, state, state_code, billing_address, company_group_name";

// A search term is matched literally: % and _ are LIKE wildcards, `,()` would break or=(...).
const likeTerm = (s) => s.replace(/[\\%_]/g, (m) => `\\${m}`).replace(/[,()"]/g, " ");

const typeBadge = (t) => (t ? <StatusBadge tone={TYPE_TONE[t] || "neutral"}>{t}</StatusBadge> : DASH);

// Client Master (menu name; the file keeps its old name). Open to every user.
// Read-only view of the Lead-To-Order client master (lto_client_master_with_status, with its
// contact persons in lto_client_contacts and their dates in lto_client_contact_events).
// Nothing here can be added, edited or deleted. A Service CRM sees only the companies whose
// Service CRM is them; everyone else sees every company.
// Rows are fetched lazily in chunks of 100 (five 20-row pages): the first chunk loads on open,
// the next one only when the user pages past it.
export default function CompanyDetails() {
  const { ready: crmReady, crm } = useCrmScope();
  const [search, setSearch] = useState("");
  const term = useDebounced(search.trim(), 350);
  const [clientType, setClientType] = useState("all");
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [chunks, setChunks] = useState({}); // chunk index -> rows
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [viewRow, setViewRow] = useState(null);
  const requested = useRef(new Set());
  const generation = useRef(0); // bumps on every new query; late replies of an old one are dropped

  // New search / filter: forget everything and start again from page 1.
  useEffect(() => {
    generation.current += 1;
    requested.current = new Set();
    setChunks({});
    setTotal(0);
    setPage(1);
    setError(null);
    setLoading(true);
  }, [term, clientType, category, crm, crmReady]);

  const chunk = Math.floor((page - 1) / CHUNK_PAGES);

  const loadChunk = async (index, gen) => {
    requested.current.add(index);
    setLoading(true);
    try {
      let q = ltoSupabase
        .from("lto_client_master_with_status")
        .select(SELECT_COLS, { count: "exact" })
        .order("company_name", { ascending: true })
        .order("gst_number", { ascending: true });
      if (crm) q = q.ilike("service_crm_name", crm);
      if (clientType !== "all") q = q.eq("client_type", clientType);
      if (category !== "all") q = q.eq("category", category);
      if (term) {
        const like = `%${likeTerm(term)}%`;
        // Contact persons live in their own table: find the companies whose person matches.
        const { data: people, error: peopleError } = await ltoSupabase
          .from("lto_client_contacts")
          .select("client_id")
          .or(`person_name.ilike."${like}",mobile.ilike."${like}"`)
          .limit(CONTACT_MATCH_LIMIT);
        if (peopleError) throw peopleError;
        const ids = [...new Set((people || []).map((p) => p.client_id).filter(Boolean))];
        const parts = [`company_name.ilike."${like}"`, `gst_number.ilike."${like}"`];
        if (ids.length) parts.push(`uuid.in.(${ids.join(",")})`);
        q = q.or(parts.join(","));
      }
      const from = index * CHUNK_SIZE;
      const { data, error: err, count } = await q.range(from, from + CHUNK_SIZE - 1);
      if (err) throw err;
      if (gen !== generation.current) return;
      setChunks((prev) => ({ ...prev, [index]: data || [] }));
      setTotal(count ?? 0);
    } catch (e) {
      if (gen !== generation.current) return;
      console.error("Error fetching company details:", e);
      requested.current.delete(index);
      setError("Failed to load company details.");
    } finally {
      if (gen === generation.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (!crmReady || requested.current.has(chunk)) return;
    loadChunk(chunk, generation.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chunk, term, clientType, category, crm, crmReady]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const offset = ((page - 1) % CHUNK_PAGES) * PAGE_SIZE;
  const rows = (chunks[chunk] || []).slice(offset, offset + PAGE_SIZE);

  const retry = () => {
    setError(null);
    loadChunk(chunk, generation.current);
  };

  const viewButton = (c) => (
    <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => setViewRow(c)} aria-label={`View ${c.company_name || "company"}`}>
      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
    </Button>
  );

  return (
    <div className="space-y-3">
      {/* Search is 3 parts wide, each filter 1 part; stacks on phones so nothing overflows. */}
      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
        <div className="min-w-0 basis-full sm:grow-[3] sm:basis-0">
          <FilterSearch
            value={search}
            onChange={setSearch}
            placeholder="Search by company, GST, contact person or mobile..."
            className="w-full !min-w-0"
          />
        </div>
        <select
          aria-label="Client Type"
          value={clientType}
          onChange={(e) => setClientType(e.target.value)}
          className={`${filterControlClass} min-w-0 grow basis-0 truncate`}
        >
          <option value="all">All Client Types</option>
          {CLIENT_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className={`${filterControlClass} min-w-0 grow basis-0 truncate`}
        >
          <option value="all">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>
          ))}
        </select>
      </div>
      <DataTable
        headers={[
          "View", "Company Name", "Client Type", "Category", "Service CRM", "Sales CRM", "Primary Contact", "Mobile",
          "GST Number", "State", "State Code", "Billing Address", "Company Group Name",
        ]}
        data={rows}
        loading={loading || !crmReady}
        error={error}
        onRetry={retry}
        minWidth="min-w-[1600px]"
        ariaLabel="Companies"
        emptyTitle="No companies found."
        currentPage={page}
        totalPages={totalPages}
        itemsPerPage={PAGE_SIZE}
        totalResults={total}
        onPageChange={(p) => setPage(Math.min(Math.max(1, p), totalPages))}
        onItemsPerPageChange={() => {}}
        itemsPerPageOptions={[PAGE_SIZE]}
        renderRow={(c) => (
          <tr key={c.uuid} className="transition-colors">
            <td className="px-3.5 py-2.5 align-top">{viewButton(c)}</td>
            <td className="px-3.5 py-2.5 align-top text-sm font-semibold text-foreground">{c.company_name || DASH}</td>
            <td className="whitespace-nowrap px-3.5 py-2.5 align-top text-sm">{typeBadge(c.client_type)}</td>
            <td className="whitespace-nowrap px-3.5 py-2.5 align-top text-sm text-foreground">{CATEGORY_LABEL[c.category] || c.category || DASH}</td>
            <td className="whitespace-nowrap px-3.5 py-2.5 align-top text-sm text-foreground">{c.service_crm_name || DASH}</td>
            <td className="whitespace-nowrap px-3.5 py-2.5 align-top text-sm text-foreground">{c.crm_name || DASH}</td>
            <td className="px-3.5 py-2.5 align-top text-sm text-foreground">{c.client_name || DASH}</td>
            <td className="whitespace-nowrap px-3.5 py-2.5 align-top text-sm text-foreground">{c.client_mobile_number || DASH}</td>
            <td className="whitespace-nowrap px-3.5 py-2.5 align-top text-sm text-foreground">{c.gst_number || DASH}</td>
            <td className="whitespace-nowrap px-3.5 py-2.5 align-top text-sm text-foreground">{c.state || DASH}</td>
            <td className="whitespace-nowrap px-3.5 py-2.5 align-top text-sm text-foreground">{c.state_code || DASH}</td>
            <td className="min-w-[240px] max-w-[320px] px-3.5 py-2.5 align-top text-sm text-foreground">
              <div className="line-clamp-2 break-words" title={c.billing_address || ""}>{c.billing_address || DASH}</div>
            </td>
            <td className="px-3.5 py-2.5 align-top text-sm text-foreground">{c.company_group_name || DASH}</td>
          </tr>
        )}
        renderCard={(c) => (
          <div key={c.uuid} className="rounded-lg border bg-card p-3 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <p className="break-words text-sm font-semibold text-foreground">{c.company_name || DASH}</p>
              {viewButton(c)}
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
              {[
                ["Client Type", typeBadge(c.client_type)],
                ["Category", CATEGORY_LABEL[c.category] || c.category],
                ["Service CRM", c.service_crm_name],
                ["Sales CRM", c.crm_name],
                ["Primary Contact", c.client_name],
                ["Mobile", c.client_mobile_number],
                ["GST Number", c.gst_number],
                ["State", c.state],
              ].map(([label, v]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="break-words text-foreground">{v || DASH}</dd>
                </div>
              ))}
              <div className="col-span-2 min-w-0">
                <dt className="text-muted-foreground">Billing Address</dt>
                <dd className="break-words text-foreground">{c.billing_address || DASH}</dd>
              </div>
            </dl>
          </div>
        )}
      />
      {viewRow && <CompanyViewDialog company={viewRow} onClose={() => setViewRow(null)} />}
    </div>
  );
}

// Read-only company card: company fields plus every contact person and their dates.
function CompanyViewDialog({ company, onClose }) {
  const [contacts, setContacts] = useState(null); // null = loading
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data: people, error: e1 } = await ltoSupabase
          .from("lto_client_contacts")
          .select("id, person_name, mobile, email, designation, is_primary, created_at")
          .eq("client_id", company.uuid)
          .order("is_primary", { ascending: false })
          .order("created_at", { ascending: true });
        if (e1) throw e1;
        const ids = (people || []).map((p) => p.id);
        let events = [];
        if (ids.length) {
          const { data, error: e2 } = await ltoSupabase
            .from("lto_client_contact_events")
            .select("contact_id, event_type, event_date")
            .in("contact_id", ids);
          if (e2) throw e2;
          events = data || [];
        }
        if (!alive) return;
        setContacts((people || []).map((p) => ({ ...p, events: events.filter((e) => e.contact_id === p.id) })));
      } catch (e) {
        console.error("Error fetching company contacts:", e);
        if (alive) setError("Failed to load contact persons.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [company.uuid]);

  const fields = [
    ["Client Type", typeBadge(company.client_type)],
    ["Category", CATEGORY_LABEL[company.category] || company.category],
    ["Service CRM", company.service_crm_name],
    ["Sales CRM", company.crm_name],
    ["GST Number", company.gst_number],
    ["State", company.state],
    ["State Code", company.state_code],
    ["Company Group", company.company_group_name],
  ];

  return (
    <Modal isOpen onClose={onClose} title={company.company_name || "Company"} size="4xl">
      <div className="space-y-5 p-1">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm md:grid-cols-3">
          {fields.map(([label, v]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="break-words text-foreground">{v || DASH}</dd>
            </div>
          ))}
          <div className="col-span-2 min-w-0 md:col-span-3">
            <dt className="text-xs text-muted-foreground">Billing Address</dt>
            <dd className="break-words text-foreground">{company.billing_address || DASH}</dd>
          </div>
        </dl>

        <div>
          <h4 className="mb-2 text-sm font-semibold text-foreground">Contact Persons</h4>
          {error ? (
            <p className="text-sm text-red-600">{error}</p>
          ) : contacts === null ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading...
            </p>
          ) : contacts.length === 0 ? (
            <p className="text-sm text-muted-foreground">No contact persons.</p>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <table className="min-w-[760px] w-full text-sm">
                <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                  <tr>
                    {["Name", "Mobile", "Email", "Designation", "Birthday", "Marriage Anniversary"].map((h) => (
                      <th key={h} className="px-3 py-2 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {contacts.map((p) => {
                    const date = (type) => {
                      const ev = p.events.find((e) => e.event_type === type);
                      return ev?.event_date ? formatDate(ev.event_date) : DASH;
                    };
                    return (
                      <tr key={p.id} className="border-t">
                        <td className="px-3 py-2 text-foreground">
                          {p.person_name || DASH}
                          {p.is_primary && <StatusBadge tone="info" className="ml-2">Primary</StatusBadge>}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-foreground">{p.mobile || DASH}</td>
                        <td className="px-3 py-2 text-foreground break-all">{p.email || DASH}</td>
                        <td className="px-3 py-2 text-foreground">{p.designation || DASH}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-foreground">{date("birthday")}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-foreground">{date("marriage_anniversary")}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

