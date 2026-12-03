import { create } from "zustand";
import { persist } from "zustand/middleware";
import { supabase } from "../lib/supabase/client";
import { clearColumnPrefs } from "../lib/columnPrefs";
import { clearSessionFilters } from "../lib/sessionFilters";

// Map an app_login / app_session payload to the persisted user shape.
// username/name = the person's full name (written into cre_name/updated_by rows);
// loginName = the real sign-in username.
export function payloadToUser(p) {
  return {
    id: p.login_id,
    loginId: p.login_id,
    loginName: p.username,
    username: p.full_name,
    name: p.full_name,
    role: p.role,
    page: p.pages || [],
    alternate: p.alternate_access || [],
    whatsappEnabled: !!p.whatsapp_enabled,
    services: p.services || [],
    profile: p.profile || {},
  };
}

const useAuthStore = create(
  persist(
    (set, get) => ({
      isAuthenticated: false,
      user: null,
      isLoading: false,

      login: async (username, password) => {
        set({ isLoading: true });

        try {
          const { data, error } = await supabase.rpc("app_login", {
            p_system: "sss",
            p_username: username,
            p_password: password,
          });

          if (error) throw error;

          const payload = Array.isArray(data) ? data[0] : data;

          if (!payload) {
            set({ isLoading: false });
            return false;
          }

          localStorage.setItem("currentUsername", payload.full_name);

          set({
            isAuthenticated: true,
            user: payloadToUser(payload),
            isLoading: false,
          });
          return true;
        } catch (error) {
          console.error("Login error:", error);
          set({ isLoading: false });
          return false;
        }
      },

      // Refresh the stored user from an app_session payload; no-op when nothing changed.
      applySession: (payload) => {
        const next = payloadToUser(payload);
        if (JSON.stringify(next) === JSON.stringify(get().user)) return;
        localStorage.setItem("currentUsername", payload.full_name);
        set({ user: next });
      },

      logout: () => {
        localStorage.removeItem("currentUsername");
        clearColumnPrefs();
        clearSessionFilters();
        set({
          isAuthenticated: false,
          user: null,
          isLoading: false,
        });
      },

      // Get current user info
      getCurrentUser: () => {
        return get().user;
      },

      // Check if user has specific role
      hasRole: (role) => {
        const user = get().user;
        return user && user.role === role;
      },

      // Check if user is admin
      isAdmin: () => {
        const user = get().user;
        return user && user.role === "admin";
      },

      // Check if user is engineer
      isEngineer: () => {
        const user = get().user;
        return user && user.role === "engineer";
      },
    }),
    {
      name: "o2d-auth-storage",
      // Only persist authentication state, not loading state
      partialize: (state) => ({
        isAuthenticated: state.isAuthenticated,
        user: state.user,
      }),
    }
  )
);

export default useAuthStore;
