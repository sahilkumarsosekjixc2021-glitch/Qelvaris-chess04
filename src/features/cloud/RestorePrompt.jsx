import { useEffect, useState } from "react";
import { getCloudInfo, getLocalStatus, previewRestore, restoreBackup } from "./cloud";

// Shown once after login ONLY when this device has no games yet but the account has a cloud backup.
// (New phone / new browser / cleared site data.) Silent otherwise, and never blocks the app.
export default function RestorePrompt() {
  const [offer, setOffer] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (sessionStorage.getItem("qv-restore-dismissed") === "1") return;
        const local = await getLocalStatus();
        if (local.summary.games > 0 || local.lastSyncAt) return;
        const cloud = await getCloudInfo();
        if (!cloud) return;
        if (alive) setOffer(cloud);
      } catch {
        /* offline or not set up: stay silent */
      }
    })();
    return () => { alive = false; };
  }, []);

  if (!offer) return null;

  async function restore() {
    setBusy(true);
    setErr("");
    try {
      const preview = await previewRestore();
      await restoreBackup(preview, "replace");
      window.location.reload();
    } catch (e) {
      console.error("Restore prompt failed:", e);
      setErr("Could not restore. Check your connection and try again, or use Settings → Cloud backup.");
      setBusy(false);
    }
  }

  function dismiss() {
    try { sessionStorage.setItem("qv-restore-dismissed", "1"); } catch { /* ignore */ }
    setOffer(null);
  }

  return (
    <div
      role="dialog"
      aria-label="Restore your data"
      style={{
        position: "fixed", left: 16, right: 16, bottom: 16, zIndex: 50, maxWidth: 460, margin: "0 auto",
        background: "#0b1220", border: "1px solid rgba(79,209,197,.4)", borderRadius: 14, padding: 16,
        color: "#eef1f6", boxShadow: "0 12px 40px rgba(0,0,0,.5)",
      }}
    >
      <strong>We found a backup of your data</strong>
      <p style={{ margin: "6px 0 12px", fontSize: 14, color: "#8c97ab" }}>
        Saved {new Date(offer.updatedAt).toLocaleString()}. This device has no games yet. Restore your games, training and progress?
      </p>
      {err && <p role="alert" style={{ margin: "0 0 10px", fontSize: 13, color: "#ff7d7d" }}>{err}</p>}
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" className="qs-btn qs-btn--gold" onClick={restore} disabled={busy}>
          {busy ? "Restoring…" : "Restore"}
        </button>
        <button type="button" className="qs-btn" onClick={dismiss} disabled={busy}>Not now</button>
      </div>
    </div>
  );
}
