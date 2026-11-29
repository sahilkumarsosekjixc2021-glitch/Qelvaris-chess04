import { useEffect, useRef, useState } from "react";
import pawnWhite from "./assets/pawn-w.webp";
import pawnBlack from "./assets/pawn-b.webp";
import "./ModeSetup.css";

/*
 * ModeSetup: ek hi setup screen, har game mode ke liye.
 * Sirf text, colors aur background props se badalte hain.
 */

const line = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

function Glyph({ children }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

const GamepadGlyph = () => (
  <Glyph>
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M7 6h10c3.5 0 5 4 5 8.5 0 2.5-1 4-2.7 4-1.8 0-2.8-2-4.3-3H9c-1.5 1-2.5 3-4.3 3C3 18.5 2 17 2 14.5 2 10 3.5 6 7 6zm0 3v2H5v2h2v2h2v-2h2v-2H9V9H7zm9 .2a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zm2 3a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z"
    />
  </Glyph>
);

const GearGlyph = () => (
  <Glyph>
    <g {...line}>
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="12" r="7" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" />
    </g>
  </Glyph>
);

const ExitGlyph = () => (
  <Glyph>
    <path {...line} d="M10 4H5v16h5M9 12h11M16 8l4 4-4 4" />
  </Glyph>
);

const SIDES = [
  { id: "w", label: "White" },
  { id: "random", label: "Random" },
  { id: "b", label: "Black" },
];

export default function ModeSetup({
  // look
  title,
  icon,
  background,
  accent = "#6fe3d8",
  base = "#0b1726",
  calm = false,
  // left column
  objective,
  rules = [],
  // opponent
  modes,
  mode,
  onModeChange,
  aiName = "AI",
  localNote = "Both players use this screen and take turns. Player 1 is White, Player 2 is Black.",
  // side
  side,
  onSideChange,
  sideInLocal = true,
  // time
  times,
  timeId,
  onTimeChange,
  // AI level (1 to levelNames.length)
  level,
  levelNames,
  levelHint,
  onLevelChange,
  // optional board theme picker: [{ id, name, light, dark }]
  themes,
  themeId,
  onThemeChange,
  // optional content of the gear menu (buttons)
  menu,
  startLabel = "Start game",
  onStart,
  onBack,
}) {
  const rootRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);

  // Fit the screen into the space left under the app's top bar.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const fit = () => {
      if (!root.clientWidth) return; // page is hidden
      const top = root.getBoundingClientRect().top + window.scrollY;
      const height = Math.max(420, window.innerHeight - top);
      root.style.setProperty("--ms-h", `${height}px`);
      root.style.setProperty("--ms-w", `${root.clientWidth}px`);
    };

    fit();
    window.addEventListener("resize", fit);

    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    observer?.observe(root);
    observer?.observe(document.body);

    return () => {
      window.removeEventListener("resize", fit);
      observer?.disconnect();
    };
  }, []);

  const isAi = mode === "ai";
  const timeText = times.find((option) => option.id === timeId)?.label || "";
  const sideText = SIDES.find((option) => option.id === side)?.label || "";
  const levelText = levelNames[level - 1];

  const summary = [
    ["Opponent", isAi ? aiName : "Friend"],
    isAi ? ["You play", sideText] : ["Player 1", "White"],
    ["Time", timeText],
    ["AI Level", isAi ? `${level} • ${levelText}` : "—"],
  ];

  return (
    <div
      ref={rootRef}
      className={`ms-root ${calm ? "ms-calm" : ""}`}
      style={{
        "--ms-accent": accent,
        "--ms-base": base,
        "--ms-bg": background ? `url("${background}")` : "none",
      }}
    >
      <div className="ms-stage">
        <header className="ms-header">
          <nav className="ms-crumbs" aria-label="Breadcrumb">
            <GamepadGlyph />
            <button type="button" onClick={onBack}>
              PLAY
            </button>
            <span>/</span>
            <strong>{title.toUpperCase()}</strong>
          </nav>

          <div className="ms-pill">
            {icon}
            <span>{title}</span>
          </div>

          {menu && (
            <div className="ms-menu-wrap">
              <button
                type="button"
                className="ms-gear"
                onClick={() => setMenuOpen((open) => !open)}
                aria-expanded={menuOpen}
                aria-label="Settings"
              >
                <GearGlyph />
              </button>

              {menuOpen && <div className="ms-menu">{menu}</div>}
            </div>
          )}

          <button type="button" className="ms-exit" onClick={onBack}>
            <ExitGlyph />
            Exit
          </button>
        </header>

        <div className="ms-grid">
          <aside className="ms-left">
            <section className="ms-panel">
              <h3>Game Objective</h3>
              <div className="ms-objective">
                {icon}
                <p>{objective}</p>
              </div>
            </section>

            <section className="ms-panel ms-rules">
              <h3>{title} Rules</h3>
              <ul>
                {rules.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </section>
          </aside>

          <section className="ms-panel ms-main">
            <h1>New game</h1>

            <div className="ms-tabs" role="tablist">
              {modes.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={mode === item.id}
                  onClick={() => onModeChange(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {(isAi || sideInLocal) && (
              <div className="ms-field">
                <p className="ms-label">Play as</p>
                <div className="ms-sides">
                  {SIDES.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={side === option.id}
                      onClick={() => onSideChange(option.id)}
                    >
                      <span className="ms-art" aria-hidden="true">
                        {option.id !== "b" && (
                          <img src={pawnWhite} alt="" draggable="false" />
                        )}
                        {option.id !== "w" && (
                          <img src={pawnBlack} alt="" draggable="false" />
                        )}
                      </span>
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="ms-field">
              <p className="ms-label">Time</p>
              <div className="ms-times">
                {times.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={timeId === option.id}
                    onClick={() => onTimeChange(option.id)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="ms-level">
              {isAi ? (
                <>
                  <div className="ms-level-row">
                    <span className="ms-label">AI level</span>
                    <strong>{levelText}</strong>
                  </div>

                  <input
                    type="range"
                    min="1"
                    max={levelNames.length}
                    value={level}
                    onChange={(event) =>
                      onLevelChange(Number(event.target.value))
                    }
                    aria-label="AI level"
                  />

                  <p>{levelHint}</p>
                </>
              ) : (
                <p>{localNote}</p>
              )}
            </div>
          </section>

          <aside className="ms-right">
            <section className="ms-panel ms-summary">
              <h3>Your Match</h3>
              <dl>
                {summary.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            {themes && (
              <section className="ms-panel ms-themes">
                <h3>Board Theme</h3>
                <div role="group" aria-label="Board theme">
                  {themes.map((theme) => (
                    <button
                      key={theme.id}
                      type="button"
                      aria-pressed={themeId === theme.id}
                      onClick={() => onThemeChange(theme.id)}
                    >
                      <span
                        style={{
                          "--sw-l": theme.light,
                          "--sw-d": theme.dark,
                        }}
                        aria-hidden="true"
                      />
                      {theme.name}
                    </button>
                  ))}
                </div>
              </section>
            )}

            <button type="button" className="ms-start" onClick={onStart}>
              {startLabel} →
            </button>
          </aside>
        </div>
      </div>
    </div>
  );
}
