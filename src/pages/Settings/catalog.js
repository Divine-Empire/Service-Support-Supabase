// Catalog helpers: turns the flat `app_catalog` rows into a per-system structure
// (pages grouped by heading, WhatsApp services split into per-person vs customer-facing).

export const SYSTEM_KEYS = ["sss", "eds", "inbound"];

export const SYSTEM_FALLBACK = {
  sss: { label: "Service Support", short: "SSS" },
  eds: { label: "Engineer Dashboard", short: "EDS" },
  inbound: { label: "Service Inbound", short: "Inbound" },
};

export const ROLE_OPTIONS = {
  sss: ["admin", "user", "engineer"],
  eds: ["admin", "engineer"],
  inbound: ["admin", "user"],
};

export const DEFAULT_ROLE = { sss: "user", eds: "engineer", inbound: "user" };

export const ROLE_LABEL = { admin: "Admin", user: "User", engineer: "Engineer" };

export const ROLE_HELP = {
  admin: "Admins can open every page in this system.",
  user: "Can open only the pages ticked below.",
  engineer: "Field engineer account. Can open only the pages ticked below.",
};

export const ROLE_TONE = { admin: "info", engineer: "success", user: "neutral" };

const PER_USER_RECIPIENTS = ["engineer", "staff"];

export function buildCatalog(rows = []) {
  const systems = {};
  for (const key of SYSTEM_KEYS) {
    systems[key] = {
      key,
      label: SYSTEM_FALLBACK[key].label,
      short: SYSTEM_FALLBACK[key].short,
      description: "",
      pages: [],
      groups: [],
      services: [],
      perUserServices: [],
      customerServices: [],
    };
  }

  for (const row of rows) {
    const meta = row.meta || {};
    if (row.kind === "system") {
      const s = systems[row.key];
      if (s) {
        s.label = row.label || s.label;
        s.description = meta.description || "";
      }
      continue;
    }
    const s = systems[row.system];
    if (!s) continue;
    if (row.kind === "page") {
      s.pages.push({
        key: row.key,
        label: row.label || row.key,
        grp: row.grp || "General",
        adminOnly: !!meta.admin_only,
        alwaysVisible: !!meta.always_visible,
      });
    } else if (row.kind === "service") {
      const svc = {
        key: row.key,
        label: row.label || row.key,
        grp: row.grp || "",
        recipient: meta.recipient || "",
        channel: meta.channel || "",
        trigger: meta.trigger || "",
      };
      s.services.push(svc);
      (PER_USER_RECIPIENTS.includes(svc.recipient) ? s.perUserServices : s.customerServices).push(svc);
    }
  }

  for (const s of Object.values(systems)) {
    const order = [];
    const byGroup = new Map();
    for (const p of s.pages) {
      if (!byGroup.has(p.grp)) {
        byGroup.set(p.grp, []);
        order.push(p.grp);
      }
      byGroup.get(p.grp).push(p);
    }
    s.groups = order.map((grp) => ({ grp, pages: byGroup.get(grp) }));
  }
  return { systems };
}

export function pageLabel(catalog, sysKey, pageKey) {
  return catalog.systems[sysKey]?.pages.find((p) => p.key === pageKey)?.label || pageKey;
}

export function serviceLabel(catalog, sysKey, serviceKey) {
  return catalog.systems[sysKey]?.services.find((s) => s.key === serviceKey)?.label || serviceKey;
}
