// Draft model for the user drawer: build it from a loaded user, diff it against the
// original in plain language, turn the diff into an app_admin_save_user payload.
import {
  DEFAULT_ROLE,
  ROLE_LABEL,
  SYSTEM_KEYS,
  pageLabel,
  serviceLabel,
} from "./catalog";

const str = (v) => (v == null ? "" : String(v));

export const PROFILE_FIELDS = [
  ["whatsapp_number", "WhatsApp number"],
  ["email", "Email"],
  ["position", "Position"],
  ["department", "Department"],
];

export const BANK_FIELDS = [
  ["bank_name", "Bank name"],
  ["account_holder_name", "Account holder"],
  ["account_number", "Account number"],
  ["ifsc_code", "IFSC"],
  ["branch", "Branch"],
];

export function blankAccess(sysKey, catalog) {
  const services = {};
  (catalog.systems[sysKey]?.perUserServices || []).forEach((s) => {
    services[s.key] = false;
  });
  return {
    enabled: false,
    role: DEFAULT_ROLE[sysKey],
    can_login: true,
    whatsapp_enabled: false,
    pages: [],
    services,
    alternate: [],
  };
}

// Sensible defaults when an admin gives someone access to a system.
export function newAccess(sysKey, catalog) {
  const base = blankAccess(sysKey, catalog);
  const sys = catalog.systems[sysKey];
  if (sysKey === "eds") {
    base.pages = sys.pages.filter((p) => !p.adminOnly && !p.alwaysVisible).map((p) => p.key);
    Object.keys(base.services).forEach((k) => {
      base.services[k] = true;
    });
    base.whatsapp_enabled = true;
  }
  return { ...base, enabled: true };
}

function normalizeAccess(raw, sysKey, catalog) {
  const base = blankAccess(sysKey, catalog);
  if (!raw || !raw.enabled) return base;
  const services = { ...base.services };
  Object.entries(raw.services || {}).forEach(([k, v]) => {
    services[k] = !!v;
  });
  return {
    enabled: true,
    role: raw.role || base.role,
    can_login: raw.can_login !== false,
    whatsapp_enabled: !!raw.whatsapp_enabled,
    pages: [...(raw.pages || [])],
    services,
    alternate: [...(raw.alternate || [])],
  };
}

export function makeDraft(user, catalog) {
  const profile = {};
  PROFILE_FIELDS.forEach(([k]) => {
    profile[k] = str(user?.profile?.[k]);
  });
  const bank = {};
  BANK_FIELDS.forEach(([k]) => {
    bank[k] = str(user?.engineer_contact?.[k]);
  });
  const access = {};
  SYSTEM_KEYS.forEach((k) => {
    access[k] = normalizeAccess(user?.access?.[k], k, catalog);
  });
  return {
    id: user?.id ?? null,
    username: str(user?.username),
    full_name: str(user?.full_name),
    password: str(user?.password),
    profile,
    bank,
    access,
    hasEngineerContact: !!user?.engineer_contact,
  };
}

// ---------- diffing ----------

const diffSets = (before, after) => ({
  added: after.filter((x) => !before.includes(x)),
  removed: before.filter((x) => !after.includes(x)),
});

const fmt = (v) => (v === "" ? "(empty)" : v);

function systemChanges(sysKey, o, d, { catalog, nameOf }) {
  const short = catalog.systems[sysKey].short;
  const out = [];
  const push = (text) => out.push({ scope: sysKey, text: `${short}: ${text}` });

  if (!o.enabled && !d.enabled) return out;
  if (o.enabled && !d.enabled) {
    push("access removed (its pages, WhatsApp settings and alternate access are removed too)");
    return out;
  }

  const added = !o.enabled;
  if (added) {
    push(`access added as ${ROLE_LABEL[d.role] || d.role}`);
  } else if (o.role !== d.role) {
    push(`role ${ROLE_LABEL[o.role] || o.role} → ${ROLE_LABEL[d.role] || d.role}`);
  }
  if (o.can_login !== d.can_login) push(d.can_login ? "login allowed" : "login disabled");

  const pages = diffSets(o.pages, d.pages);
  if (pages.added.length || pages.removed.length) {
    const parts = [];
    if (pages.added.length) parts.push(`+ ${pages.added.map((k) => pageLabel(catalog, sysKey, k)).join(", ")}`);
    if (pages.removed.length) parts.push(`- ${pages.removed.map((k) => pageLabel(catalog, sysKey, k)).join(", ")}`);
    push(`pages ${parts.join("; ")}`);
  }

  if (o.whatsapp_enabled !== d.whatsapp_enabled) {
    out.push({ scope: sysKey, text: `${short} WhatsApp: messages ${d.whatsapp_enabled ? "ON" : "OFF"}` });
  }
  const keys = new Set([...Object.keys(o.services), ...Object.keys(d.services)]);
  keys.forEach((k) => {
    if (!!o.services[k] !== !!d.services[k]) {
      out.push({
        scope: sysKey,
        text: `${short} WhatsApp: ${serviceLabel(catalog, sysKey, k)} ${d.services[k] ? "ON" : "OFF"}`,
      });
    }
  });

  const alt = diffSets(o.alternate, d.alternate);
  if (alt.added.length || alt.removed.length) {
    const parts = [];
    if (alt.added.length) parts.push(`+ ${alt.added.map(nameOf).join(", ")}`);
    if (alt.removed.length) parts.push(`- ${alt.removed.map(nameOf).join(", ")}`);
    out.push({ scope: sysKey, text: `${short} alternate access ${parts.join("; ")}` });
  }
  return out;
}

