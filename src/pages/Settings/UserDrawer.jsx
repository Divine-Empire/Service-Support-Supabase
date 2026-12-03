import { useMemo, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Loader2, X } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import StatusBadge from "../../components/shared/StatusBadge";
import { useToast } from "../../hooks/use-toast";
import ConfirmDialog from "./components/ConfirmDialog";
import { StatusPill, UserAvatar, userStatus } from "./components/UserBits";
import ReviewDialog from "./ReviewDialog";
import ProfileTab from "./tabs/ProfileTab";
import SystemsTab from "./tabs/SystemsTab";
import WhatsAppTab from "./tabs/WhatsAppTab";
import BankTab from "./tabs/BankTab";
import { SYSTEM_KEYS } from "./catalog";
import { TAB_OF_FIELD, buildPayload, computeChanges, makeDraft, validate } from "./diff";
import { isAuthError } from "./useAdminUsers";

const KEYFRAMES = `
@keyframes settings-drawer-in { from { transform: translateX(100%); } to { transform: translateX(0); } }
@keyframes settings-overlay-in { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .settings-drawer, .settings-overlay { animation: none !important; } }
`;

const TAB_TRIGGER =
  "rounded-none border-b-2 border-transparent px-3 py-2.5 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none";

/**
 * Right-side drawer to create / edit one user. Mount it with a fresh `key` per session:
 * the draft is initialised once from `user`.
 */
