// Browser side of the paywall: "am I Pro?", daily usage counters, the upgrade card trigger.
// Every page asks THIS file; the numbers live in paywallCore.js (LIMITS and GATES).
import { useEffect, useState } from "react";
import { BILLING_ENABLED, isProNow } from "./billingApi";
import { getLocalJSON, setLocalJSON, getSetting, setSetting } from "../../storage";
import { getLang } from "../../i18n/i18n";
import D from "./paywall.dict";
import { openItem, addCount, canCount, paywallOn, gateOn, LIMITS } from "./paywallCore";

import { setDepthCap } from "../../lib/depthCap";

// PREVIEW: owner can SEE the locks without PayPal. Open the site once with  ?paywall=preview  to turn it on in THIS browser
// (everyone is treated as a free user, no network, no money). Open  ?paywall=off  to turn it off again.
// It only changes what this browser sees: it can never give anyone Pro, and other visitors are not affected.
const PREVIEW_KEY = "qv-paywall-preview";
function previewOn() {
  try {
    const q = new URLSearchParams(window.location.search).get("paywall");
    if (q === "preview") localStorage.setItem(PREVIEW_KEY, "1");
    if (q === "off") localStorage.removeItem(PREVIEW_KEY);
    return localStorage.getItem(PREVIEW_KEY) === "1";
  } catch { return false; }
}
export const PREVIEW = previewOn();
export function stopPreview() {
  try { localStorage.removeItem(PREVIEW_KEY); } catch { /* ignore */ }
  window.location.replace(window.location.pathname + window.location.hash);
}

// Preview only: forget today's daily counters so you can test the limits again.
export async function resetDaily() {
  for (const k of ["paywall-reviews", "paywall-puzzles", "paywall-practice"]) await setSetting(k, null);
  window.location.reload();
}

export const PAYWALL_ON = PREVIEW || paywallOn(BILLING_ENABLED);

// Same cache activeGames.js uses, so the two never disagree.
const CACHE_KEY = "plan.pro.cache";
const read = () => { const c = getLocalJSON(CACHE_KEY, null); return c && typeof c.pro === "boolean" ? c.pro : null; };

let cached = PREVIEW ? false : PAYWALL_ON ? read() : true; // null = not known yet
const listeners = new Set();
const publish = (v) => { cached = v; listeners.forEach((f) => f(v)); };

// Call after login, logout, buying or cancelling.
export async function refreshPro() {
  if (PREVIEW) return publish(false);
  if (!PAYWALL_ON) return publish(true);
  const v = await isProNow(); // true | false | null (offline / server problem)
  if (v === true || v === false) {
    setLocalJSON(CACHE_KEY, { pro: v, at: Date.now() });
    publish(v);
  } else if (cached === null) {
    publish(read() ?? false);
  }
}

// Not known yet counts as Pro, so a paying user never sees a lock flash.
export const isProSync = () => !PAYWALL_ON || (cached === null ? true : cached);

export function usePro() {
  const [v, setV] = useState(cached);
  useEffect(() => {
    listeners.add(setV);
    if (cached === null) refreshPro();
    return () => listeners.delete(setV);
  }, []);
  return { pro: !PAYWALL_ON || (v === null ? true : v), ready: v !== null };
}

// Is this feature locked for the current user right now? isLocked("explore")
export const isLocked = (gate) => PAYWALL_ON && gateOn(gate) && !isProSync();
// Hook version: re-renders when the plan changes.
export function useLocked(gate) {
  const { pro } = usePro();
  return PAYWALL_ON && gateOn(gate) && !pro;
}

// Middlegame Lab: is lesson number `index` (0-based, in list order) locked for this user?
export const lessonIsLocked = (index) => isLocked("middlegame") && index >= LIMITS.middlegameFree;

// Study / Openings engine: the cap is read at every analysis, so it follows the current plan.
setDepthCap(() => (isLocked("analysis") ? LIMITS.freeDepth : Infinity));

// Engine depth a free player may use (Pro: unchanged).
export const clampDepth = (d) => (isLocked("analysis") ? Math.min(Number(d) || LIMITS.freeDepth, LIMITS.freeDepth) : d);

// ---- daily limits (stored per account in IndexedDB settings) ----
export async function tryOpenDaily(gate, key, id, limit) {
  if (!isLocked(gate)) return true;
  const r = openItem(await getSetting(key, null), id, limit);
  if (r.allowed) await setSetting(key, r.usage);
  return r.allowed;
}
export async function tryCountDaily(gate, key, limit) {
  if (!isLocked(gate)) return true;
  const u = await getSetting(key, null);
  if (!canCount(u, limit)) return false;
  await setSetting(key, addCount(u));
  return true;
}

// ---- upgrade card (drawn by components/UpgradeHost.jsx) ----
// force = true when the user tapped a locked thing (always answer a tap).
// force = false for automatic moments: at most once per reason per visit, never nag.
export function showUpgrade(reason, force = false) {
  if (!PAYWALL_ON) return;
  if (!force) {
    try {
      const k = "qv-upsell-" + reason;
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, "1");
    } catch { /* ignore */ }
  }
  window.dispatchEvent(new CustomEvent("qelvaris-upgrade", { detail: reason }));
}

// Text for lock cards: pt("reviewsBody", { n: 2 })
export function pt(key, vars = {}) {
  const T = (D[getLang()] || D.en).ui || D.en.ui;
  return String(T[key] ?? D.en.ui[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : ""));
}

// The one-line reason text shown in the upgrade card: pw("leaks")
export function pw(reason) {
  const T = D[getLang()] || D.en;
  return T.why[reason] || D.en.why[reason] || "";
}
