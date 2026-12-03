import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase/client";
import useAuthStore from "../store/authStore";

const INTERVAL_MS = 5 * 60 * 1000;

// Re-validates the stored session against app_session: on mount, when the tab becomes
// visible/focused, and every 5 minutes. A null result (access removed) signs the user out;
// any network/RPC error is ignored and never logs anyone out.
export default function useSessionRecheck() {
  const navigate = useNavigate();
  const loginId = useAuthStore((s) => s.user?.id);

  useEffect(() => {
    if (!loginId) return undefined;
    let cancelled = false;

    const check = async () => {
      try {
        const { data, error } = await supabase.rpc("app_session", { p_system: "sss", p_login_id: loginId });
        if (cancelled || error) return;
        const payload = Array.isArray(data) ? data[0] : data;
        if (!payload) {
          useAuthStore.getState().logout();
          navigate("/login", { replace: true });
          return;
        }
        useAuthStore.getState().applySession(payload);
      } catch {
        // offline / transient failure: keep the session
      }
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };

    check();
    const timer = setInterval(check, INTERVAL_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", check);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", check);
    };
  }, [loginId, navigate]);
}
