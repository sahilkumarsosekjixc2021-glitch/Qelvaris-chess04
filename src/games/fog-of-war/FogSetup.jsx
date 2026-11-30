import FogIcon from "./FogIcons";
import "./FogSetup.css";

const GREEN = "#6fe3d8";

/* Fog of War setup: baaki modes jaisa 3 column (left info, beech mein choices, right summary + start).
   Koi background picture nahi, sirf site ka green-black. */
export default function FogSetup({
  gameMode, onModeChange,
  side, onSideChange,
  times, timeId, onTimeChange,
  level, levelNames, levelHint, onLevelChange,
  themes, themeId, onThemeChange,
  onStart, onBack,
}) {
  const isAi = gameMode === "ai";
  const theme = themes.find((x) => x.id === themeId) || themes[0];
  const time = times.find((t) => t.id === timeId) || times[0];
  const sideLabel = side === "random" ? "Random" : side === "w" ? "White" : "Black";

  return (
    <main className="fcs" style={{ "--acc": GREEN }}>
      <header className="fcs-top">
        <nav className="fcs-crumbs" aria-label="Breadcrumb">
          <FogIcon name="gamepad" />
          {onBack ? <button type="button" onClick={onBack}>PLAY</button> : <span>PLAY</span>}
          <i>/</i>
          <b>FOG OF WAR</b>
        </nav>

        <div className="fcs-pill"><span className="fcs-dot" />Fog of War</div>

        {onBack && (
          <button type="button" className="fcs-exit" onClick={onBack}>
            <FogIcon name="exit" />Exit
          </button>
        )}
      </header>

      <div className="fcs-grid">
        <aside className="fcs-col">
          <section className="fcs-card">
            <h3>GAME OBJECTIVE</h3>
            <div className="fcs-row">
              <span className="fcs-big"><FogIcon name="eye" /></span>
              <p>Discover and outplay your opponent. Checkmate wins.</p>
            </div>
          </section>
          <section className="fcs-card">
            <h3>FOG RULES</h3>
            <div className="fcs-row">
              <span className="fcs-big"><FogIcon name="info" /></span>
              <p>You only see squares your pieces can reach. Everything else stays hidden, pawns see straight ahead.</p>
            </div>
          </section>
        </aside>

        <section className="fcs-card fcs-main">
          <h1>New game</h1>

          <div className="fcs-field">
            <p className="fcs-lbl">Mode</p>
            <div className="fcs-tabs" role="tablist">
              {[["ai", "vs AI"], ["friend", "Friend"]].map(([id, label]) => (
                <button key={id} type="button" role="tab" className="fcs-tab" aria-selected={gameMode === id} onClick={() => onModeChange(id)}>{label}</button>
              ))}
            </div>
          </div>

          {isAi && (
            <div className="fcs-field">
              <p className="fcs-lbl">Play as</p>
              <div className="fcs-colors">
                {[["w", "White", "w"], ["random", "Random", "r"], ["b", "Black", "b"]].map(([v, label, cls]) => (
                  <button key={v} type="button" className="fcs-pick" aria-pressed={side === v} onClick={() => onSideChange(v)}>
                    <span className={"fcs-tile " + cls}>{cls === "r" ? "?" : "♚︎"}</span>{label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className={isAi ? "fcs-pair" : ""}>
            {isAi && (
              <div className="fcs-field">
                <p className="fcs-lbl">Level <em>{levelNames[level - 1]}</em></p>
                <div className="fcs-levels">
                  {levelNames.map((name, i) => (
                    <button key={name} type="button" className="fcs-chip" title={name} aria-pressed={level === i + 1} onClick={() => onLevelChange(i + 1)}>{i + 1}</button>
                  ))}
                </div>
                <p className="fcs-hint">{levelHint}</p>
              </div>
            )}

            <div className="fcs-field">
              <p className="fcs-lbl">Time</p>
              <div className="fcs-chips">
                {times.map((t) => (
                  <button key={t.id} type="button" className="fcs-chip" aria-pressed={timeId === t.id} onClick={() => onTimeChange(t.id)}>{t.label}</button>
                ))}
              </div>
            </div>
          </div>

          <div className="fcs-field fcs-theme">
            <p className="fcs-lbl">Board <em>{theme.name}</em></p>
            <div className="fcs-swatches" role="group" aria-label="Board theme">
              {themes.map((x) => (
                <button key={x.id} type="button" className="fcs-sw" title={x.name} aria-pressed={themeId === x.id} onClick={() => onThemeChange(x.id)}>
                  <span style={{ "--l": x.light, "--d": x.dark }} />
                </button>
              ))}
            </div>
          </div>
        </section>

        <aside className="fcs-col">
          <section className="fcs-card fcs-summary">
            <h3>YOUR MATCH</h3>
            <dl>
              <div><dt>Mode</dt><dd>{isAi ? "vs VectorCheck" : "Friend (local)"}</dd></div>
              {isAi && <div><dt>You play</dt><dd>{sideLabel}</dd></div>}
              {isAi && <div><dt>Level</dt><dd>{level} {"•"} {levelNames[level - 1]}</dd></div>}
              <div><dt>Time</dt><dd>{time.label}</dd></div>
              <div><dt>Board</dt><dd>{theme.name}</dd></div>
            </dl>
          </section>
          <button type="button" className="fcs-start" onClick={onStart}>Start Fog of War {"→"}</button>
        </aside>
      </div>
    </main>
  );
}
