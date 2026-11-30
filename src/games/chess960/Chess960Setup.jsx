import { useState } from "react";
import { randomBackRank } from "./chess960Engine";
import "./Chess960Setup.css";

const Ico = ({ d }) => (
  <svg className="cs3-ico" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const PAD = "M6 11h4M8 9v4M15 12h.01M18 10h.01M17.3 5H6.7a4 4 0 0 0-3.9 3.2L2 15a3 3 0 0 0 5.3 1.8L9 15h6l1.7 1.8A3 3 0 0 0 22 15l-.8-6.8A4 4 0 0 0 17.3 5z";
const EXIT = "M10 4H5v16h5M9 12h11M16 8l4 4-4 4";
const SHUFFLE = "M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5";

export const GLYPH = { R: "♖", N: "♘", B: "♗", Q: "♕", K: "♔" };

export const OPPONENTS = {
  easy: { name: "Easy", glyph: "♟", tag: "Plays any legal move.", color: "#9bd5a8", level: 1, line: "Fresh position, fresh start. Let's see." },
  medium: { name: "Medium", glyph: "♞", tag: "Loves captures.", color: "#e0b04e", level: 2, line: "No opening book can help you now." },
  hard: { name: "Hard", glyph: "♛", tag: "Protects its pieces.", color: "#ff8a5c", level: 3, line: "Think from move one. There is no theory here." },
};

/* [id, label, baseSeconds | null, incrementSeconds] */
export const TIMES = [
  ["none", "No limit", null, 0],
  ["3+0", "3 min", 180, 0],
  ["5+0", "5 min", 300, 0],
  ["10+0", "10 min", 600, 0],
  ["10+5", "10 + 5", 600, 5],
];

/* Chess960 setup: Rogue AI setup jaisa 3 column (left info, beech mein choices, right summary + start) */
export default function Chess960Setup({ initial = {}, onStart, onBack }) {
  const [color, setColor] = useState(initial.color || "random");
  const [opp, setOpp] = useState(initial.opponent || "medium");
  const [time, setTime] = useState(initial.time || "none");
  const [rank, setRank] = useState(() => randomBackRank());

  const O = OPPONENTS[opp];
  const T = TIMES.find((x) => x[0] === time);
  const colorLabel = color === "random" ? "Random" : color === "white" ? "White" : "Black";

  const go = () => {
    const playerColor = color === "random" ? (Math.random() < 0.5 ? "w" : "b") : color === "white" ? "w" : "b";
    onStart({
      playerColor,
      opponent: opp,
      level: O.level,
      backRank: rank,
      timeControl: T[2] ? { base: T[2], inc: T[3] } : null,
      timeLabel: T[1],
      color,
      time,
    });
  };

  return (
    <main className="cs3" style={{ "--acc": O.color }}>
      <header className="cs3-top">
        <nav className="cs3-crumbs" aria-label="Breadcrumb">
          <Ico d={PAD} />
          {onBack ? <button type="button" onClick={onBack}>PLAY</button> : <span>PLAY</span>}
          <i>/</i>
          <b>CHESS960</b>
        </nav>
        <div className="cs3-pill"><span className="cs3-dot" />Chess960</div>
        {onBack && <button type="button" className="cs3-exit" onClick={onBack}><Ico d={EXIT} />Exit</button>}
      </header>

      <div className="cs3-grid">
        <aside className="cs3-col">
          <section className="cs3-card">
            <h3>YOUR OPPONENT</h3>
            <div className="cs3-opp-card">
              <span className="cs3-av">{O.glyph}&#xFE0E;</span>
              <div><b>{O.name}</b><small>{O.tag}</small></div>
            </div>
            <p className="cs3-quote">"{O.line}"</p>
          </section>
          <section className="cs3-card">
            <h3>WHAT IS CHESS960?</h3>
            <p className="cs3-text">
              The pieces on the back row start in a random order (960 possible setups). Pawns stay
              the same. No memorised openings, only real chess. To castle, move your king onto your rook.
            </p>
          </section>
        </aside>

        <section className="cs3-card cs3-main">
          <h1>New game</h1>

          <div className="cs3-field">
            <p className="cs3-lbl">Starting position</p>
            <div className="cs3-rankbox">
              <div className="cs3-rank" aria-label={`Back rank ${rank.split("").join(" ")}`}>
                {[...rank].map((p, i) => (
                  <span key={i} className={p === "K" ? "k" : ""}>{GLYPH[p]}&#xFE0E;</span>
                ))}
              </div>
              <button type="button" className="cs3-shuffle" onClick={() => setRank(randomBackRank())}>
                <Ico d={SHUFFLE} />Shuffle
              </button>
            </div>
          </div>

          <div className="cs3-field">
            <p className="cs3-lbl">Play as</p>
            <div className="cs3-colors">
              {[["white", "White", "w"], ["random", "Random", "r"], ["black", "Black", "b"]].map(([v, label, cls]) => (
                <button key={v} type="button" className="cs3-pick" aria-pressed={color === v} onClick={() => setColor(v)}>
                  <span className={"cs3-tile " + cls}>{cls === "r" ? "?" : "♚︎"}</span>{label}
                </button>
              ))}
            </div>
          </div>

          <div className="cs3-field">
            <p className="cs3-lbl">Opponent</p>
            <div className="cs3-opps">
              {Object.entries(OPPONENTS).map(([k, p]) => (
                <button key={k} type="button" className="cs3-opp" aria-pressed={opp === k} style={{ "--c": p.color }} onClick={() => setOpp(k)}>
                  <span className="cs3-oav">{p.glyph}&#xFE0E;</span>
                  <b>{p.name}</b>
                  <small>{p.tag}</small>
                </button>
              ))}
            </div>
          </div>

          <div className="cs3-field">
            <p className="cs3-lbl">Time</p>
            <div className="cs3-chips">
              {TIMES.map(([v, label]) => (
                <button key={v} type="button" className="cs3-chip" aria-pressed={time === v} onClick={() => setTime(v)}>{label}</button>
              ))}
            </div>
          </div>
        </section>

        <aside className="cs3-col">
          <section className="cs3-card cs3-summary">
            <h3>YOUR MATCH</h3>
            <dl>
              <div><dt>Mode</dt><dd>Chess960</dd></div>
              <div><dt>Position</dt><dd className="mono">{rank}</dd></div>
              <div><dt>Opponent</dt><dd>{O.name}</dd></div>
              <div><dt>Time</dt><dd>{T[1]}</dd></div>
              <div><dt>You play</dt><dd>{colorLabel}</dd></div>
            </dl>
          </section>
          <button type="button" className="cs3-start" onClick={go}>Start game {"→"}</button>
        </aside>
      </div>
    </main>
  );
}
