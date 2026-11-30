import { useEffect, useState } from "react";
import BioIcon from "./BioIcons";
import "./BioSetup.css";

const GREEN = "#7dff6b";

/* BitFlip setup: baaki modes jaisa 3 column (left info, beech mein choices, right summary + start).
   Koi background picture nahi, sirf site ka green-black. */
export default function BioSetup({
  gameMode, onModeChange,
  side, onSideChange,
  times, timeId, onTimeChange,
  level, levelNames, levelHint, onLevelChange,
  effectsOn, onToggleEffects,
  movesPerCycle = 6, defenseMoves = 3,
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
    <main className="bcs" style={{ "--acc": GREEN }}>
      <header className="bcs-top">
        <nav className="bcs-crumbs" aria-label="Breadcrumb">
          <BioIcon name="gamepad" />
          {onBack ? <button type="button" onClick={onBack}>PLAY</button> : <span>PLAY</span>}
          <i>/</i>
          <b>BIOCORRUPTION</b>
        </nav>

        <div className="bcs-pill"><span className="bcs-dot" />Infection Mode</div>

        <div className="bcs-gear-wrap">
          <button type="button" className="bcs-icon-btn" aria-label="Settings" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
            <BioIcon name="gear" />
          </button>
          {menu && (
            <div className="bcs-pop" role="menu">
              <button type="button" onClick={onToggleEffects}>Animations: {effectsOn ? "On" : "Off"}</button>
            </div>
          )}
        </div>

        {onBack && (
          <button type="button" className="bcs-exit" onClick={onBack}>
            <BioIcon name="exit" />Exit
          </button>
        )}
      </header>

      <div className="bcs-grid">
        <aside className="bcs-col">
          <section className="bcs-card">
            <h3>GAME OBJECTIVE</h3>
            <div className="bcs-row">
              <span className="bcs-big"><BioIcon name="target" /></span>
              <p>Survive the infection and protect your king.</p>
            </div>
          </section>
          <section className="bcs-card">
            <h3>THE INFECTION</h3>
            <div className="bcs-row">
              <span className="bcs-big"><BioIcon name="biohazard" /></span>
              <p>Warning every {movesPerCycle} moves, then {defenseMoves} moves to leave the zone. Pieces left inside change sides; a trapped king loses.</p>
            </div>
          </section>
        </aside>

        <section className="bcs-card bcs-main">
          <h1>New game</h1>

          <div className="bcs-field">
            <p className="bcs-lbl">Mode</p>
            <div className="bcs-tabs" role="tablist">
              {[["ai", "vs AI"], ["friend", "Friend"]].map(([id, label]) => (
                <button key={id} type="button" role="tab" className="bcs-tab" aria-selected={gameMode === id} onClick={() => onModeChange(id)}>{label}</button>
              ))}
            </div>
          </div>

          {isAi && (
            <div className="bcs-field">
              <p className="bcs-lbl">Play as</p>
              <div className="bcs-colors">
                {[["w", "White", "w"], ["random", "Random", "r"], ["b", "Black", "b"]].map(([v, label, cls]) => (
                  <button key={v} type="button" className="bcs-pick" aria-pressed={side === v} onClick={() => onSideChange(v)}>
                    <span className={"bcs-tile " + cls}>{cls === "r" ? "?" : "♚︎"}</span>{label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className={isAi ? "bcs-pair" : ""}>
            {isAi && (
              <div className="bcs-field">
                <p className="bcs-lbl">Level <em>{levelNames[level - 1]}</em></p>
                <div className="bcs-levels">
                  {levelNames.map((name, i) => (
                    <button key={name} type="button" className="bcs-chip" title={name} aria-pressed={level === i + 1} onClick={() => onLevelChange(i + 1)}>{i + 1}</button>
                  ))}
                </div>
                <p className="bcs-hint">{levelHint}</p>
              </div>
            )}

            <div className="bcs-field">
              <p className="bcs-lbl">Time</p>
              <div className="bcs-chips">
                {times.map((t) => (
                  <button key={t.id} type="button" className="bcs-chip" aria-pressed={timeId === t.id} onClick={() => onTimeChange(t.id)}>{t.label}</button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <aside className="bcs-col">
          <section className="bcs-card bcs-summary">
            <h3>YOUR MATCH</h3>
            <dl>
              <div><dt>Mode</dt><dd>{isAi ? "vs Bio AI" : "Friend (local)"}</dd></div>
              {isAi && <div><dt>You play</dt><dd>{sideLabel}</dd></div>}
              {isAi && <div><dt>Level</dt><dd>{level} {"•"} {levelNames[level - 1]}</dd></div>}
              <div><dt>Time</dt><dd>{time.label}</dd></div>
            </dl>
          </section>
          <button type="button" className="bcs-start" onClick={onStart}>Start BioCorruption {"→"}</button>
        </aside>
      </div>
    </main>
  );
}
