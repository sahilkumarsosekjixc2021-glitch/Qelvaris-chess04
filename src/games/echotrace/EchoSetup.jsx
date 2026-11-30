import { useEffect, useState } from "react";
import EchoIcon from "./EchoIcons";
import "./EchoSetup.css";

const GREEN = "#5fdcb0";

/* Echo-Trace setup: baaki modes jaisa 3 column (left info, beech mein choices, right summary + start).
   Koi background picture nahi, sirf site ka green-black. */
export default function EchoSetup({
  gameMode, onModeChange,
  side, onSideChange,
  times, timeId, onTimeChange,
  level, levelNames, levelHint, onLevelChange,
  themes, themeId, onThemeChange,
  soundOn, onToggleSound, effectsOn, onToggleEffects,
  onStart, onBack,
}) {
  const [menu, setMenu] = useState(false);
  const isAi = gameMode === "ai";
  const theme = themes.find((x) => x.id === themeId) || themes[0];
  const time = times.find((t) => t.id === timeId) || times[0];
  const sideLabel = side === "random" ? "Random" : side === "w" ? "White" : "Black";

  useEffect(() => {
    if (!menu) return undefined;
    const onKey = (e) => e.key === "Escape" && setMenu(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu]);

  return (
    <main className="ecs" style={{ "--acc": GREEN }}>
      <header className="ecs-top">
        <nav className="ecs-crumbs" aria-label="Breadcrumb">
          <EchoIcon name="gamepad" />
          {onBack ? <button type="button" onClick={onBack}>PLAY</button> : <span>PLAY</span>}
          <i>/</i>
          <b>ECHO-TRACE</b>
        </nav>

        <div className="ecs-pill"><span className="ecs-dot" />Hidden Army</div>

        <div className="ecs-gear-wrap">
          <button type="button" className="ecs-icon-btn" aria-label="Settings" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
            <EchoIcon name="gear" />
          </button>
          {menu && (
            <div className="ecs-pop" role="menu">
              <button type="button" onClick={onToggleSound}>Sound: {soundOn ? "On" : "Off"}</button>
              <button type="button" onClick={onToggleEffects}>Animations: {effectsOn ? "On" : "Off"}</button>
            </div>
          )}
        </div>

        {onBack && (
          <button type="button" className="ecs-exit" onClick={onBack}>
            <EchoIcon name="exit" />Exit
          </button>
        )}
      </header>

      <div className="ecs-grid">
        <aside className="ecs-col">
          <section className="ecs-card">
            <h3>GAME OBJECTIVE</h3>
            <div className="ecs-row">
              <span className="ecs-big"><EchoIcon name="echo" /></span>
              <p>Hunt the hidden army by sound and footprints. Checkmate wins.</p>
            </div>
          </section>
          <section className="ecs-card">
            <h3>HOW IT WORKS</h3>
            <div className="ecs-row">
              <span className="ecs-big"><EchoIcon name="sound" /></span>
              <p>You only see your own pieces. Opponent moves leave fading footprints and each piece type has its own sound. A move the real board rejects can be retried.</p>
            </div>
          </section>
        </aside>

        <section className="ecs-card ecs-main">
          <h1>New game</h1>

          <div className="ecs-field">
            <p className="ecs-lbl">Mode</p>
            <div className="ecs-tabs" role="tablist">
              {[["ai", "vs AI"], ["friend", "Friend"]].map(([id, label]) => (
                <button key={id} type="button" role="tab" className="ecs-tab" aria-selected={gameMode === id} onClick={() => onModeChange(id)}>{label}</button>
              ))}
            </div>
          </div>

          {!isAi && <p className="ecs-hint ecs-note">Pass and play on one screen. A cover appears between turns so nobody sees the other army.</p>}

          {isAi && (
            <div className="ecs-field">
              <p className="ecs-lbl">Play as</p>
              <div className="ecs-colors">
                {[["w", "White", "w"], ["random", "Random", "r"], ["b", "Black", "b"]].map(([v, label, cls]) => (
                  <button key={v} type="button" className="ecs-pick" aria-pressed={side === v} onClick={() => onSideChange(v)}>
                    <span className={"ecs-tile " + cls}>{cls === "r" ? "?" : "♚︎"}</span>{label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className={isAi ? "ecs-pair" : ""}>
            {isAi && (
              <div className="ecs-field">
                <p className="ecs-lbl">Level <em>{levelNames[level - 1]}</em></p>
                <div className="ecs-levels">
                  {levelNames.map((name, i) => (
                    <button key={name} type="button" className="ecs-chip" title={name} aria-pressed={level === i + 1} onClick={() => onLevelChange(i + 1)}>{i + 1}</button>
                  ))}
                </div>
                <p className="ecs-hint">{levelHint}</p>
              </div>
            )}

            <div className="ecs-field">
              <p className="ecs-lbl">Time</p>
              <div className="ecs-chips">
                {times.map((t) => (
                  <button key={t.id} type="button" className="ecs-chip" aria-pressed={timeId === t.id} onClick={() => onTimeChange(t.id)}>{t.label}</button>
                ))}
              </div>
            </div>
          </div>

          <div className="ecs-field ecs-theme">
            <p className="ecs-lbl">Board <em>{theme.name}</em></p>
            <div className="ecs-swatches" role="group" aria-label="Board theme">
              {themes.map((x) => (
                <button key={x.id} type="button" className="ecs-sw" title={x.name} aria-pressed={themeId === x.id} onClick={() => onThemeChange(x.id)}>
                  <span style={{ "--l": x.light, "--d": x.dark }} />
                </button>
              ))}
            </div>
          </div>
        </section>

        <aside className="ecs-col">
          <section className="ecs-card ecs-summary">
            <h3>YOUR MATCH</h3>
            <dl>
              <div><dt>Mode</dt><dd>{isAi ? "vs Echo Bot" : "Friend (local)"}</dd></div>
              {isAi && <div><dt>You play</dt><dd>{sideLabel}</dd></div>}
              {isAi && <div><dt>Level</dt><dd>{level} {"•"} {levelNames[level - 1]}</dd></div>}
              <div><dt>Time</dt><dd>{time.label}</dd></div>
              <div><dt>Board</dt><dd>{theme.name}</dd></div>
            </dl>
          </section>
          <button type="button" className="ecs-start" onClick={onStart}>Start Echo-Trace {"→"}</button>
        </aside>
      </div>
    </main>
  );
}
