import { Mail, Pencil, Phone, Trash2 } from "lucide-react";
import { Button } from "../../components/ui/button";
import StatusBadge from "../../components/shared/StatusBadge";
import { StatusPill, SystemChips, UserAvatar, WhatsAppSummary, userStatus } from "./components/UserBits";

function Contact({ user, className = "" }) {
  const wa = user.profile?.whatsapp_number;
  const email = user.profile?.email;
  if (!wa && !email) return <span className="text-xs text-muted-foreground">No contact details</span>;
  return (
    <div className={`space-y-0.5 text-xs text-muted-foreground ${className}`}>
      {wa && (
        <div className="flex items-center gap-1.5">
          <Phone className="h-3 w-3 shrink-0" aria-hidden="true" /> {wa}
        </div>
      )}
      {email && (
        <div className="flex min-w-0 items-center gap-1.5">
          <Mail className="h-3 w-3 shrink-0" aria-hidden="true" /> <span className="truncate">{email}</span>
        </div>
      )}
    </div>
  );
}

function Identity({ user, isSelf }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <UserAvatar name={user.full_name} />
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium">{user.full_name || user.username}</span>
          {isSelf && <StatusBadge tone="info">You</StatusBadge>}
        </div>
        <div className="truncate text-xs text-muted-foreground">
          @{user.username}
          {user.profile?.position ? ` · ${user.profile.position}` : ""}
        </div>
      </div>
    </div>
  );
}

function RowActions({ user, isSelf, onEdit, onDelete }) {
  return (
    <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
      <Button type="button" size="icon" variant="ghost" className="h-8 w-8" onClick={() => onEdit(user)} aria-label={`Edit ${user.full_name}`}>
        <Pencil className="text-muted-foreground" />
      </Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
        disabled={isSelf}
        title={isSelf ? "You cannot delete your own account" : undefined}
        onClick={() => onDelete(user)}
        aria-label={isSelf ? `Delete ${user.full_name} (not allowed: this is you)` : `Delete ${user.full_name}`}
      >
        <Trash2 />
      </Button>
    </div>
  );
}

export default function UsersList({ users, catalog, isSelfUser, onEdit, onDelete }) {
  const openOnKey = (user) => (e) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onEdit(user);
    }
  };

  return (
    <>
      {/* Desktop table */}
      <div className="hidden overflow-hidden rounded-lg border bg-card shadow-sm md:block">
        <table className="w-full text-sm">
          <caption className="sr-only">Users and their access</caption>
          <thead className="bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-2.5 font-medium">Name</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Systems</th>
              <th scope="col" className="px-4 py-2.5 font-medium">WhatsApp</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Contact</th>
              <th scope="col" className="w-24 px-4 py-2.5 text-right font-medium"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {users.map((u) => {
              const isSelf = isSelfUser(u);
              return (
                <tr
                  key={u.id}
                  tabIndex={0}
                  onClick={() => onEdit(u)}
                  onKeyDown={openOnKey(u)}
                  className="cursor-pointer align-middle hover:bg-accent/40 focus-visible:bg-accent/40 focus-visible:outline-none"
                >
                  <td className="max-w-[16rem] px-4 py-3"><Identity user={u} isSelf={isSelf} /></td>
                  <td className="px-4 py-3"><SystemChips user={u} catalog={catalog} /></td>
                  <td className="px-4 py-3"><WhatsAppSummary user={u} catalog={catalog} /></td>
                  <td className="max-w-[14rem] px-4 py-3"><Contact user={u} /></td>
                  <td className="px-4 py-3"><RowActions user={u} isSelf={isSelf} onEdit={onEdit} onDelete={onDelete} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="space-y-3 md:hidden">
        {users.map((u) => {
          const isSelf = isSelfUser(u);
          return (
            <li
              key={u.id}
              tabIndex={0}
              onClick={() => onEdit(u)}
              onKeyDown={openOnKey(u)}
              className="cursor-pointer space-y-3 rounded-lg border bg-card p-3 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-start justify-between gap-2">
                <Identity user={u} isSelf={isSelf} />
                <StatusPill status={userStatus(u)} />
              </div>
              <SystemChips user={u} catalog={catalog} />
              <WhatsAppSummary user={u} catalog={catalog} />
              <div className="flex items-end justify-between gap-2">
                <Contact user={u} className="min-w-0" />
                <RowActions user={u} isSelf={isSelf} onEdit={onEdit} onDelete={onDelete} />
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