/** Plain-language list of every difference: [{ scope, text }]. */
export function computeChanges(original, draft, ctx) {
  const out = [];
  if (original.full_name.trim() !== draft.full_name.trim()) {
    out.push({ scope: "profile", text: `Profile: name ${fmt(original.full_name.trim())} → ${fmt(draft.full_name.trim())}` });
  }
  if (original.username.trim() !== draft.username.trim()) {
    out.push({ scope: "profile", text: `Profile: username ${fmt(original.username.trim())} → ${fmt(draft.username.trim())}` });
  }
  if (draft.password !== original.password && draft.password !== "") {
    out.push({ scope: "profile", text: "Profile: password changed" });
  }
  PROFILE_FIELDS.forEach(([k, label]) => {
    const a = original.profile[k].trim();
    const b = draft.profile[k].trim();
    if (a !== b) out.push({ scope: "profile", text: `Profile: ${label} ${fmt(a)} → ${fmt(b)}` });
  });
  BANK_FIELDS.forEach(([k, label]) => {
    const a = original.bank[k].trim();
    const b = k === "ifsc_code" ? draft.bank[k].trim().toUpperCase() : draft.bank[k].trim();
    if (a !== b) out.push({ scope: "bank", text: `Bank: ${label} ${fmt(a)} → ${fmt(b)}` });
  });
  SYSTEM_KEYS.forEach((k) => {
    out.push(...systemChanges(k, original.access[k], draft.access[k], ctx));
  });
  return out;
}

export function buildPayload(original, draft, changes) {
  const payload = {
    username: draft.username.trim(),
    full_name: draft.full_name.trim(),
  };
  if (draft.id) payload.id = draft.id;
  if (draft.password && draft.password !== original.password) payload.password = draft.password;

  if (PROFILE_FIELDS.some(([k]) => original.profile[k].trim() !== draft.profile[k].trim())) {
    payload.profile = {};
    PROFILE_FIELDS.forEach(([k]) => {
      payload.profile[k] = draft.profile[k].trim();
    });
  }
  if (changes.some((c) => c.scope === "bank")) {
    payload.bank = {};
    BANK_FIELDS.forEach(([k]) => {
      const v = draft.bank[k].trim();
      payload.bank[k] = k === "ifsc_code" ? v.toUpperCase() : v;
    });
  }

  const access = {};
  SYSTEM_KEYS.forEach((k) => {
    if (!changes.some((c) => c.scope === k)) return;
    const d = draft.access[k];
    access[k] = d.enabled
      ? {
          enabled: true,
          role: d.role,
          can_login: d.can_login,
          whatsapp_enabled: d.whatsapp_enabled,
          pages: d.pages,
          services: d.services,
          alternate: d.alternate,
        }
      : { enabled: false };
  });
  if (Object.keys(access).length) payload.access = access;
  return payload;
}

// ---------- validation ----------

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export const TAB_OF_FIELD = {
  full_name: "profile",
  username: "profile",
  password: "profile",
  whatsapp_number: "profile",
  email: "profile",
  ifsc_code: "bank",
};

/** Field errors keyed by field name. Existing values are only flagged once edited. */
export function validate(draft, original, users, isCreate) {
  const errors = {};
  if (!draft.full_name.trim()) errors.full_name = "Full name is required";

  const username = draft.username.trim();
  if (!username) errors.username = "Username is required";
  else if (/\s/.test(username) && username !== original.username.trim()) errors.username = "Username cannot contain spaces";
  else if (
    users.some((u) => u.id !== draft.id && str(u.username).toLowerCase() === username.toLowerCase())
  ) {
    errors.username = `Username "${username}" is already taken`;
  }

  if (isCreate && !draft.password.trim()) errors.password = "Password is required for a new user";

  const wa = draft.profile.whatsapp_number.trim();
  if (wa && wa !== original.profile.whatsapp_number.trim() && !/^\d{10}$/.test(wa)) {
    errors.whatsapp_number = "Enter a 10-digit mobile number (digits only)";
  }
  const email = draft.profile.email.trim();
  if (email && email !== original.profile.email.trim() && !EMAIL_RE.test(email)) {
    errors.email = "Enter a valid email address";
  }
  const ifsc = draft.bank.ifsc_code.trim().toUpperCase();
  if (ifsc && ifsc !== original.bank.ifsc_code.trim().toUpperCase() && !IFSC_RE.test(ifsc)) {
    errors.ifsc_code = "IFSC looks like HDFC0001234 (4 letters, 0, then 6 letters or digits)";
  }
  return errors;
}
