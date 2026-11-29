import { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "../context/AuthContext";
import AuthPage from "./AuthPage";
import Landing from "../landing/Landing"; // QV-LANDING
import { ForgotPasswordPage, UpdatePasswordPage } from "./ResetPages";
import App from "../App";
import { CONFIG_PROBLEM } from "../lib/supabase";
import { setStorageUser } from "../storage"; // QV-ACCOUNT

function AppContent() {
  const { user, loading, recovering } = useAuth();
  const [showForgot, setShowForgot] = useState(false);

  /* QV-LANDING: logged-out visitors see the landing page first (with the free Quick Scan).
     Someone who has signed in on this device before goes straight to the sign-in screen. */
  const [stage, setStage] = useState(() => {
    try {
      return localStorage.getItem("qv-returning") ? "auth" : "landing";
    } catch {
      return "landing";
    }
  });
  const [authMode, setAuthMode] = useState("login");
  const openAuth = (mode) => {
    setAuthMode(mode);
    setStage("auth");
    window.scrollTo(0, 0);
  };

  /* QV-ACCOUNT: har account ka apna database. App tab hi khulti hai jab is account ka storage taiyar ho. */
  const userId = user?.id ?? null;
  const [storageFor, setStorageFor] = useState(undefined);
  useEffect(() => {
    if (loading) return undefined;
    let alive = true;
    setStorageUser(userId)
      .catch((error) => console.error("Could not switch storage user:", error))
      .finally(() => {
        if (alive) setStorageFor(userId ?? "none");
      });
    return () => {
      alive = false;
    };
  }, [loading, userId]);
  useEffect(() => {
    if (!userId) return;
    try {
      localStorage.setItem("qv-returning", "1"); // QV-LANDING
    } catch {
      /* ignore */
    }
  }, [userId]);
  const storageReady = !loading && storageFor === (userId ?? "none");

  if (loading || (user && !storageReady)) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#080a0f",
          color: "#f7b538",
          fontSize: "14px",
        }}
      >
        Loading Qelvaris...
      </div>
    );
  }

  /* Reset-link se aaya hua user: pehle naya password set karwao */
  if (user && recovering) {
    return <UpdatePasswordPage />;
  }

  if (!user) {
    if (showForgot) {
      return <ForgotPasswordPage onBack={() => setShowForgot(false)} />;
    }
    if (stage === "landing") {
      return <Landing onStart={() => openAuth("register")} onSignIn={() => openAuth("login")} />;
    }
    return (
      <AuthPage
        key={authMode}
        initialMode={authMode}
        onBack={() => {
          setStage("landing");
          window.scrollTo(0, 0);
        }}
        onForgot={() => setShowForgot(true)}
      />
    );
  }

  return <App key={user.id} />;
}

export default function RootApp() {
  if (CONFIG_PROBLEM) {
    return (
      <div role="alert" style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#080a0f", color: "#e8e6df", padding: 24, textAlign: "center" }}>
        <div style={{ maxWidth: 480 }}>
          <h2 style={{ color: "#f7b538" }}>Qelvaris is not configured</h2>
          <p style={{ opacity: 0.85 }}>{CONFIG_PROBLEM}</p>
        </div>
      </div>
    );
  }
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}