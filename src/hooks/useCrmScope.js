import { useEffect, useState } from "react";
import useAuthStore from "../store/authStore";
import { fetchCrmNames, normCrm } from "../lib/crm";

let cachedNames = null;

// { ready, crm }: crm is the signed-in user's CRM name when their full name matches a CRM
// (they see only their own tickets + tickets without a CRM), otherwise null (they see all).
// ready is false until the CRM list has loaded; callers should hide ticket rows until then.
export function useCrmScope() {
  const name = useAuthStore((s) => s.user?.name);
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

  const me = normCrm(name);
  return { ready: !!names, crm: names && me && names.includes(me) ? me : null };
}
