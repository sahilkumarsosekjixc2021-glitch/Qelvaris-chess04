import { useRef } from "react";
import { useT } from "../i18n/i18n";
import { tx } from "../i18n/pages/settings";
import { THEME_CHOICES, setThemeChoice, useThemeChoice } from "./theme";
import "./ThemeSwitch.css";

/* Preview ke rang inline hain: dark preview light mode me bhi dark hi dikhna chahiye. */
const PREVIEWS = {
  dark: { bg: "rgb(12,17,16)", edge: "rgb(36,48,44)", bar: "rgb(227,176,75)", bar2: "rgb(120,140,130)" },
  light: { bg: "rgb(255,250,241)", edge: "rgb(200,185,150)", bar: "rgb(138,86,20)", bar2: "rgb(170,160,140)" },
};

function Preview({ id }) {
  const p = id === "system" ? PREVIEWS.light : PREVIEWS[id];
  const bg =
    id === "system"
      ? `linear-gradient(115deg, ${PREVIEWS.light.bg} 52%, ${PREVIEWS.dark.bg} 52%)`
      : p.bg;
  return (
    <span className="ts-preview" style={{ background: bg, borderColor: "rgba(120,110,80,.35)" }} aria-hidden="true">
      <i style={{ background: p.bar }} />
      <i style={{ background: p.bar2, height: 5, width: "82%" }} />
      <b style={{ borderColor: id === "system" ? PREVIEWS.dark.edge : p.edge }} />
    </span>
  );
}

export default function ThemeSwitch() {
  useT(); // language badalne par dobara draw
  const choice = useThemeChoice();
  const refs = useRef({});
  const label = { system: tx("System"), dark: tx("Dark"), light: tx("Light") };

  function onKey(e, i) {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = THEME_CHOICES[(i + step + THEME_CHOICES.length) % THEME_CHOICES.length];
    setThemeChoice(next);
    refs.current[next]?.focus();
  }

  return (
    <section className="qs-card ts-card" aria-labelledby="ts-title">
      <div className="qs-eyebrow">{tx("Look")}</div>
      <h2 id="ts-title">{tx("Appearance")}</h2>
      <p className="qs-hint">
        {tx("Pick a theme. “System” follows your phone or computer and changes by itself at night.")}
      </p>

      <div className="ts-grid" role="radiogroup" aria-label={tx("Appearance")}>
        {THEME_CHOICES.map((id, i) => {
          const on = choice === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              ref={(el) => (refs.current[id] = el)}
              className={`ts-opt ${on ? "is-on" : ""}`}
              onClick={() => setThemeChoice(id)}
              onKeyDown={(e) => onKey(e, i)}
            >
              {on && <span className="ts-check" aria-hidden="true">✓</span>}
              <Preview id={id} />
              <span className="ts-name">{label[id]}</span>
            </button>
          );
        })}
      </div>

      <p className="ts-saved" role="status">
        {tx("Saved on this device. Your choice stays when you come back.")}
      </p>
    </section>
  );
}
