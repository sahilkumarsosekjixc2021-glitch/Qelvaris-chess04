import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import "./AuthPage.css";

export default function AuthPage() {
  const { signIn, signUp } = useAuth();

  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setMessage("");
    setBusy(true);

    try {
      if (mode === "register") {
        const cleanUsername = username.trim().toLowerCase();

        if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
          throw new Error(
            "Username must be 3–20 characters: lowercase letters, numbers or underscore."
          );
        }

        if (password.length < 6) {
          throw new Error("Password must contain at least 6 characters.");
        }

        const { data, error: authError } = await signUp({
          email: email.trim(),
          password,
          username: cleanUsername,
          displayName: displayName.trim(),
        });

        if (authError) throw authError;

        if (data.session) {
          setMessage("Account created successfully!");
        } else {
          setMessage(
            "Registration successful! Check your email and confirm your account before logging in."
          );
        }
      } else {
        const { error: authError } = await signIn({
          email: email.trim(),
          password,
        });

        if (authError) throw authError;
      }
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-screen">
      <div className="auth-glow auth-glow-one" />
      <div className="auth-glow auth-glow-two" />

      <section className="auth-card">
        <div className="auth-brand">
          <div className="auth-brand-icon">♛</div>
          <div>
            <h1>QELVARIS</h1>
            <p>CHESS • THINK BEYOND</p>
          </div>
        </div>

        <div className="auth-heading">
          <span className="auth-eyebrow">YOUR CHESS JOURNEY</span>
          <h2>
            {mode === "login" ? "Welcome back." : "Create your account."}
          </h2>
          <p>
            {mode === "login"
              ? "Sign in to continue your journey."
              : "Join Qelvaris and start improving your game."}
          </p>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={mode === "login" ? "active" : ""}
            onClick={() => {
              setMode("login");
              setError("");
              setMessage("");
            }}
          >
            Sign In
          </button>

          <button
            type="button"
            className={mode === "register" ? "active" : ""}
            onClick={() => {
              setMode("register");
              setError("");
              setMessage("");
            }}
          >
            Create Account
          </button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === "register" && (
            <>
              <label>
                Display Name
                <input
                  type="text"
                  placeholder="Your name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={40}
                  required
                />
              </label>

              <label>
                Username
                <input
                  type="text"
                  placeholder="e.g. chessmaster_01"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  minLength={3}
                  maxLength={20}
                  required
                />
                <small>3–20 characters. Letters, numbers and _ only.</small>
              </label>
            </>
          )}

          <label>
            Email Address
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </label>

          {error && <div className="auth-error">{error}</div>}
          {message && <div className="auth-success">{message}</div>}

          <button className="auth-submit" type="submit" disabled={busy}>
            {busy
              ? "Please wait..."
              : mode === "login"
                ? "Sign In →"
                : "Create Account →"}
          </button>
        </form>

        <p className="auth-footer">
          By continuing, you agree to use Qelvaris responsibly.
        </p>
      </section>
    </main>
  );
}