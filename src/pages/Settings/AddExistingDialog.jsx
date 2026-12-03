import { useEffect, useMemo, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { UserAvatar } from "./components/UserBits";
import { SYSTEM_KEYS } from "./catalog";

// Picker for people who exist (e.g. LTO users) but have no SSS / EDS / Inbound access yet.
export default function AddExistingDialog({ open, onClose, loadEveryone, onPick }) {
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) return undefined;
    let ignore = false;
    setLoading(true);
    setError("");
    setQuery("");
    loadEveryone()
      .then((all) => {
        if (!ignore) setPeople(all.filter((u) => !SYSTEM_KEYS.some((k) => u.access?.[k]?.enabled)));
      })
      .catch((e) => {
        if (!ignore) setError(e?.message || "Could not load people");
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [open, loadEveryone]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return people.filter(
      (u) => !q || `${u.full_name} ${u.username} ${u.profile?.position || ""}`.toLowerCase().includes(q)
    );
  }, [people, query]);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="flex max-h-[85vh] max-w-lg flex-col bg-card">
        <DialogHeader>
          <DialogTitle>Add an existing person</DialogTitle>
          <DialogDescription>
            People who already have a login (for example Lead To Order) but no access to these systems yet.
          </DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or username"
            aria-label="Search people"
            className="pl-9"
            autoFocus
          />
        </div>
        <div className="min-h-[8rem] flex-1 overflow-y-auto" aria-busy={loading}>
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading people
            </div>
          ) : error ? (
            <p role="alert" className="py-10 text-center text-sm text-destructive">{error}</p>
          ) : shown.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {people.length === 0 ? "Everyone already has access to a system." : "No one matches your search."}
            </p>
          ) : (
            <ul className="divide-y">
              {shown.map((u) => (
                <li key={u.id}>
                  <button
                    type="button"
                    onClick={() => onPick(u)}
                    className="flex w-full items-center gap-3 rounded px-2 py-2.5 text-left hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <UserAvatar name={u.full_name} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{u.full_name || u.username}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        @{u.username}
                        {u.profile?.position ? ` · ${u.profile.position}` : ""}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex justify-end">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
