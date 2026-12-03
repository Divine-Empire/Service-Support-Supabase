import { useId, useState } from "react";
import { KeyRound, ShieldPlus } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Label } from "../../../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import { Switch } from "../../../components/ui/switch";
import StatusBadge from "../../../components/shared/StatusBadge";
import ConfirmDialog from "../components/ConfirmDialog";
import { ROLE_HELP, ROLE_LABEL, ROLE_OPTIONS } from "../catalog";
import PagesBlock from "./PagesBlock";
import AlternateAccess from "./AlternateAccess";

export default function SystemCard({
  system,
  access,
  personName,
  edsCandidates,
  onPatch,
  onGive,
  onRemove,
}) {
  const uid = useId();
  const [confirmRemove, setConfirmRemove] = useState(false);

  const status = !access.enabled ? "none" : access.can_login ? "active" : "disabled";

  return (
    <section
      aria-labelledby={`${uid}-title`}
      className={`rounded-lg border bg-card shadow-sm ${access.enabled ? "" : "bg-muted/40"}`}
    >
      <header className="flex flex-wrap items-start justify-between gap-2 border-b p-4">
        <div className="min-w-0">
          <h3 id={`${uid}-title`} className="text-base font-semibold">{system.label}</h3>
          {system.description && <p className="mt-0.5 text-sm text-muted-foreground">{system.description}</p>}
        </div>
        {status === "active" && <StatusBadge tone="success">Active</StatusBadge>}
        {status === "disabled" && <StatusBadge tone="warning">Login disabled</StatusBadge>}
        {status === "none" && <StatusBadge tone="neutral">No access</StatusBadge>}
      </header>

      {!access.enabled ? (
        <div className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {personName || "This person"} cannot sign in to {system.label}.
          </p>
          <Button type="button" variant="outline" onClick={onGive}>
            <ShieldPlus aria-hidden="true" /> Give access to {system.label}
          </Button>
        </div>
      ) : (
        <div className="space-y-5 p-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex items-start justify-between gap-3 rounded-md border p-3">
              <div>
                <Label htmlFor={`${uid}-login`} className="text-sm font-medium">Login allowed</Label>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {access.can_login ? "Can sign in to this system." : "Cannot sign in. Settings are kept."}
                </p>
              </div>
              <Switch
                id={`${uid}-login`}
                checked={access.can_login}
                onCheckedChange={(v) => onPatch({ can_login: v })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${uid}-role`}>Role</Label>
              <Select value={access.role} onValueChange={(role) => onPatch({ role })}>
                <SelectTrigger id={`${uid}-role`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS[system.key].map((r) => (
                    <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{ROLE_HELP[access.role]}</p>
            </div>
          </div>

          <PagesBlock
            system={system}
            role={access.role}
            value={access.pages}
            onChange={(pages) => onPatch({ pages })}
          />

          {system.key === "eds" && (
            <AlternateAccess
              candidates={edsCandidates}
              value={access.alternate}
              onChange={(alternate) => onPatch({ alternate })}
            />
          )}

          <div className="flex items-center justify-between gap-2 border-t pt-3">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              WhatsApp settings for this system are on the WhatsApp tab.
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setConfirmRemove(true)}
            >
              Remove from {system.label}
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmRemove}
        title={`Remove from ${system.label}?`}
        confirmLabel="Remove access"
        destructive
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => {
          setConfirmRemove(false);
          onRemove();
        }}
      >
        <p>
          {personName || "This person"} will no longer be able to sign in to {system.label}. Their page access,
          WhatsApp settings and alternate access for this system are removed too.
        </p>
        <p>This is applied when you save changes.</p>
      </ConfirmDialog>
    </section>
  );
}
