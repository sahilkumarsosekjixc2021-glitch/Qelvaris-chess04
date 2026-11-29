import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import { supabase } from "../lib/supabase";

const AuthContext = createContext(null);

/* Reset-link se aaye ho? Supabase URL saaf kare, usse pehle hi check kar lo (module load par). */
const OPENED_FROM_RESET_LINK =
  typeof window !== "undefined" &&
  /type=recovery/.test(window.location.hash + window.location.search);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  /* true = user reset-link se aaya hai aur use naya password set karna hai */
  const [recovering, setRecovering] = useState(OPENED_FROM_RESET_LINK);

  useEffect(() => {
    let mounted = true;

    async function loadSession() {
      const { data, error } = await supabase.auth.getSession();

      if (!mounted) return;

      if (error) {
        console.error("Session error:", error.message);
      }

      setUser(data?.session?.user ?? null);
      setLoading(false);
    }

    loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (mounted) {
        if (event === "PASSWORD_RECOVERY") setRecovering(true);
        setUser(session?.user ?? null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  async function signUp({ email, password, username, displayName }) {
    return await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          username: username.toLowerCase(),
          display_name: displayName,
        },
      },
    });
  }

  async function signIn({ email, password }) {
    setRecovering(false);
    return await supabase.auth.signInWithPassword({
      email,
      password,
    });
  }

  async function signOut() {
    setRecovering(false);
    return await supabase.auth.signOut();
  }

  /* Forgot password: email par reset link bhejo */
  async function resetPassword(email) {
    return await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin,
    });
  }

  /* Reset-link wale user ka naya password set karo */
  async function updatePassword(newPassword) {
    const result = await supabase.auth.updateUser({ password: newPassword });
    if (!result.error) setRecovering(false);
    return result;
  }

  const value = {
    user,
    loading,
    recovering,
    signUp,
    signIn,
    signOut,
    resetPassword,
    updatePassword,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}