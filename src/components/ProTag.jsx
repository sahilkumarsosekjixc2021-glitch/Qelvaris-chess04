import { getLang } from "../i18n/i18n";
import D from "../features/billing/paywall.dict";
import { PAYWALL_ON } from "../features/billing/paywall";

// Small "Pro" badge next to a locked thing. Renders nothing while billing is off.
export default function ProTag({ style }) {
  if (!PAYWALL_ON) return null;
  return <span aria-label="Pro" style={{ background: "#f7b538", color: "#080a0f", fontWeight: 800, fontSize: 10, padding: "2px 6px", borderRadius: 5, marginLeft: 6, letterSpacing: ".04em", ...style }}>{(D[getLang()] || D.en).tag}</span>;
}
