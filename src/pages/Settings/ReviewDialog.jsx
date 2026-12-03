import { Loader2 } from "lucide-react";
import { Button } from "../../components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { SYSTEM_KEYS } from "./catalog";

const SCOPES = [["profile", "Profile"], ["bank", "Bank"], ...SYSTEM_KEYS.map((k) => [k, null])];

// "Review changes" step shown before anything is saved.
export default function ReviewDialog({ open, changes, catalog, personName, busy, onBack, onConfirm }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onBack()}>
      <DialogContent className="flex max-h-[85vh] max-w-lg flex-col bg-card">
        <DialogHeader>
          <DialogTitle>Review changes</DialogTitle>
          <DialogDescription>
            {changes.length} {changes.length === 1 ? "change" : "changes"} will be saved for {personName || "this user"}.
          </DialogDescription>
        </DialogHeader>
        <div className="-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto px-1">
          {SCOPES.map(([scope, fixedLabel]) => {
            const items = changes.filter((c) => c.scope === scope);
            if (!items.length) return null;
            return (
              <section key={scope}>
                <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {fixedLabel || catalog.systems[scope].label}
                </h4>
                <ul className="space-y-1 text-sm">
                  {items.map((c, i) => (
                    <li key={`${c.text}-${i}`} className="rounded bg-muted/60 px-2.5 py-1.5">
                      {c.text}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onBack} disabled={busy}>
            Back
          </Button>
          <Button type="button" onClick={onConfirm} disabled={busy} autoFocus>
            {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
            Confirm &amp; save
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
