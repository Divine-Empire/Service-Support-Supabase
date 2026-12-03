import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, Loader2, RefreshCw, Search, UserPlus, Users, X } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { useToast } from "../../hooks/use-toast";
import useAuthStore from "../../store/authStore";
import AdminPasswordDialog from "./AdminPasswordDialog";
import AddExistingDialog from "./AddExistingDialog";
import UserDrawer from "./UserDrawer";
import UsersList from "./UsersList";
import ConfirmDialog from "./components/ConfirmDialog";
import { userStatus } from "./components/UserBits";
import { ROLE_LABEL, SYSTEM_KEYS } from "./catalog";
import { useAdminUsers } from "./useAdminUsers";

const lower = (v) => String(v || "").toLowerCase();

function FilterSelect({ label, value, onChange, options }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="h-9 w-full sm:w-40">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map(([v, text]) => (
          <SelectItem key={v} value={v}>{text}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export default function Settings() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const sessionUser = useAuthStore((s) => s.user);
  const admin = useAdminUsers();
  const { users, catalog, locked, loading, loadError, catalogError, catalogLoading } = admin;

  const [adminLogin, setAdminLogin] = useState(sessionUser?.loginName || sessionUser?.username || "");
  const [drawer, setDrawer] = useState(null); // { key, user, existing }
  const [pickerOpen, setPickerOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [search, setSearch] = useState("");
  const [systemFilter, setSystemFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const isSelfUser = useCallback((u) => !!adminLogin && lower(u.username) === lower(adminLogin), [adminLogin]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (q && !`${u.full_name} ${u.username} ${u.profile?.position || ""}`.toLowerCase().includes(q)) return false;
      const systems = systemFilter === "all" ? SYSTEM_KEYS : [systemFilter];
      const held = systems.filter((k) => u.access?.[k]?.enabled);
      if (systemFilter !== "all" && !held.length) return false;
      if (roleFilter !== "all" && !held.some((k) => u.access[k].role === roleFilter)) return false;
      if (statusFilter !== "all" && userStatus(u, systemFilter) !== statusFilter) return false;
      return true;
    });
  }, [users, search, systemFilter, roleFilter, statusFilter]);

  const filtersActive = search || systemFilter !== "all" || roleFilter !== "all" || statusFilter !== "all";
  const clearFilters = () => {
    setSearch("");
    setSystemFilter("all");
    setRoleFilter("all");
    setStatusFilter("all");
  };

  const handleUnlock = async (username, password) => {
    const result = await admin.unlock(username, password);
    if (result.ok) setAdminLogin(username.trim());
    return result;
  };

  const openDrawer = (user, existing = false) =>
    setDrawer({ key: `${user?.id || "new"}-${Date.now()}`, user, existing });

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await admin.deleteUser(deleteTarget.id);
      toast({ title: "User deleted", description: `${deleteTarget.full_name} was removed.`, variant: "success" });
      setDeleteTarget(null);
    } catch (error) {
      setDeleteTarget(null);
      if (error?.code === "42501" || /not authorized/i.test(error?.message || "")) return;
      toast({ title: "Could not delete", description: error?.message || "Failed to delete user", variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  const ready = !locked && !catalogLoading && !catalogError;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Users &amp; Access</h1>
          <p className="text-sm text-muted-foreground">
            {ready ? `${users.length} ${users.length === 1 ? "user" : "users"}` : "Who can use which system, and what they receive"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => setPickerOpen(true)} disabled={!ready}>
            <Users aria-hidden="true" /> Add existing person
          </Button>
          <Button type="button" onClick={() => openDrawer(null)} disabled={!ready}>
            <UserPlus aria-hidden="true" /> Add user
          </Button>
        </div>
      </div>

      {ready && (
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center" role="search">
          <div className="relative min-w-0 flex-1 sm:min-w-[16rem]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, username or position"
              aria-label="Search users"
              className="h-9 pl-9"
            />
          </div>
          <div className="grid grid-cols-3 gap-2 sm:flex">
            <FilterSelect
              label="Filter by system"
              value={systemFilter}
              onChange={setSystemFilter}
              options={[["all", "All systems"], ...SYSTEM_KEYS.map((k) => [k, catalog.systems[k].short])]}
            />
            <FilterSelect
              label="Filter by role"
              value={roleFilter}
              onChange={setRoleFilter}
              options={[["all", "All roles"], ...Object.entries(ROLE_LABEL)]}
            />
            <FilterSelect
              label="Filter by status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[["all", "Any status"], ["active", "Active"], ["disabled", "Disabled"], ["none", "No access"]]}
            />
          </div>
          {filtersActive && (
            <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
              <X aria-hidden="true" /> Clear
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="hidden sm:inline-flex"
            onClick={admin.refresh}
            disabled={loading}
            aria-label="Refresh users"
          >
            <RefreshCw className={loading ? "animate-spin" : ""} />
          </Button>
        </div>
      )}

      {locked ? (
        <div className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
          Confirm your admin password to manage users.
        </div>
      ) : catalogError ? (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-lg border bg-card p-10 text-center">
          <AlertCircle className="h-8 w-8 text-destructive" aria-hidden="true" />
          <p className="text-sm">Could not load the access catalog: {catalogError}</p>
          <Button type="button" variant="outline" onClick={admin.loadCatalog}>Try again</Button>
        </div>
      ) : catalogLoading || (loading && users.length === 0) ? (
        <div className="space-y-2" aria-busy="true" aria-label="Loading users">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg border bg-card" />
          ))}
        </div>
      ) : loadError && users.length === 0 ? (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-lg border bg-card p-10 text-center">
          <AlertCircle className="h-8 w-8 text-destructive" aria-hidden="true" />
          <p className="text-sm">{loadError}</p>
          <Button type="button" variant="outline" onClick={admin.refresh}>Try again</Button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border bg-card p-10 text-center">
          <Users className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium">{users.length === 0 ? "No users yet" : "No users match your filters"}</p>
          {filtersActive ? (
            <Button type="button" variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button>
          ) : (
            <p className="text-sm text-muted-foreground">Use Add user to create the first one.</p>
          )}
        </div>
      ) : (
        <div className={loading ? "opacity-70 transition-opacity" : "transition-opacity"} aria-busy={loading}>
          {loading && (
            <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground" role="status">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> Refreshing
            </div>
          )}
          <UsersList
            users={filtered}
            catalog={catalog}
            isSelfUser={isSelfUser}
            onEdit={(u) => openDrawer(u)}
            onDelete={setDeleteTarget}
          />
        </div>
      )}

      <AdminPasswordDialog
        open={locked}
        defaultUsername={adminLogin}
        message={admin.lockMessage}
        onSubmit={handleUnlock}
        onCancel={() => navigate(-1)}
      />

      <AddExistingDialog
        open={pickerOpen && !locked}
        onClose={() => setPickerOpen(false)}
        loadEveryone={admin.listEveryone}
        onPick={(person) => {
          setPickerOpen(false);
          openDrawer(person, true);
        }}
      />

      {drawer && !catalogLoading && !catalogError && (
        <UserDrawer
          key={drawer.key}
          user={drawer.user}
          existingPerson={drawer.existing}
          catalog={catalog}
          users={users}
          isSelf={!!drawer.user && isSelfUser(drawer.user)}
          onSave={admin.saveUser}
          onClose={() => setDrawer(null)}
        />
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete ${deleteTarget?.full_name || "user"}?`}
        confirmLabel="Delete user"
        destructive
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      >
        <p>
          This removes the login <span className="font-semibold text-foreground">@{deleteTarget?.username}</span> and
          everything attached to it: access to every system, page access, alternate access and WhatsApp settings.
        </p>
        <p>This cannot be undone.</p>
      </ConfirmDialog>
    </div>
  );
}
