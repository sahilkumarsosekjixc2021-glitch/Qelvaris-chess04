import ForestIcon from "./ForestIcons";
import "./ForestSetup.css";

/* Dark Forest setup: baaki modes jaisa 3 column (left info, beech mein choices, right summary + start).
   Koi background picture nahi, sirf site ka green-black. */
export default function ForestSetup({
  mode, onModeChange,
  side, onSideChange,
  levels, level, onLevelChange,
  vision, treeEvery, maxTrees,
  onStart, onBack,
}) {
  const isAi = mode === "ai";
  const sideLabel = side === "r" ? "Random" : side === "w" ? "White" : "Black";

  return (
    <main className="dfs">
      <header className="dfs-top">
        <nav className="dfs-crumbs" aria-label="Breadcrumb">
          <ForestIcon name="gamepad" />
          {onBack ? <button type="button" onClick={onBack}>PLAY</button> : <span>PLAY</span>}
          <i>/</i>
          <b>DARK FOREST</b>
        </nav>
        <div className="dfs-pill"><span className="dfs-dot" />Dark Forest</div>
        {onBack && (
          <button type="button" className="dfs-exit" onClick={onBack}>
            <ForestIcon name="exit" />Exit
          </button>
        )}
      </header>

      <div className="dfs-grid">
        <aside className="dfs-col">
          <section className="dfs-card">
            <h3>THE FOREST</h3>
            <div className="dfs-row">
              <span className="dfs-big"><ForestIcon name="tree" /></span>
              <p>Every {treeEvery} moves a sapling appears and grows into a tree (max {maxTrees}). Trees block long moves.</p>
            </div>
          </section>
          <section className="dfs-card">
            <h3>THE DARK</h3>
            <div className="dfs-row">
              <span className="dfs-big"><ForestIcon name="moon" /></span>
              <p>You only see pieces within {vision} squares of yours. A capture or check lights the piece up.</p>
            </div>
          </section>
        </aside>

        <section className="dfs-card dfs-main">
          <h1>New game</h1>

          <div className="dfs-field">
            <p className="dfs-lbl">Opponent</p>
            <div className="dfs-tabs" role="tablist">
              {[["ai", "Forest AI (dark)"], ["local", "Two players (lit)"]].map(([id, label]) => (
                <button key={id} type="button" role="tab" className="dfs-tab" aria-selected={mode === id} onClick={() => onModeChange(id)}>{label}</button>
              ))}
            </div>
          </div>

          {isAi && (
            <>
              <div className="dfs-field">
                <p className="dfs-lbl">Play as</p>
                <div className="dfs-colors">
                  {[["w", "White", "w"], ["r", "Random", "r"], ["b", "Black", "b"]].map(([v, label, cls]) => (
                    <button key={v} type="button" className="dfs-pick" aria-pressed={side === v} onClick={() => onSideChange(v)}>
                      <span className={"dfs-tile " + cls}>{cls === "r" ? "?" : "♚︎"}</span>{label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="dfs-field">
                <p className="dfs-lbl">Level <em>{levels[level - 1].name}</em></p>
                <div className="dfs-chips">
                  {levels.map((item, i) => (
                    <button key={item.name} type="button" className="dfs-chip" aria-pressed={level === i + 1} onClick={() => onLevelChange(i + 1)}>{item.name}</button>
                  ))}
                </div>
                <p className="dfs-hint">{levels[level - 1].hint}</p>
              </div>
            </>
          )}
        </section>

        <aside className="dfs-col">
          <section className="dfs-card dfs-summary">
            <h3>YOUR MATCH</h3>
            <dl>
              <div><dt>Opponent</dt><dd>{isAi ? "Forest AI" : "Two players"}</dd></div>
              {isAi && <div><dt>You play</dt><dd>{sideLabel}</dd></div>}
              {isAi && <div><dt>Level</dt><dd>{level} {"•"} {levels[level - 1].name}</dd></div>}
              <div><dt>Darkness</dt><dd>{isAi ? "On" : "Off"}</dd></div>
            </dl>
          </section>
          <button type="button" className="dfs-start" onClick={onStart}>Enter the forest {"→"}</button>
        </aside>
      </div>
    </main>
  );
}
