import { useEffect, useRef, useState } from "react";
import { getLang } from "../i18n/i18n";
import D from "../features/billing/paywall.dict";
import { PRICE_LABEL } from "../features/billing/billingApi";
import { PREVIEW, stopPreview, resetDaily } from "../features/billing/paywall";

// Mount once near the top of the app. Shows one calm card when a locked thing is tapped.
export default function UpgradeHost() {
  const [reason, setReason] = useState(null);
  const btn = useRef(null);

  useEffect(() => {
    const on = (e) => setReason(e.detail || "reviews");
    window.addEventListener("qelvaris-upgrade", on);
    return () => window.removeEventListener("qelvaris-upgrade", on);
  }, []);
  useEffect(() => {
    if (!reason) return undefined;
    btn.current?.focus();
    const key = (e) => { if (e.key === "Escape") setReason(null); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [reason]);

  const pillStyle = { padding: "6px 12px", borderRadius: 999, border: "1px solid #3a3320", background: "#10131a", color: "#f7b538", fontSize: 12, fontWeight: 700, cursor: "pointer" };
  const previewPill = PREVIEW ? (
    <div style={{ position: "fixed", left: 12, bottom: 12, zIndex: 10001, display: "flex", gap: 6 }}>
      <button type="button" onClick={resetDaily} style={pillStyle} title="Forget today's daily counters (reviews, puzzles, practice)">Reset today's limits</button>
      <button type="button" onClick={stopPreview} style={pillStyle} title="Turn the paywall preview off in this browser">Paywall preview ON · turn off</button>
    </div>
  ) : null;
  if (!reason) return previewPill;
  const T = D[getLang()] || D.en;
  const go = () => {
    setReason(null);
    window.dispatchEvent(new CustomEvent("qelvaris-navigate", { detail: "Settings" }));
  };
  return (
    <>
    {previewPill}
    <div onClick={() => setReason(null)} style={{ position: "fixed", inset: 0, zIndex: 10000, background: "rgba(0,0,0,.6)", display: "grid", placeItems: "center", padding: 16 }}>
      <div role="dialog" aria-modal="true" aria-label={T.title} onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 400, width: "100%", background: "#10131a", color: "#e8e6df", border: "1px solid #3a3320", borderRadius: 16, padding: 22 }}>
        <span style={{ background: "#f7b538", color: "#080a0f", fontWeight: 800, fontSize: 12, padding: "3px 8px", borderRadius: 6 }}>{T.tag}</span>
        <h2 style={{ margin: "12px 0 6px", fontSize: 20 }}>{T.title}</h2>
        <p style={{ margin: "0 0 12px", lineHeight: 1.5, color: "#b9bcc6" }}>{T.why[reason] || T.why.reviews}</p>
        <ul style={{ margin: "0 0 16px", paddingLeft: 18, lineHeight: 1.7 }}>{T.perks.map((p) => <li key={p}>{p}</li>)}</ul>
        {PRICE_LABEL && <p style={{ margin: "0 0 14px", fontWeight: 700 }}>{PRICE_LABEL}</p>}
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button onClick={() => setReason(null)} style={{ padding: "9px 14px", borderRadius: 8, border: "1px solid #444", background: "transparent", color: "#e8e6df", cursor: "pointer" }}>{T.later}</button>
          <button ref={btn} onClick={go} style={{ padding: "9px 16px", borderRadius: 8, border: 0, background: "#f7b538", color: "#080a0f", fontWeight: 700, cursor: "pointer" }}>{T.go}</button>
        </div>
      </div>
    </div>
    </>
  );
}
