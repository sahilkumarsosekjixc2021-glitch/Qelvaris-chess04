// Pages tell the coach what the player is looking at, without the coach knowing anything about the pages.
//   useCoachContext("Review", { fen, turningPoint, hideAnswer })
// The coach only reads the entry of the page that is open right now, so a hidden page (Play stays mounted)
// can never leak its state into another page's chat.
import { useEffect } from "react";

const registry = new Map(); // page -> { ctx, s }
const listeners = new Set();
let version = 0;

function emit() {
  version += 1;
  listeners.forEach((fn) => fn());
}

export function setCoachContext(page, ctx) {
  const s = JSON.stringify(ctx ?? {});
  if (registry.get(page)?.s === s) return;
  registry.set(page, { ctx: JSON.parse(s), s });
  emit();
}

export function clearCoachContext(page) {
  if (registry.delete(page)) emit();
}

export const getCoachContext = (page) => registry.get(page)?.ctx ?? null;
export const getCoachVersion = () => version;
export function subscribeCoachContext(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useCoachContext(page, ctx) {
  const s = JSON.stringify(ctx ?? {});
  useEffect(() => {
    setCoachContext(page, JSON.parse(s));
    return () => clearCoachContext(page);
  }, [page, s]);
}
