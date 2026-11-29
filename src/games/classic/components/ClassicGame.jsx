import { useState } from "react";
import Board from "../../../Board";
import { PERSONALITIES } from "../bot";
import { MIN_MOVES, CALM_SECONDS } from "../missions";
import { mmss } from "../timeFormat";
import CIcon from "./ClassicIcons";
import ClassicHeader from "./ClassicHeader";
import ClassicResult from "./ClassicResult";
import { ACCENT } from "./ClassicSetup";

const LEVEL_NAMES = ["Beginner", "Easy", "Casual", "Medium", "Strong", "Hard", "Expert", "Master"];

function trackerText(g) {
  const m = g.activeMission;
  if (!m) return "Open play. No mission goal.";
  if (m.id === "safe-hands") return "Don't leave a piece to be taken for free.";
  if (m.id === "clock-calm") return `Reach move ${MIN_MOVES} with ${mmss(CALM_SECONDS)}+ left.`;
  if (m.id === "convert-win") return g.startNote || "Turn the winning endgame into a win.";
  return "Check every move before you play it.";
}

/* Game screen: Fog of War jaisa 3 column. Left players + mission, beech mein board, right info ya result */
export default function ClassicGame({ g, bt, onBack }) {
  const [dialog, setDialog] = useState(null); // "resign" | "leave"
  const over = g.phase === "over";
  const cfg = g.cfg || {};
  const persId = cfg.personality || g.personality;
  const bot = PERSONALITIES.find((p) => p.id === persId);
  const level = cfg.level || g.level;
  const minutes = cfg.minutes || g.minutes;
  const acc = ACCENT[persId] || ACCENT.solid;
  const meName = g.userColor === "w" ? "White" : "Black";
  const clockOf = (c) => g.shownClocks[c];
  const low = (c) => !over && clockOf(c) <= 30;
  const flipped = g.userColor === "b";
  const progress = Math.min(100, Math.round((g.stats.userMoves / MIN_MOVES) * 100));
  const hasPause = g.activeMission && g.activeMission.pauses > 0;

  const requestExit = () => {
    if (over || !onBack) return onBack && onBack();
    setDialog("leave");
  };

  const statusText = over ? "Game over" : g.thinking ? "Bot is thinking" : g.myTurn ? "Your move" : "Waiting";

  return (
    <main className="cl-page cl-play" style={{ ...bt.vars, "--acc": acc }}>
      <div className="cl-wrap">
        <ClassicHeader pill={`${g.activeMission ? g.activeMission.title : "Open play"} · ${bot ? bot.label : ""} bot`} onCrumb={requestExit} onExit={requestExit} bt={bt} />

        <div className="cl-game">
          <aside className="cl-col cl-left">
            <div className={"cl-card cl-player" + (g.myTurn ? " active" : "")}>
              <div className="cl-av">{"♚︎"}</div>
              <div className="cl-pl-main">
                <b>You ({meName})</b>
                <small><span className="cl-dot" />Player</small>
              </div>
              <span className={"cl-clock" + (low(g.userColor) ? " low" : "")}>{mmss(clockOf(g.userColor))}</span>
            </div>

            <div className={"cl-card cl-player" + (!over && !g.myTurn ? " active" : "")}>
              <div className="cl-av" style={{ borderColor: acc, color: acc }}>{"♜︎"}</div>
              <div className="cl-pl-main">
                <b>{bot ? bot.label : ""} bot</b>
                <small><span className="cl-dot" />Level {level} • {LEVEL_NAMES[level - 1]}</small>
              </div>
              <span className={"cl-clock" + (low(g.botColor) ? " low" : "")}>{mmss(clockOf(g.botColor))}</span>
              <p className="cl-bubble">{bot ? bot.text : ""}</p>
            </div>

            <section className="cl-card cl-status">
              <h3>MISSION{g.activeMission ? " · " + g.activeMission.title.toUpperCase() : ""}</h3>
              <div className="cl-st-row">
                <span className="cl-badge"><CIcon n="shield" /></span>
                <div>
                  <b>{statusText}</b>
                  <small>{g.activeMission && g.activeMission.id === "safe-hands"
                    ? <>Free pieces lost: <em className={g.stats.freeLost ? "cl-bad" : "cl-good"}>{g.stats.freeLost}</em></>
                    : trackerText(g)}</small>
                </div>
              </div>
              <div className="cl-meter"><i style={{ width: progress + "%" }} /></div>
              <small className="cl-meter-t">Move {Math.min(g.stats.userMoves, MIN_MOVES)} of {MIN_MOVES}</small>
            </section>

            {g.botError && <p className="cl-error" role="alert">{g.botError}</p>}

            <section className="cl-card cl-actions">
              {hasPause && (
                <button type="button" onClick={g.safetyPause} disabled={over || !g.myTurn || g.pausesLeft <= 0}>
                  <CIcon n="pause" />Safety pause<span className="cl-right-t">{g.pausesLeft} left</span>
                </button>
              )}
              <button type="button" className="danger" onClick={() => setDialog("resign")} disabled={over}>
                <CIcon n="flag" />Resign
              </button>
            </section>
          </aside>

          <section className="cl-center">
            <div className={"cl-boardwrap" + (g.myTurn ? " mine" : "") + (g.thinking ? " think" : "")}>
              <Board
                fen={g.fen}
                flipped={flipped}
                selected={g.selected}
                targets={g.boardTargets}
                lastMove={g.lastMove}
                onSquareClick={g.onSquare}
              />

              {dialog === "resign" && !over && (
                <div className="cl-overlay">
                  <div className="cl-dialog">
                    <span className="cl-eyebrow">RESIGN GAME</span>
                    <h3>Are you sure?</h3>
                    <p>Resigning ends the game and the mission will not count.</p>
                    <div className="cl-dialog-actions">
                      <button type="button" className="danger" onClick={() => { setDialog(null); g.resign(); }}>Confirm resign</button>
                      <button type="button" onClick={() => setDialog(null)}>Cancel</button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {g.pauseView && !over && <div className="cl-pause" role="status">{g.pauseView.text}</div>}

            <div className={"cl-strip" + (g.myTurn ? " active" : "")}>
              <div className="cl-av sm">{"♚︎"}</div>
              <div className="cl-strip-t"><b>You</b><small>{meName}</small></div>
              <span className={"cl-clock sm" + (low(g.userColor) ? " low" : "")}><CIcon n="clock" />{mmss(clockOf(g.userColor))}</span>
            </div>
          </section>

          {over ? (
            <ClassicResult g={g} onBack={onBack} />
          ) : (
            <aside className="cl-col cl-right">
              <section className="cl-card">
                <h3>MISSION</h3>
                <div className="cl-row">
                  <span className="cl-big"><CIcon n="target" /></span>
                  <p className="cl-goal">{g.activeMission ? g.activeMission.goal : "Play a game. No mission goal."}</p>
                </div>
              </section>

              <section className="cl-card cl-info">
                <h3>GAME INFO</h3>
                <div className="cl-kv"><CIcon n="arrow" /><div><small>Your moves</small><b>{g.stats.userMoves}</b></div></div>
                <div className="cl-kv"><CIcon n="shield" /><div><small>Free pieces lost</small><b className={g.stats.freeLost ? "cl-bad" : "cl-good"}>{g.stats.freeLost}</b></div></div>
                {hasPause && <div className="cl-kv"><CIcon n="eye" /><div><small>Safety pauses left</small><b>{g.pausesLeft}</b></div></div>}
                <div className="cl-kv"><CIcon n="bars" /><div><small>Level</small><b>{level} • {LEVEL_NAMES[level - 1]}</b></div></div>
                <div className="cl-kv"><CIcon n="clock" /><div><small>Time control</small><b>{minutes} min</b></div></div>
              </section>

              <section className="cl-card">
                <h3>TIP</h3>
                <div className="cl-row">
                  <span className="cl-big"><CIcon n="info" /></span>
                  <p>{g.activeMission && g.activeMission.pauses > 0
                    ? "Before every move, check if it leaves another piece free to take. Use Safety pause if unsure."
                    : "Take your time. One clear idea per move beats a fast guess."}</p>
                </div>
              </section>
            </aside>
          )}
        </div>
      </div>

      {dialog === "leave" && !over && (
        <div className="cl-overlay cl-overlay--page">
          <div className="cl-dialog">
            <span className="cl-eyebrow">LEAVE MATCH</span>
            <h3>Leave for now?</h3>
            <p>Your game is saved. Come back within 1 hour to continue. Your clock keeps running while you are away.</p>
            <div className="cl-dialog-actions">
              <button type="button" className="primary" onClick={() => { setDialog(null); onBack && onBack(); }}>Save & leave</button>
              <button type="button" onClick={() => setDialog(null)}>Keep playing</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
