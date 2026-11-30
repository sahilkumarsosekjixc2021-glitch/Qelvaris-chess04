import { useEffect, useState } from "react";
import BitIcon from "./BitIcons";
import "./BitFlipSetup.css";

const GREEN = "#5fe08a";

/* BitFlip setup: baaki modes jaisa 3 column (left info, beech mein choices, right summary + start).
   Koi background picture nahi, sirf site ka green-black. */
export default function BitFlipSetup({
  gameMode, onModeChange,
  side, onSideChange,
  times, timeId, onTimeChange,
  level, levelNames, levelHint, onLevelChange,
  effectsOn, onToggleEffects,
  glitchEvery = 8,
  onStart, onBack,
}) {
  const [menu, setMenu] = useState(false);
  const isAi = gameMode === "ai";
  const time = times.find((t) => t.id === timeId) || times[0];
  const sideLabel = side === "random" ? "Random" : side === "w" ? "White" : "Black";

  useEffect(() => {
    if (!menu) return undefined;
    const onKey = (e) => e.key === "Escape" && setMenu(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu]);

  return (
    <main className="bs3" style={{ "--acc": GREEN }}>
      <header className="bs3-top">
        <nav className="bs3-crumbs" aria-label="Breadcrumb">
          <BitIcon name="gamepad" />
          {onBack ? <button type="button" onClick={onBack}>PLAY</button> : <span>PLAY</span>}
          <i>/</i>
          <b>BITFLIP</b>
        </nav>

        <div className="bs3-pill"><span className="bs3-dot" />Glitch Protocol</div>

        <div className="bs3-gear-wrap">
          <button type="button" className="bs3-icon-btn" aria-label="Settings" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
            <BitIcon name="gear" />
          </button>
          {menu && (
            <div className="bs3-pop" role="menu">
              <button type="button" onClick={onToggleEffects}>Animations: {effectsOn ? "On" : "Off"}</button>
            </div>
          )}
        </div>

        {onBack && (
          <button type="button" className="bs3-exit" onClick={onBack}>
            <BitIcon name="exit" />Exit
          </button>
        )}
      </header>

      <div className="bs3-grid">
        <aside className="bs3-col">
          <section className="bs3-card">
            <h3>GAME OBJECTIVE</h3>
            <div className="bs3-row">
              <span className="bs3-big"><BitIcon name="crown" /></span>
              <p>Checkmate your opponent and survive the glitch.</p>
            </div>
          </section>
          <section className="bs3-card">
            <h3>THE GLITCH</h3>
            <div className="bs3-row">
              <span className="bs3-big"><BitIcon name="chip" /></span>
              <p>Every {glitchEvery} plies the grid shifts and two squares swap. Chess rules still apply.</p>
            </div>
          </section>
        </aside>

        <section className="bs3-card bs3-main">
          <h1>New game</h1>

          <div className="bs3-field">
            <p className="bs3-lbl">Mode</p>
            <div className="bs3-tabs" role="tablist">
              {[["ai", "vs AI"], ["friend", "Friend"]].map(([id, label]) => (
                <button key={id} type="button" role="tab" className="bs3-tab" aria-selected={gameMode === id} onClick={() => onModeChange(id)}>{label}</button>
              ))}
            </div>
          </div>

          {isAi && (
            <div className="bs3-field">
              <p className="bs3-lbl">Play as</p>
              <div className="bs3-colors">
                {[["w", "White", "w"], ["random", "Random", "r"], ["b", "Black", "b"]].map(([v, label, cls]) => (
                  <button key={v} type="button" className="bs3-pick" aria-pressed={side === v} onClick={() => onSideChange(v)}>
                    <span className={"bs3-tile " + cls}>{cls === "r" ? "?" : "♚︎"}</span>{label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className={isAi ? "bs3-pair" : ""}>
            {isAi && (
              <div className="bs3-field">
                <p className="bs3-lbl">Level <em>{levelNames[level - 1]}</em></p>
                <div className="bs3-levels">
                  {levelNames.map((name, i) => (
                    <button key={name} type="button" className="bs3-chip" title={name} aria-pressed={level === i + 1} onClick={() => onLevelChange(i + 1)}>{i + 1}</button>
                  ))}
                </div>
                <p className="bs3-hint">{levelHint}</p>
              </div>
            )}

            <div className="bs3-field">
              <p className="bs3-lbl">Time</p>
              <div className="bs3-chips">
                {times.map((t) => (
                  <button key={t.id} type="button" className="bs3-chip" aria-pressed={timeId === t.id} onClick={() => onTimeChange(t.id)}>{t.label}</button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <aside className="bs3-col">
          <section className="bs3-card bs3-summary">
            <h3>YOUR MATCH</h3>
            <dl>
              <div><dt>Mode</dt><dd>{isAi ? "vs BitFlip AI" : "Friend (local)"}</dd></div>
              {isAi && <div><dt>You play</dt><dd>{sideLabel}</dd></div>}
              {isAi && <div><dt>Level</dt><dd>{level} {"•"} {levelNames[level - 1]}</dd></div>}
              <div><dt>Time</dt><dd>{time.label}</dd></div>
            </dl>
          </section>
          <button type="button" className="bs3-start" onClick={onStart}>Start BitFlip {"→"}</button>
        </aside>
      </div>
    </main>
  );
}
