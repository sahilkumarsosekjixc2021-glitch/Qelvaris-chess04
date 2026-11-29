import { useState } from "react";

/* Board ke square rang. Board.jsx ye CSS variables padhta hai (--board-light / --board-dark). */
export const BOARD_THEMES = [
  { id: "emerald", name: "Emerald", light: "#d3dad4", dark: "#5f7d6e" },
  { id: "teal", name: "Teal", light: "#b9d4cf", dark: "#34696c" },
  { id: "slate", name: "Slate", light: "#bcc1ca", dark: "#555e6d" },
  { id: "sand", name: "Sand", light: "#d9c4a1", dark: "#8b6a4a" },
  { id: "violet", name: "Violet", light: "#b3a9d2", dark: "#4d4076" },
  { id: "midnight", name: "Midnight", light: "#8ea3b9", dark: "#26364f" },
];

const KEY = "classic-board-theme";

export function useBoardTheme() {
  const [id, setId] = useState(() => {
    try {
      return localStorage.getItem(KEY) || "emerald";
    } catch {
      return "emerald";
    }
  });

  const theme = BOARD_THEMES.find((t) => t.id === id) || BOARD_THEMES[0];

  const choose = (next) => {
    setId(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* storage blocked: choice sirf is visit tak */
    }
  };

  return { theme, choose, vars: { "--board-light": theme.light, "--board-dark": theme.dark, "--board-highlight": "rgba(240, 197, 102, 0.45)" } };
}

export function ThemePicker({ value, onChange }) {
  return (
    <div className="cl-themes" role="group" aria-label="Board theme">
      {BOARD_THEMES.map((t) => (
        <button key={t.id} type="button" className="cl-theme" aria-pressed={value === t.id} onClick={() => onChange(t.id)}>
          <span className="cl-swatch" style={{ "--sw-l": t.light, "--sw-d": t.dark }} aria-hidden="true" />
          {t.name}
        </button>
      ))}
    </div>
  );
}
