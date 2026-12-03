import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../lib/supabase/client";
import { buildCatalog, SYSTEM_KEYS } from "./catalog";

export const isAuthError = (error) =>
  error?.code === "42501" || /not authorized/i.test(error?.message || "");

/**
 * Admin-only user management data. The RPCs verify the caller with the admin's own
 * username + password, so the credentials are held in a ref (memory only, never stored)
 * and the hook flips back to `locked` whenever the server rejects them.
 */
export function useAdminUsers() {
  const credsRef = useRef(null);
  const [locked, setLocked] = useState(true);
  const [lockMessage, setLockMessage] = useState("");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [catalogRows, setCatalogRows] = useState([]);
  const [catalogError, setCatalogError] = useState("");
  const [catalogLoading, setCatalogLoading] = useState(true);

  const catalog = useMemo(() => buildCatalog(catalogRows), [catalogRows]);

  const adminArgs = () => ({
    p_admin_username: credsRef.current?.username ?? "",
    p_admin_password: credsRef.current?.password ?? "",
  });

  const relock = useCallback((message) => {
    credsRef.current = null;
    setLockMessage(message);
    setLocked(true);
  }, []);

  // Runs an RPC with the admin credentials; a rejected login re-prompts for the password.
  const call = useCallback(
    async (fn, args = {}) => {
      const { data, error } = await supabase.rpc(fn, { ...adminArgs(), ...args });
      if (error) {
        if (isAuthError(error)) relock("Your admin login was not accepted. Please confirm it again.");
        throw error;
      }
      return data;
    },
    [relock]
  );

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError("");
    const { data, error } = await supabase
      .from("app_catalog")
      .select("id,kind,system,key,label,grp,sort,meta,is_active")
      .in("system", SYSTEM_KEYS)
      .eq("is_active", true)
      .order("sort");
    if (error) setCatalogError(error.message || "Could not load the access catalog");
    else setCatalogRows(data || []);
    setCatalogLoading(false);
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const data = await call("app_admin_list_users", { p_include_lto_only: false });
      setUsers(Array.isArray(data) ? data : []);
    } catch (error) {
      if (!isAuthError(error)) setLoadError(error.message || "Could not load users");
    } finally {
      setLoading(false);
    }
  }, [call]);

  // Verifies the credentials by listing users; returns { ok, message }.
  const unlock = useCallback(async (username, password) => {
    const creds = { username: username.trim(), password };
    try {
      const { data, error } = await supabase.rpc("app_admin_list_users", {
        p_admin_username: creds.username,
        p_admin_password: creds.password,
        p_include_lto_only: false,
      });
      if (error) throw error;
      credsRef.current = creds;
      setUsers(Array.isArray(data) ? data : []);
      setLoadError("");
      setLockMessage("");
      setLocked(false);
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        message: isAuthError(error)
          ? "Invalid admin credentials."
          : "Could not verify your login. Please try again.",
      };
    }
  }, []);

  const saveUser = useCallback(
    async (payload) => {
      const saved = await call("app_admin_save_user", { p_user: payload });
      await refresh();
      return saved;
    },
    [call, refresh]
  );

  const deleteUser = useCallback(
    async (id) => {
      await call("app_admin_delete_user", { p_login_id: id });
      await refresh();
    },
    [call, refresh]
  );

  // Everyone, including people who only have LTO access (for "Add an existing person").
  const listEveryone = useCallback(
    async () => {
      const data = await call("app_admin_list_users", { p_include_lto_only: true });
      return Array.isArray(data) ? data : [];
    },
    [call]
  );

  return {
    locked,
    lockMessage,
    users,
    loading,
    loadError,
    catalog,
    catalogError,
    catalogLoading,
    loadCatalog,
    unlock,
    refresh,
    saveUser,
    deleteUser,
    listEveryone,
  };
}
