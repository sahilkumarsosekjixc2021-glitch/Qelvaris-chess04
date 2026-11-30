import { getSetting } from "./storage";

/*
  Ek hi jagah jahan se "analysis depth" milta hai.
  Pehle Settings "analysis-depth" likhta tha, par Connect "engineDepth" padhta tha (jo koi likhta hi nahi),
  isliye Settings mein depth badalne ka import par koi asar nahi hota tha.
*/
export const MIN_DEPTH = 12; // isse kam depth par good moves galat "mistake" dikhte hain
export const MAX_DEPTH = 20;
export const DEFAULT_ANALYSIS_DEPTH = 14;
export const IMPORT_MAX_DEPTH = 14; // 30-100 games ek saath: gehra depth bahut dhima padta hai

export const clampDepth = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_ANALYSIS_DEPTH;
  return Math.max(MIN_DEPTH, Math.min(MAX_DEPTH, Math.round(n)));
};

export async function resolveDepth() {
  const saved = Number(await getSetting("analysis-depth", null)) || Number(await getSetting("engineDepth", null));
  return clampDepth(saved || DEFAULT_ANALYSIS_DEPTH);
}

export const importDepth = (depth) => Math.min(clampDepth(depth), IMPORT_MAX_DEPTH);
