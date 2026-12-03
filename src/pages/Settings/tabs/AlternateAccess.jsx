import { useState } from "react";
import { Plus, Search, X } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Checkbox } from "../../../components/ui/checkbox";
import { Input } from "../../../components/ui/input";

// "Also see tickets of..." picker: chips for the chosen people + an inline searchable list.
export default function AlternateAccess({ candidates, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const nameOf = (id) => candidates.find((c) => c.id === id)?.full_name || "Unknown user";
  const q = query.trim().toLowerCase();
  const shown = candidates.filter(
    (c) => !q || `${c.full_name} ${c.username}`.toLowerCase().includes(q)
  );
  const toggle = (id) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);

  return (
    <div className="space-y-2">
      <h4 className="text-sm font-semibold">Alternate access</h4>
      <p className="text-xs text-muted-foreground">
        Also see tickets of: this person will also see and process the tickets of the engineers selected here.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        {value.map((id) => (
          <span
            key={id}
            className="inline-flex items-center gap-1 rounded-full border bg-secondary py-0.5 pl-2.5 pr-1 text-xs"
          >
            {nameOf(id)}
            <button
              type="button"
              onClick={() => toggle(id)}
              aria-label={`Remove ${nameOf(id)}`}
              className="rounded-full p-0.5 text-muted-foreground hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        {value.length === 0 && <span className="text-xs text-muted-foreground">No one selected.</span>}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="h-7 px-2 text-xs"
        >
          <Plus aria-hidden="true" /> {open ? "Done" : "Add people"}
        </Button>
      </div>

      {open && (
        <div className="rounded-md border bg-card p-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
              placeholder="Search people with Engineer Dashboard access"
              aria-label="Search people"
              className="pl-9"
              autoFocus
            />
          </div>
          <ul className="mt-2 max-h-48 overflow-y-auto">
            {shown.length === 0 ? (
              <li className="px-2 py-3 text-center text-sm text-muted-foreground">
                {candidates.length === 0 ? "No other people have Engineer Dashboard access." : "No one matches."}
              </li>
            ) : (
              shown.map((c) => (
                <li key={c.id}>
                  <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded px-2 hover:bg-accent/60">
                    <Checkbox checked={value.includes(c.id)} onCheckedChange={() => toggle(c.id)} />
                    <span className="min-w-0 flex-1 truncate text-sm">
                      {c.full_name} <span className="text-xs text-muted-foreground">@{c.username}</span>
                    </span>
                  </label>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
