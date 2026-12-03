import { SYSTEM_KEYS } from "../catalog";
import { newAccess } from "../diff";
import SystemCard from "./SystemCard";

export default function SystemsTab({ draft, catalog, users, onPatchSystem, onSetSystem }) {
  // Other people who can use the Engineer Dashboard (candidates for alternate access).
  const edsCandidates = users.filter(
    (u) => u.id !== draft.id && u.access?.eds?.enabled
  );

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Each card is one system. Give or remove access, choose the role and the pages this person can open.
      </p>
      {SYSTEM_KEYS.map((key) => (
        <SystemCard
          key={key}
          system={catalog.systems[key]}
          access={draft.access[key]}
          personName={draft.full_name.trim()}
          edsCandidates={edsCandidates}
          onPatch={(patch) => onPatchSystem(key, patch)}
          onGive={() => onSetSystem(key, newAccess(key, catalog))}
          onRemove={() => onSetSystem(key, { ...draft.access[key], enabled: false })}
        />
      ))}
    </div>
  );
}
