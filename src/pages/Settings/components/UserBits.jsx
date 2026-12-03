import StatusBadge from "../../../components/shared/StatusBadge";
import { ROLE_LABEL, ROLE_TONE, SYSTEM_KEYS } from "../catalog";

export function initials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function UserAvatar({ name, className = "h-9 w-9 text-sm" }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-accent font-semibold text-accent-foreground ${className}`}
    >
      {initials(name)}
    </span>
  );
}

const enabledSystems = (user) => SYSTEM_KEYS.filter((k) => user.access?.[k]?.enabled);

/** "active" = can log in to at least one system; "disabled" = has systems but none allow login. */
export function userStatus(user, systemKey) {
  const keys = systemKey && systemKey !== "all" ? [systemKey].filter((k) => user.access?.[k]?.enabled) : enabledSystems(user);
  if (!keys.length) return "none";
  return keys.some((k) => user.access[k].can_login) ? "active" : "disabled";
}

export function StatusPill({ status }) {
  if (status === "active") return <StatusBadge tone="success">Active</StatusBadge>;
  if (status === "disabled") return <StatusBadge tone="warning">Login disabled</StatusBadge>;
  return <StatusBadge tone="neutral">No access</StatusBadge>;
}

/** One compact chip per system the user belongs to, e.g. "SSS · Admin". */
export function SystemChips({ user, catalog }) {
  const keys = enabledSystems(user);
  if (!keys.length) return <span className="text-xs text-muted-foreground">No system access</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {keys.map((k) => {
        const a = user.access[k];
        return (
          <StatusBadge
            key={k}
            tone={ROLE_TONE[a.role] || "neutral"}
            className={a.can_login ? "" : "opacity-60"}
          >
            <span title={a.can_login ? undefined : "Login disabled for this system"}>
              {catalog.systems[k].short} · {ROLE_LABEL[a.role] || a.role}
              {!a.can_login && " (login off)"}
            </span>
          </StatusBadge>
        );
      })}
    </div>
  );
}

/** Per system: master WhatsApp switch state and how many of the per-person services are on. */
export function WhatsAppSummary({ user, catalog }) {
  const keys = enabledSystems(user);
  if (!keys.length) return <span className="text-xs text-muted-foreground">-</span>;
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
      {keys.map((k) => {
        const a = user.access[k];
        const total = catalog.systems[k].perUserServices.length;
        const on = catalog.systems[k].perUserServices.filter((s) => a.services?.[s.key]).length;
        return (
          <span
            key={k}
            className={a.whatsapp_enabled ? "text-foreground" : "text-muted-foreground"}
            title={`${catalog.systems[k].label}: WhatsApp ${a.whatsapp_enabled ? "on" : "off"}`}
          >
            <span
              aria-hidden="true"
              className={`mr-1 inline-block h-1.5 w-1.5 rounded-full ${a.whatsapp_enabled ? "bg-success" : "bg-muted-foreground/50"}`}
            />
            {catalog.systems[k].short} {a.whatsapp_enabled ? (total ? `${on}/${total}` : "on") : "off"}
          </span>
        );
      })}
    </div>
  );
}
