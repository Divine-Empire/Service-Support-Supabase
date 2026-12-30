import { useEffect, useState } from "react";
import useAuthStore from "../store/authStore";
import { crmScopeOf, fetchCrmNames } from "../lib/crm";

let cachedNames = null;

// { ready, crm }: crm is the signed-in user's CRM name when their full name matches a CRM
// and they are not an admin (they see only their own tickets + tickets without a CRM),
// otherwise null (they see all).
// ready is false until the CRM list has loaded; callers should hide ticket rows until then.
export function useCrmScope() {
  const user = useAuthStore((s) => s.user);
  const [names, setNames] = useState(cachedNames);

  useEffect(() => {
    if (names) return;
    let alive = true;
    fetchCrmNames().then((list) => {
      cachedNames = list;
      if (alive) setNames(list);
    });
    return () => {
      alive = false;
    };
  }, [names]);

  return { ready: !!names, crm: names ? crmScopeOf(user, names) : null };
}
