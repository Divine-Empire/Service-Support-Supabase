import { useId } from "react";
import { AlertTriangle, MessageCircle } from "lucide-react";
import { Checkbox } from "../../../components/ui/checkbox";
import { Switch } from "../../../components/ui/switch";
import StatusBadge from "../../../components/shared/StatusBadge";
import { SYSTEM_KEYS } from "../catalog";

const CHANNEL_HEADINGS = [
  ["whatsapp", "WhatsApp events"],
  ["email", "Email events"],
];

// One tick-box per message, like the Lead-To-Order user form: label + a line saying when it is sent.
function ServiceCheck({ service, checked, disabled, onChange }) {
  const id = useId();
  return (
    <li className="flex items-start gap-3 py-1.5">
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(v) => onChange(v === true)}
        className="mt-0.5 h-5 w-5"
      />
      <label htmlFor={id} className={`min-w-0 ${disabled ? "" : "cursor-pointer"}`}>
        <span className="block text-sm font-medium">{service.label}</span>
        {service.trigger && <span className="block text-xs text-muted-foreground">{service.trigger}</span>}
      </label>
    </li>
  );
}

function SystemWhatsApp({ system, access, onPatch }) {
  const masterId = useId();
  const off = !access.whatsapp_enabled;
  const services = system.perUserServices;
  const ticked = services.filter((s) => access.services[s.key]).length;

  const setAll = (value) =>
    onPatch({ services: Object.fromEntries(services.map((s) => [s.key, value])) });

  return (
    <section className="rounded-lg border bg-card shadow-sm" aria-label={`${system.label} messages`}>
      <header className="flex items-center justify-between gap-3 border-b p-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold">{system.label}</h3>
            {!access.can_login && <StatusBadge tone="warning">Login disabled</StatusBadge>}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {off ? "Messages from this system are paused for this person." : `${ticked} of ${services.length} messages ticked.`}
          </p>
        </div>
        <label htmlFor={masterId} className="flex shrink-0 items-center gap-2 text-sm font-medium">
          {off ? "Paused" : "Active"}
          <Switch
            id={masterId}
            checked={access.whatsapp_enabled}
            onCheckedChange={(v) => onPatch({ whatsapp_enabled: v })}
            aria-label={`Receive messages from ${system.label}`}
          />
        </label>
      </header>

      <div className="p-4">
        {services.length === 0 ? (
          <p className="text-sm text-muted-foreground">This system has no messages that go to individual people.</p>
        ) : (
          <div className={`rounded-md border bg-muted/30 p-3 transition-opacity ${off ? "opacity-50" : ""}`}>
            <div className="mb-1 flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold">Send this user messages for</h4>
              <div className="flex gap-3 text-xs font-medium">
                <button type="button" disabled={off} onClick={() => setAll(true)} className="text-primary hover:underline disabled:opacity-50">
                  Select all
                </button>
                <button type="button" disabled={off} onClick={() => setAll(false)} className="text-destructive hover:underline disabled:opacity-50">
                  Clear
                </button>
              </div>
            </div>
            {CHANNEL_HEADINGS.map(([channel, heading]) => {
              const list = services.filter((s) => (s.channel || "whatsapp") === channel);
              if (!list.length) return null;
              return (
                <div key={channel} className="mt-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary">{heading}</p>
                  <ul className="mt-1">
                    {list.map((s) => (
                      <ServiceCheck
                        key={s.key}
                        service={s}
                        disabled={off}
                        checked={!!access.services[s.key]}
                        onChange={(v) => onPatch({ services: { ...access.services, [s.key]: v } })}
                      />
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </div>

    </section>
  );
}

export default function WhatsAppTab({ draft, catalog, onPatchSystem, onGoProfile, onGoSystems }) {
  const keys = SYSTEM_KEYS.filter((k) => draft.access[k].enabled);

  if (!keys.length) {
    return (
      <div className="flex flex-col items-center rounded-lg border border-dashed px-6 py-12 text-center">
        <MessageCircle className="mb-3 h-8 w-8 text-muted-foreground" aria-hidden="true" />
        <p className="font-medium">No system access yet</p>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          Messages are set per system. Give this person access to a system first.
        </p>
        <button
          type="button"
          onClick={onGoSystems}
          className="mt-3 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Go to Systems
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!draft.profile.whatsapp_number.trim() && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning/15 p-3 text-sm text-warning-foreground">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            No WhatsApp number. Add one in{" "}
            <button type="button" onClick={onGoProfile} className="font-semibold underline underline-offset-2">
              Profile
            </button>{" "}
            to receive WhatsApp messages.
          </span>
        </div>
      )}
      {keys.map((k) => (
        <SystemWhatsApp
          key={k}
          system={catalog.systems[k]}
          access={draft.access[k]}
          onPatch={(patch) => onPatchSystem(k, patch)}
        />
      ))}
    </div>
  );
}
