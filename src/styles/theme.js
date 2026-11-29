// Theme switch: <html data-theme="..."> set karta hai aur yaad rakhta hai.
// main.jsx mein render se PEHLE initTheme() call hota hai (flash nahi hota).
export const THEMES = [
  { id: "navy", label: "Navy + amber" },
  { id: "forest", label: "Forest + gold" },
  { id: "teal", label: "Navy + teal" },
];
const KEY = "qv-theme";

export function applyTheme(id) {
  const ok = THEMES.some((t) => t.id === id) ? id : "navy";
  document.documentElement.dataset.theme = ok;
  try { localStorage.setItem(KEY, ok); } catch { /* private mode */ }
  return ok;
}

export function currentTheme() {
  try { return localStorage.getItem(KEY) || "navy"; } catch { return "navy"; }
}

export function initTheme() {
  applyTheme(currentTheme());
}
