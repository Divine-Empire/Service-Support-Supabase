import { useMemo, useState } from "react";
import { ChevronDown, Info, Lock, Search } from "lucide-react";
import { Checkbox } from "../../../components/ui/checkbox";
import { Input } from "../../../components/ui/input";

const SEARCH_THRESHOLD = 12;

// Page-access checklist for one system: grouped, collapsible, searchable.
export default function PagesBlock({ system, role, value, onChange }) {
  const isAdmin = role === "admin";
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState(() => new Set());

  // Admins see every page automatically, so admin-only pages are offered to nobody else.
  const groups = useMemo(
    () =>
      system.groups
        .map((g) => ({ ...g, pages: g.pages.filter((p) => isAdmin || !p.adminOnly) }))
        .filter((g) => g.pages.length),
    [system, isAdmin]
  );

  const assignable = groups.flatMap((g) => g.pages.filter((p) => !p.alwaysVisible));
  const selectedCount = isAdmin ? assignable.length : assignable.filter((p) => value.includes(p.key)).length;
  const q = query.trim().toLowerCase();

  const setKeys = (keys, on) => {
    const next = new Set(value);
    keys.forEach((k) => (on ? next.add(k) : next.delete(k)));
    onChange([...next]);
  };
  const toggle = (key) => setKeys([key], !value.includes(key));
  const toggleGroup = (grp) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(grp)) next.delete(grp);
      else next.add(grp);
      return next;
    });

  if (!groups.length) {
    return <p className="text-sm text-muted-foreground">This system has no assignable pages.</p>;
  }

  const allKeys = assignable.map((p) => p.key);
  const allSelected = allKeys.length > 0 && allKeys.every((k) => value.includes(k));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">
          Page access <span className="ml-1 font-normal text-muted-foreground">{selectedCount} of {assignable.length} pages</span>
        </h4>
        {!isAdmin && (
          <button
            type="button"
            className="text-xs font-medium text-primary underline-offset-4 hover:underline"
            onClick={() => setKeys(allKeys, !allSelected)}
          >
            {allSelected ? "Clear all" : "Select all"}
          </button>
        )}
      </div>

      {isAdmin && (
        <div role="note" className="flex items-start gap-2 rounded-md border border-info/25 bg-info/10 p-3 text-sm text-info">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Admins can open every page.
        </div>
      )}

      {assignable.length > SEARCH_THRESHOLD && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            placeholder="Search pages"
            aria-label="Search pages"
            className="pl-9"
          />
        </div>
      )}

      <div className="space-y-2">
        {groups.map((g) => {
          const pages = q ? g.pages.filter((p) => p.label.toLowerCase().includes(q)) : g.pages;
          if (!pages.length) return null;
          const open = q ? true : !collapsed.has(g.grp);
          const keys = g.pages.filter((p) => !p.alwaysVisible).map((p) => p.key);
          const on = isAdmin ? keys.length : keys.filter((k) => value.includes(k)).length;
          const panelId = `pages-${system.key}-${g.grp.replace(/\W+/g, "-")}`;
          return (
            <div key={g.grp} className="rounded-md border bg-card">
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <button
                  type="button"
                  onClick={() => toggleGroup(g.grp)}
                  aria-expanded={open}
                  aria-controls={panelId}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${open ? "" : "-rotate-90"}`} aria-hidden="true" />
                  <span className="truncate">{g.grp}</span>
                  <span className="text-xs font-normal text-muted-foreground">{on}/{keys.length}</span>
                </button>
                {!isAdmin && keys.length > 0 && (
                  <button
                    type="button"
                    className="shrink-0 text-xs font-medium text-primary underline-offset-4 hover:underline"
                    onClick={() => setKeys(keys, on !== keys.length)}
                    aria-label={`${on === keys.length ? "Clear" : "Select all in"} ${g.grp}`}
                  >
                    {on === keys.length ? "Clear" : "Select all"}
                  </button>
                )}
              </div>
              {open && (
                <ul id={panelId} className="grid grid-cols-1 gap-x-4 gap-y-1 border-t px-3 py-2 sm:grid-cols-2">
                  {pages.map((p) => {
                    const cid = `${panelId}-${p.key}`;
                    const locked = p.alwaysVisible || isAdmin;
                    return (
                      <li key={p.key} className="flex min-h-9 items-center gap-2">
                        <Checkbox
                          id={cid}
                          checked={locked ? true : value.includes(p.key)}
                          disabled={locked}
                          onCheckedChange={() => toggle(p.key)}
                        />
                        <label
                          htmlFor={cid}
                          className={`flex min-w-0 flex-1 items-center gap-1.5 text-sm ${locked ? "text-muted-foreground" : "cursor-pointer"}`}
                        >
                          <span className="truncate">{p.label}</span>
                          {p.alwaysVisible && (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded bg-secondary px-1.5 py-0.5 text-[11px]">
                              <Lock className="h-3 w-3" aria-hidden="true" /> Always available
                            </span>
                          )}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
        {q && groups.every((g) => !g.pages.some((p) => p.label.toLowerCase().includes(q))) && (
          <p className="py-4 text-center text-sm text-muted-foreground">No pages match "{query}".</p>
        )}
      </div>
    </div>
  );
}
