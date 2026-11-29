import { useState } from "react";
import { useAuth } from "../context/AuthContext";

/* Forgot password ke 2 screens: (1) email dalo, link bhejo  (2) link se aake naya password set karo.
   Style: Qelvaris dark + gold. */

const S = {
  page: { minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#080a0f", color: "#e8e6df" },
  card: {
    width: "100%", maxWidth: 420, padding: 28, borderRadius: 16,
    border: "1px solid rgba(130,170,190,0.16)",
    background: "linear-gradient(145deg, rgba(20,32,50,0.9), rgba(9,14,24,0.94))",
    boxShadow: "0 18px 44px rgba(0,0,0,0.35)",
  },
  title: { margin: "0 0 6px", fontSize: 24, color: "#f7b538" },
  text: { margin: "0 0 14px", fontSize: 14, opacity: 0.8, lineHeight: 1.5 },
  label: { display: "block", fontSize: 13, margin: "12px 0 6px", opacity: 0.9 },
  input: {
    width: "100%", boxSizing: "border-box", padding: "11px 12px", borderRadius: 10,
    border: "1px solid rgba(130,170,190,0.25)", background: "rgba(255,255,255,0.04)",
    color: "inherit", fontSize: 15,
  },
  btn: {
    width: "100%", marginTop: 18, padding: "12px 14px", borderRadius: 10,
    border: "1px solid #e6aa44", background: "linear-gradient(135deg, #f7c45f, #d99a32)",
    color: "#211607", fontWeight: 700, fontSize: 15, cursor: "pointer",
  },
  link: { marginTop: 14, background: "none", border: 0, color: "#f7b538", cursor: "pointer", fontSize: 14, padding: 0 },
  error: { marginTop: 12, color: "#ff9a94", fontSize: 14 },
  ok: { marginTop: 12, color: "#61d69a", fontSize: 14 },
};

export function ForgotPasswordPage({ onBack }) {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    if (!email.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const { error: err } = await resetPassword(email);
      if (err) setError(err.message);
      else setSent(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={S.page}>
      <form style={S.card} onSubmit={onSubmit}>
        <h1 style={S.title}>Forgot password?</h1>
        <p style={S.text}>Enter your email and we will send you a link to set a new password.</p>

        <label style={S.label} htmlFor="qv-reset-email">Email</label>
        <input
          id="qv-reset-email" style={S.input} type="email" autoComplete="email" autoFocus required
          value={email} onChange={(e) => setEmail(e.target.value)}
        />

        {error && <div role="alert" style={S.error}>{error}</div>}
        {sent && (
          <div role="status" style={S.ok}>
            If an account exists for this email, a reset link is on its way. Check your inbox and spam folder.
          </div>
        )}

        <button type="submit" style={{ ...S.btn, opacity: busy ? 0.6 : 1 }} disabled={busy}>
          {busy ? "Sending..." : sent ? "Send again" : "Send reset link"}
        </button>
        <button type="button" style={S.link} onClick={onBack}>Back to login</button>
      </form>
    </div>
  );
}

export function UpdatePasswordPage() {
  const { updatePassword, signOut } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    if (busy) return;
    if (password.length < 6) return setError("Password must contain at least 6 characters.");
    if (password !== confirm) return setError("The two passwords do not match.");
    setBusy(true);
    setError("");
    try {
      const { error: err } = await updatePassword(password);
      if (err) setError(err.message); /* success par RootApp khud app khol dega */
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={S.page}>
      <form style={S.card} onSubmit={onSubmit}>
        <h1 style={S.title}>Set a new password</h1>
        <p style={S.text}>Choose a new password for your Qelvaris account.</p>

        <label style={S.label} htmlFor="qv-new-pass">New password</label>
        <input
          id="qv-new-pass" style={S.input} type="password" autoComplete="new-password" autoFocus required
          value={password} onChange={(e) => setPassword(e.target.value)}
        />
        <label style={S.label} htmlFor="qv-new-pass2">Confirm password</label>
        <input
          id="qv-new-pass2" style={S.input} type="password" autoComplete="new-password" required
          value={confirm} onChange={(e) => setConfirm(e.target.value)}
        />

        {error && <div role="alert" style={S.error}>{error}</div>}

        <button type="submit" style={{ ...S.btn, opacity: busy ? 0.6 : 1 }} disabled={busy}>
          {busy ? "Saving..." : "Save new password"}
        </button>
        <button type="button" style={S.link} onClick={signOut}>Cancel</button>
      </form>
    </div>
  );
}
