import { useState } from "react";
import { Loader2, Lock } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";

// Blocking "Confirm your admin password" prompt. The user-management RPCs check the
// admin's login on the server, so the password is asked once and kept in memory only.
export default function AdminPasswordDialog({ open, defaultUsername, message, onSubmit, onCancel }) {
  const [username, setUsername] = useState(defaultUsername || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError("Enter your admin username and password.");
      return;
    }
    setBusy(true);
    setError("");
    const result = await onSubmit(username, password);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      setPassword("");
    }
  };

  const shownError = error || message;

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent
        className="max-w-md bg-card [&>button.absolute]:hidden"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
            Confirm your admin password
          </DialogTitle>
          <DialogDescription>
            User management is protected. Enter your admin login to continue. It is kept only while this page is open.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="admin-auth-username">Admin username</Label>
            <Input
              id="admin-auth-username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-auth-password">Admin password</Label>
            <Input
              id="admin-auth-password"
              type="password"
              autoComplete="current-password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={shownError ? true : undefined}
              aria-describedby={shownError ? "admin-auth-error" : undefined}
            />
          </div>
          {shownError && (
            <p id="admin-auth-error" role="alert" className="text-sm text-destructive">
              {shownError}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
              Go back
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
              {busy ? "Verifying..." : "Continue"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
