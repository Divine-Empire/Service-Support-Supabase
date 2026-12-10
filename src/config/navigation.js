import {
  BarChart3,
  ClipboardList,
  Ticket,
  Wrench,
  ShieldCheck,
  Video,
  Warehouse,
  FileText,
  Phone,
  Receipt,
  MapPin,
  Plane,
  Mail,
  KeyRound,
  UserCheck,
  Gauge,
  Award,
  MessageCircle,
  Truck,
  XCircle,
  Database,
  UserCog,
} from "lucide-react";

// Single source for the menu, the header title, the Settings page-access list
// and the post-login landing page.
// `name` is the page-access key stored in the unified login (user_grants, page rows of app_catalog) — never rename it;
// change `label` to change what the user sees. Order = menu order (pipeline order).
export const navigation = [
  { name: "Dashboard", href: "/", icon: BarChart3 },
  { name: "Service Installation", href: "/serviceinstallation", icon: Wrench },
  { name: "Ticket-and-Enquiry", label: "Ticket & Enquiry", href: "/ticket-and-enquiry", icon: Ticket },
  { name: "Warranty Check", href: "/warranty-check", icon: ShieldCheck },
  { name: "Video Call Solution", href: "/videocall", icon: Video },
  { name: "Warehouse", href: "/warehouse", icon: Warehouse },
  { name: "Quotation", href: "/quotation", icon: FileText },
  { name: "Follow-Up", href: "/followup", icon: Phone },
  { name: "Site Visit Plan", href: "/siteplan", icon: MapPin },
  { name: "TADA", href: "/tada", icon: Plane },
  { name: "TADA Approval", href: "/tada-approval", icon: Mail },
  { name: "Site Visit (Verification OTP)", label: "Site Visit OTP", href: "/approval", icon: KeyRound },
  { name: "CRM Verification", href: "/crm-verification", icon: UserCheck },
  { name: "Invoice", href: "/invoice", icon: Receipt },
  { name: "Spare Dispatch Details", label: "Spare Dispatch", href: "/sparedispatch", icon: Truck },
  { name: "Calibration", href: "/calibration", icon: Gauge },
  { name: "Whatsapp", href: "/whatsapp", icon: MessageCircle, adminOnly: true },
  { name: "Calibration Certificate", href: "/calibrationCertificate", icon: Award },
  { name: "Report", href: "/report", icon: ClipboardList },
  { name: "Cancel", label: "Cancelled Tickets", href: "/cancel", icon: XCircle },
  {
    name: "Master",
    href: "/master",
    icon: Database,
    // Client Master and Item Master are open to every user; the other sub-pages are admin-only.
    children: [
      { label: "Dropdown", href: "/master/dropdown", adminOnly: true },
      { label: "Client Master", href: "/master/company" },
      { label: "Item Master", href: "/master/items" },
      { label: "Recipients for Mail", href: "/master/recipients", adminOnly: true },
      { label: "TAT Master", href: "/master/tat", adminOnly: true },
      { label: "CRM Distribution", href: "/master/crm-distribution", adminOnly: true },
    ],
  },
  { name: "Settings", href: "/settings", icon: UserCog, adminOnly: true },
];

// Visible to every signed-in user regardless of their page list.
export const ALWAYS_VISIBLE = ["Service Installation", "Master"];

export const navLabel = (item) => item.label || item.name;

// Older page lists stored this page under previous names.
const LEGACY_PAGE_NAMES = { "Client Details": "Ticket-and-Enquiry", "Ticket & Enquiry": "Ticket-and-Enquiry" };

export function allowedPageNames(user) {
  if (!Array.isArray(user?.page)) return [];
  return user.page.map((p) => p.trim()).map((p) => LEGACY_PAGE_NAMES[p] || p);
}

// Menu items this user may open (admin = everything).
export function visibleNavigation(user) {
  if (user?.role === "admin") return navigation;
  const allowed = allowedPageNames(user);
  return navigation
    .filter((item) => !item.adminOnly && (allowed.includes(item.name) || ALWAYS_VISIBLE.includes(item.name)))
    .map((item) => (item.children ? { ...item, children: item.children.filter((c) => !c.adminOnly) } : item));
}

// Where to send a user right after login: the first page they were given,
// falling back to the always-visible pages only if they have nothing else.
export function landingPath(user) {
  if (user?.role === "admin") return "/";
  const items = visibleNavigation(user);
  const assigned = items.find((item) => !ALWAYS_VISIBLE.includes(item.name));
  return (assigned || items[0])?.href || "/";
}

// Route guard: may this user open the page with this catalog key?
export function canOpenPage(user, name) {
  if (user?.role === "admin" || ALWAYS_VISIBLE.includes(name)) return true;
  const item = navigation.find((i) => i.name === name);
  if (item?.adminOnly) return false;
  return allowedPageNames(user).includes(name);
}

// Menu item for the header title; a sub-page reads "Master · Dropdown".
export function navItemForPath(pathname) {
  for (const item of navigation) {
    if (item.href === pathname) return item;
    const child = item.children?.find((c) => c.href === pathname);
    if (child) return { ...child, label: navLabel(item) + " · " + child.label };
  }
  return undefined;
}
