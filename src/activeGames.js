import { getLocalJSON, setLocalJSON } from "./storage";
import { BILLING_ENABLED, isProNow } from "./features/billing/billingApi";
import { LIMITS, paywallOn } from "./features/billing/paywallCore";

export { selectActive, isBotGame } from "./activeGamesCore";

/* QV-ROLLING: abhi ke plan ke hisaab se limits.
   - Billing chalu nahi hai (koi kharid nahi sakta): Pro jitni limit, kisi ko lock nahi.
   - Pro hai ya nahi: server (Supabase subscriptions) se. Net na ho to pichla jaana hua plan, warna Free. */

const CACHE_KEY = "plan.pro.cache";
const FRESH_MS = 5 * 60 * 1000;
const WAIT_MS = 2500;

let inflight = null;

const limitsFor = (pro) => (pro ? LIMITS.games.pro : LIMITS.games.free);

function withTimeout(promise, ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      }
    );
  });
}

export async function getGameLimits() {
  if (!paywallOn(BILLING_ENABLED)) return LIMITS.games.pro;

  const cached = getLocalJSON(CACHE_KEY, null);
  if (cached && Date.now() - cached.at < FRESH_MS) return limitsFor(cached.pro);

  if (!inflight) {
    inflight = withTimeout(isProNow(), WAIT_MS).finally(() => {
      inflight = null;
    });
  }

  const pro = await inflight; // true / false / null (pata nahi chala)

  if (pro === true || pro === false) {
    setLocalJSON(CACHE_KEY, { pro, at: Date.now() });
    return limitsFor(pro);
  }

  return limitsFor(Boolean(cached && cached.pro));
}

// Pro lene / cancel ke baad turant naya plan padhne ke liye
export function forgetPlanCache() {
  setLocalJSON(CACHE_KEY, null);
}
