// Tiny hook so the paywall can limit engine depth without study/ importing the app (keeps node tests simple).
let cap = () => Infinity;
export function setDepthCap(fn) {
  cap = typeof fn === "function" ? fn : () => Infinity;
}
export const capDepth = (d) => Math.min(Number(d) || 12, cap());