export default function UserDrawer({ user, existingPerson, catalog, users, isSelf, onSave, onClose }) {
  const { toast } = useToast();
  const isCreate = !user;
  const [original] = useState(() => makeDraft(user, catalog));
  const [draft, setDraft] = useState(original);
  const [tab, setTab] = useState("profile");
  const [touched, setTouched] = useState(() => new Set());
  const [showAll, setShowAll] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [reviewOpen, setReviewOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const contentRef = useRef(null);

  const nameOf = (id) => users.find((u) => u.id === id)?.full_name || "Unknown user";
  const changes = useMemo(
    () => computeChanges(original, draft, { catalog, nameOf }),
    // nameOf only reads `users`
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [original, draft, catalog, users]
  );
  const errors = useMemo(
    () => ({ ...validate(draft, original, users, isCreate), ...serverErrors }),
    [draft, original, users, isCreate, serverErrors]
  );
  const errorKeys = Object.keys(errors);
  const visibleErrors = Object.fromEntries(
    errorKeys.filter((k) => showAll || touched.has(k) || serverErrors[k]).map((k) => [k, errors[k]])
  );
  const tabHasError = (name) => Object.keys(visibleErrors).some((k) => TAB_OF_FIELD[k] === name);
  const dirty = changes.length > 0;
  const enabledCount = SYSTEM_KEYS.filter((k) => draft.access[k].enabled).length;

  const touch = (field) => setTouched((prev) => (prev.has(field) ? prev : new Set(prev).add(field)));
  const setField = (field, value) => {
    setDraft((d) => ({ ...d, [field]: value }));
    if (serverErrors[field]) setServerErrors(({ [field]: _gone, ...rest }) => rest);
  };
  const setProfile = (field, value) => setDraft((d) => ({ ...d, profile: { ...d.profile, [field]: value } }));
  const setBank = (field, value) => setDraft((d) => ({ ...d, bank: { ...d.bank, [field]: value } }));
  const setSystem = (key, value) => setDraft((d) => ({ ...d, access: { ...d.access, [key]: value } }));
  const patchSystem = (key, patch) =>
    setDraft((d) => ({ ...d, access: { ...d.access, [key]: { ...d.access[key], ...patch } } }));

  const requestClose = () => {
    if (saving) return;
    if (dirty) setDiscardOpen(true);
    else onClose();
  };

  const jumpToFirstError = () => {
    setShowAll(true);
    const first = errorKeys.find((k) => TAB_OF_FIELD[k]);
    if (first) setTab(TAB_OF_FIELD[first]);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (saving || !dirty) return;
    if (errorKeys.length) {
      jumpToFirstError();
      return;
    }
    setReviewOpen(true);
  };

  const confirmSave = async () => {
    setSaving(true);
    try {
      await onSave(buildPayload(original, draft, changes));
      toast({ title: isCreate ? "User created" : "Changes saved", description: `${draft.full_name.trim()} was saved.`, variant: "success" });
      onClose();
    } catch (error) {
      setReviewOpen(false);
      if (isAuthError(error)) return; // the password prompt takes over; the draft stays
      const message = error?.message || "Could not save the user";
      toast({ title: "Could not save", description: message, variant: "destructive" });
      if (/username/i.test(message)) {
        setServerErrors((s) => ({ ...s, username: message }));
        setShowAll(true);
        setTab("profile");
      }
    } finally {
      setSaving(false);
    }
  };

  const displayName = draft.full_name.trim() || (isCreate ? "New user" : "Unnamed user");
  const title = isCreate ? "Add user" : existingPerson ? "Give access" : "Edit user";

  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && requestClose()}>
      <DialogPrimitive.Portal>
        <style>{KEYFRAMES}</style>
        <DialogPrimitive.Overlay
          className="settings-overlay fixed inset-0 z-50 bg-black/50"
          style={{ animation: "settings-overlay-in 150ms ease-out" }}
        />
        <DialogPrimitive.Content
          ref={contentRef}
          aria-describedby="user-drawer-desc"
          onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            contentRef.current?.querySelector("input:not([readonly])")?.focus();
          }}
          className="settings-drawer fixed inset-y-0 right-0 z-50 flex h-full w-full flex-col border-l bg-background shadow-xl focus:outline-none sm:max-w-[720px]"
          style={{ animation: "settings-drawer-in 200ms ease-out" }}
        >
          <DialogPrimitive.Description id="user-drawer-desc" className="sr-only">
            {title}. Use the tabs for profile, systems, WhatsApp and bank details. Press Escape to close.
          </DialogPrimitive.Description>

          <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
            <header className="flex items-start gap-3 border-b px-4 py-3 sm:px-6">
              <UserAvatar name={displayName} className="h-11 w-11 text-base" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</p>
                <DialogPrimitive.Title className="truncate text-lg font-semibold leading-tight">
                  {displayName}
                </DialogPrimitive.Title>
                <p className="truncate text-sm text-muted-foreground">
                  {draft.username.trim() ? `@${draft.username.trim()}` : "No username yet"}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <StatusPill status={userStatus(draft)} />
                  {isSelf && <StatusBadge tone="info">You</StatusBadge>}
                  {dirty && <StatusBadge tone="warning">Unsaved changes</StatusBadge>}
                </div>
              </div>
              <button
                type="button"
                onClick={requestClose}
                aria-label="Close"
                className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col">
              <div className="border-b px-2 sm:px-4">
                <TabsList className="h-auto w-full justify-start gap-0 overflow-x-auto rounded-none bg-transparent p-0">
                  <TabsTrigger value="profile" className={TAB_TRIGGER}>
                    Profile
                    {tabHasError("profile") && <span className="ml-1.5 h-2 w-2 rounded-full bg-destructive" aria-label="has errors" />}
                  </TabsTrigger>
                  <TabsTrigger value="systems" className={TAB_TRIGGER}>
                    Systems
                    <span className="ml-1.5 rounded-full bg-secondary px-1.5 text-xs text-secondary-foreground">{enabledCount}</span>
                  </TabsTrigger>
                  <TabsTrigger value="whatsapp" className={TAB_TRIGGER}>WhatsApp</TabsTrigger>
                  <TabsTrigger value="bank" className={TAB_TRIGGER}>
                    Bank
                    {tabHasError("bank") && <span className="ml-1.5 h-2 w-2 rounded-full bg-destructive" aria-label="has errors" />}
                  </TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="profile" className="mt-0 min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
                <ProfileTab
                  draft={draft}
                  isCreate={isCreate}
                  errors={visibleErrors}
                  onTouch={touch}
                  onChange={setField}
                  onProfileChange={setProfile}
                />
              </TabsContent>
              <TabsContent value="systems" className="mt-0 min-h-0 flex-1 overflow-y-auto bg-muted/30 p-4 sm:p-6">
                <SystemsTab
                  draft={draft}
                  catalog={catalog}
                  users={users}
                  onPatchSystem={patchSystem}
                  onSetSystem={setSystem}
                />
              </TabsContent>
              <TabsContent value="whatsapp" className="mt-0 min-h-0 flex-1 overflow-y-auto bg-muted/30 p-4 sm:p-6">
                <WhatsAppTab
                  draft={draft}
                  catalog={catalog}
                  onPatchSystem={patchSystem}
                  onGoProfile={() => setTab("profile")}
                  onGoSystems={() => setTab("systems")}
                />
              </TabsContent>
              <TabsContent value="bank" className="mt-0 min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
                <BankTab
                  draft={draft}
                  errors={visibleErrors}
                  onTouch={touch}
                  onBankChange={setBank}
                  onGoSystems={() => setTab("systems")}
                />
              </TabsContent>
            </Tabs>

            <footer className="flex flex-wrap items-center justify-between gap-2 border-t bg-background px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
              <div className="text-sm" aria-live="polite">
                {errorKeys.length > 0 && dirty ? (
                  <button type="button" onClick={jumpToFirstError} className="font-medium text-destructive underline-offset-2 hover:underline">
                    {errorKeys.length} {errorKeys.length === 1 ? "field needs" : "fields need"} attention
                  </button>
                ) : (
                  <span className={dirty ? "font-medium" : "text-muted-foreground"}>
                    {dirty ? `${changes.length} ${changes.length === 1 ? "change" : "changes"}` : "No changes"}
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={requestClose} disabled={saving}>
                  Cancel
                </Button>
                <Button type="submit" disabled={!dirty || errorKeys.length > 0 || saving}>
                  {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
                  Save changes
                </Button>
              </div>
            </footer>
          </form>

          <ReviewDialog
            open={reviewOpen}
            changes={changes}
            catalog={catalog}
            personName={draft.full_name.trim()}
            busy={saving}
            onBack={() => setReviewOpen(false)}
            onConfirm={confirmSave}
          />
          <ConfirmDialog
            open={discardOpen}
            title="Discard unsaved changes?"
            confirmLabel="Discard changes"
            cancelLabel="Keep editing"
            destructive
            onCancel={() => setDiscardOpen(false)}
            onConfirm={onClose}
          >
            <p>You have {changes.length} unsaved {changes.length === 1 ? "change" : "changes"}. They will be lost.</p>
          </ConfirmDialog>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
