// Qelvaris theme: dark (default) ya light. Sirf Settings > Appearance se badalta hai.
// <html data-theme="dark|light"> set hota hai. Kuch save nahi hai to hamesha DARK.
import { useEffect, useState } from "react";

const KEY = "qelvaris-theme"; // "dark" | "light" | "system"
const EVENT = "qelvaris-theme-changed";
export const THEME_CHOICES = ["system", "dark", "light"];

let mql = null;
let mqlHandler = null;
let darkThemeColor = null;

export function getThemeChoice() {
  try {
    const v = localStorage.getItem(KEY);
    return THEME_CHOICES.includes(v) ? v : "dark"; // default: dark, user ne kuch chuna hi nahi
  } catch {
    return "dark";
  }
}

function resolve(choice) {
  if (choice === "system") {
    try {
      return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    } catch {
      return "dark";
    }
  }
  return choice === "light" ? "light" : "dark";
}

function paintThemeColor(theme) {
  // PWA / mobile browser ki upar wali bar
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  if (darkThemeColor === null) darkThemeColor = meta.getAttribute("content") || "";
  meta.setAttribute("content", theme === "light" ? "#f5eee0" : darkThemeColor);
}

function listenSystem(on) {
  try {
    if (mql && mqlHandler) mql.removeEventListener("change", mqlHandler);
    mql = null;
    mqlHandler = null;
    if (!on) return;
    mql = window.matchMedia("(prefers-color-scheme: light)");
    mqlHandler = () => applyTheme("system");
    mql.addEventListener("change", mqlHandler);
  } catch {
    /* purane browser: koi baat nahi */
  }
}

export function applyTheme(choice) {
  const theme = resolve(choice);
  document.documentElement.setAttribute("data-theme", theme);
  paintThemeColor(theme);
  return theme;
}

export function setThemeChoice(choice) {
  if (!THEME_CHOICES.includes(choice)) return;
  try {
    localStorage.setItem(KEY, choice);
  } catch {
    /* private mode: is session me chalega, save nahi hoga */
  }
  applyTheme(choice);
  listenSystem(choice === "system");
  window.dispatchEvent(new CustomEvent(EVENT, { detail: choice }));
}

// main.jsx me render se pehle ek baar
export function initTheme() {
  const choice = getThemeChoice();
  applyTheme(choice);
  listenSystem(choice === "system");
}

export function useThemeChoice() {
  const [choice, setChoice] = useState(getThemeChoice);
  useEffect(() => {
    const on = (e) => setChoice(e.detail || getThemeChoice());
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return choice;
}
