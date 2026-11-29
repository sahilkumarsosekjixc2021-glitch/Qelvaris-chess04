import { useState } from "react";
import { PERSONALITIES, DIFFICULTIES, TIMES } from "./personalities";
import "./RogueSetup3.css";

const Ico = ({ d }) => (
  <svg className="rs3-ico" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const PAD = "M6 11h4M8 9v4M15 12h.01M18 10h.01M17.3 5H6.7a4 4 0 0 0-3.9 3.2L2 15a3 3 0 0 0 5.3 1.8L9 15h6l1.7 1.8A3 3 0 0 0 22 15l-.8-6.8A4 4 0 0 0 17.3 5z";
const EXIT = "M10 4H5v16h5M9 12h11M16 8l4 4-4 4";
const BOLT = "M13 2L4 14h7l-1 8 9-12h-7z";

/* Rogue AI setup: baaki modes jaisa 3 column (left info, beech mein choices, right summary + start) */
export default function RogueSetup({ initial = {}, onStart, onBack }) {
  const [color, setColor] = useState(initial.color || "random");
  const [pers, setPers] = useState(initial.personality || "predator");
  const [diff, setDiff] = useState(initial.difficulty || "medium");
  const [time, setTime] = useState(initial.time || "5+0");

  const P = PERSONALITIES[pers];
  const T = TIMES.find((x) => x[0] === time);
  const D = DIFFICULTIES.find((x) => x[0] === diff);
  const colorLabel = color === "random" ? "Random" : color === "white" ? "White" : "Black";

  const go = () => {
    const playerColor = color === "random" ? (Math.random() < 0.5 ? "w" : "b") : color === "white" ? "w" : "b";
    onStart({
      playerColor, personality: pers, difficulty: diff,
      timeControl: T[2] ? { base: T[2], inc: T[3] } : null,
      timeLabel: T[1], color, time,
    });
  };

  return (
    <main className="rs3" style={{ "--acc": P.color }}>
      <header className="rs3-top">
        <nav className="rs3-crumbs" aria-label="Breadcrumb">
          <Ico d={PAD} />
          {onBack ? <button type="button" onClick={onBack}>PLAY</button> : <span>PLAY</span>}
          <i>/</i>
          <b>ROGUE AI</b>
        </nav>
        <div className="rs3-pill"><span className="rs3-dot" />Rogue AI</div>
        {onBack && <button type="button" className="rs3-exit" onClick={onBack}><Ico d={EXIT} />Exit</button>}
      </header>

      <div className="rs3-grid">
        <aside className="rs3-col">
          <section className="rs3-card">
            <h3>YOUR OPPONENT</h3>
            <div className="rs3-opp-card">
              <span className="rs3-av">{P.glyph}&#xFE0E;</span>
              <div><b>{P.name}</b><small>{P.tag}</small></div>
            </div>
            <p className="rs3-quote">"{P.lines.start}"</p>
          </section>
          <section className="rs3-card">
            <h3>TOTAL CHAOS</h3>
            <div className="rs3-row">
              <span className="rs3-big"><Ico d={BOLT} /></span>
              <p>Now and then one piece type moves like another for 1 to 3 rounds. You never see it coming.</p>
            </div>
          </section>
        </aside>

        <section className="rs3-card rs3-main">
          <h1>New game</h1>

          <div className="rs3-field">
            <p className="rs3-lbl">Play as</p>
            <div className="rs3-colors">
              {[["white", "White", "w"], ["random", "Random", "r"], ["black", "Black", "b"]].map(([v, label, cls]) => (
                <button key={v} type="button" className="rs3-pick" aria-pressed={color === v} onClick={() => setColor(v)}>
                  <span className={"rs3-tile " + cls}>{cls === "r" ? "?" : "♚︎"}</span>{label}
                </button>
              ))}
            </div>
          </div>

          <div className="rs3-field">
            <p className="rs3-lbl">Opponent</p>
            <div className="rs3-opps">
              {Object.entries(PERSONALITIES).map(([k, p]) => (
                <button key={k} type="button" className="rs3-opp" aria-pressed={pers === k} style={{ "--c": p.color }} onClick={() => setPers(k)}>
                  <span className="rs3-oav">{p.glyph}&#xFE0E;</span>
                  <b>{p.name.replace("The ", "")}</b>
                  <small>{p.tag}</small>
                </button>
              ))}
            </div>
          </div>

          <div className="rs3-pair">
            <div className="rs3-field">
              <p className="rs3-lbl">Difficulty</p>
              <div className="rs3-chips">
                {DIFFICULTIES.map(([v, label]) => (
                  <button key={v} type="button" className="rs3-chip" aria-pressed={diff === v} onClick={() => setDiff(v)}>{label}</button>
                ))}
              </div>
            </div>
            <div className="rs3-field">
              <p className="rs3-lbl">Time</p>
              <div className="rs3-chips">
                {TIMES.map(([v, label]) => (
                  <button key={v} type="button" className="rs3-chip" aria-pressed={time === v} onClick={() => setTime(v)}>{label}</button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <aside className="rs3-col">
          <section className="rs3-card rs3-summary">
            <h3>YOUR MATCH</h3>
            <dl>
              <div><dt>Mode</dt><dd>Total Chaos</dd></div>
              <div><dt>Opponent</dt><dd>{P.name}</dd></div>
              <div><dt>Difficulty</dt><dd>{D[1]}</dd></div>
              <div><dt>Time</dt><dd>{T[1]}</dd></div>
              <div><dt>You play</dt><dd>{colorLabel}</dd></div>
            </dl>
          </section>
          <button type="button" className="rs3-start" onClick={go}>Start game {"→"}</button>
        </aside>
      </div>
    </main>
  );
}
