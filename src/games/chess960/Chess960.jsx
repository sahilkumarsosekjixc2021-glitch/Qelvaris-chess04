import { useEffect, useMemo, useRef, useState } from "react";
import Chess960Setup, { OPPONENTS, GLYPH } from "./Chess960Setup";
/* shared Board.jsx ka path: tumhare project mein src/Board.jsx hai */
import Board from "../../Board";
import Chess960Fx from "./Chess960Fx";
import {
  createGame,
  toFen,
  legalMoves,
  playMove,
  kingInCheck,
  chooseMove,
  opposite,
  PLAYERS,
} from "./chess960Engine";
import "./Chess960.css";

const ICON = {
  pad: "M6 11h4M8 9v4M15 12h.01M18 10h.01M17.3 5H6.7a4 4 0 0 0-3.9 3.2L2 15a3 3 0 0 0 5.3 1.8L9 15h6l1.7 1.8A3 3 0 0 0 22 15l-.8-6.8A4 4 0 0 0 17.3 5z",
  exit: "M10 4H5v16h5M9 12h11M16 8l4 4-4 4",
  arrow: "M5 12h14M13 6l6 6-6 6",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  clock: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  bars: "M6 20v-6M12 20V4M18 20v-9",
  info: "M12 16v-4M12 8h.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  flag: "M5 21V4M5 4c4-2 7 2 12 0v9c-5 2-8-2-12 0",
  undo: "M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  bulb: "M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z",
  flip: "M7 4v13M3 13l4 4 4-4M17 20V7M13 11l4-4 4 4",
  cpu: "M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3M7 6h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z",
};

const Ico = ({ d, size = 20 }) => (
  <svg className="c9-ico" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

const fmt = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

/* bot kitni chaal aage sochta hai (chess960Search.js ke CONFIG se match) */
const SEARCH_DEPTH = { 1: 1, 2: 3, 3: 6 };

/* captured pieces */
const START = { p: 8, n: 2, b: 2, r: 2, q: 1 };
const ORDER = ["q", "r", "b", "n", "p"];
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const SOLID = { p: "♟", n: "♞", b: "♝", r: "♜", q: "♛" };

function lostPieces(board, color) {
  const have = { p: 0, n: 0, b: 0, r: 0, q: 0 };
  Object.values(board).forEach((p) => {
    if (p && p.color === color && have[p.type] !== undefined) have[p.type] += 1;
  });
  const out = [];
  ORDER.forEach((t) => {
    for (let i = 0; i < Math.max(0, START[t] - have[t]); i++) out.push(t);
  });
  return out;
}

/* Flow: Play (Game Room) -> Chess960 setup -> Start -> game.
   Game se "New setup" = setup, setup se Exit/PLAY = Game Room (onBack). */
export default function Chess960({ onBack }) {
  const [config, setConfig] = useState(null);
  const [prefs, setPrefs] = useState({});
  const [round, setRound] = useState(0);

  if (!config) {
    return (
      <Chess960Setup
        initial={prefs}
        onBack={onBack}
        onStart={(c) => {
          setPrefs(c);
          setConfig(c);
          setRound((r) => r + 1);
        }}
      />
    );
  }

  return (
    <Chess960Game
      key={round}
      config={config}
      onSetup={() => setConfig(null)}
      onRematch={() => setRound((r) => r + 1)}
      onHome={onBack}
    />
  );
}

function Chess960Game({ config, onSetup, onRematch, onHome }) {
  const { playerColor, level, timeControl, backRank } = config;
  const opponent = OPPONENTS[config.opponent];
  const oppColor = opposite(playerColor);

  const [game, setGame] = useState(() => createGame(backRank));
  const [history, setHistory] = useState([]);
  const [clocks, setClocks] = useState(
    timeControl ? { w: timeControl.base, b: timeControl.base } : null
  );
  const [selected, setSelected] = useState(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [resultOpen, setResultOpen] = useState(true);
  const [flip, setFlip] = useState(false);
  const [hint, setHint] = useState(null);
  const [hintsLeft, setHintsLeft] = useState(3);
  const [hintBusy, setHintBusy] = useState(false);
  const [evalCp, setEvalCp] = useState(null); // white ke nazariye se, bot ka andaza

  const myTurn = !game.winner && game.turn === playerColor;
  const flipped = (playerColor === "b") !== flip;

  /* ---------- bot ka worker (search page ko freeze na kare) ---------- */
  const workerRef = useRef(null);
  const pending = useRef(new Map());
  const reqId = useRef(0);

  function getWorker() {
    if (workerRef.current === false) return null;
    if (workerRef.current) return workerRef.current;
    try {
      if (typeof Worker === "undefined") throw new Error("no Worker");
      const w = new Worker(new URL("./chess960.worker.js", import.meta.url), { type: "module" });
      w.onmessage = (e) => {
        const { id, res } = e.data || {};
        const cb = pending.current.get(id);
        if (cb) {
          pending.current.delete(id);
          cb(res);
        }
      };
      w.onerror = (err) => {
        console.error("Chess960 worker:", err);
        pending.current.forEach((cb) => cb(null));
        pending.current.clear();
        workerRef.current = false; // aage se purana chhota bot use hoga
      };
      workerRef.current = w;
      return w;
    } catch (err) {
      console.error("Chess960 worker start nahi hua:", err);
      workerRef.current = false;
      return null;
    }
  }

  function ask(g, lvl) {
    return new Promise((resolve) => {
      const w = getWorker();
      if (!w) {
        resolve(null);
        return;
      }
      const id = ++reqId.current;
      pending.current.set(id, resolve);
      w.postMessage({ id, game: g, level: lvl });
    });
  }

  useEffect(
    () => () => {
      const w = workerRef.current;
      if (w && w.terminate) w.terminate();
      workerRef.current = null;
      pending.current.forEach((cb) => cb(null));
      pending.current.clear();
    },
    []
  );

  function commit(prev, next, mover) {
    setHistory((h) => [...h, prev]);
    setGame(next);
    if (timeControl && timeControl.inc) {
      setClocks((c) => (c ? { ...c, [mover]: c[mover] + timeControl.inc } : c));
    }
  }

  /* ---------- clock ---------- */
  useEffect(() => {
    if (!timeControl || game.winner) return undefined;
    const id = setInterval(() => {
      setClocks((c) => (c ? { ...c, [game.turn]: Math.max(0, c[game.turn] - 1) } : c));
    }, 1000);
    return () => clearInterval(id);
  }, [timeControl, game.winner, game.turn]);

  useEffect(() => {
    if (!clocks || game.winner) return;
    const out = clocks.w <= 0 ? "w" : clocks.b <= 0 ? "b" : null;
    if (out) {
      setGame((g) =>
        g.winner ? g : { ...g, winner: opposite(out), reason: `${PLAYERS[out]} ran out of time.` }
      );
    }
  }, [clocks, game.winner]);

  /* ---------- bot ki baari ---------- */
  useEffect(() => {
    if (game.winner || game.turn === playerColor) return undefined;
    let cancelled = false;
    const started = Date.now();
    setAiThinking(true);

    (async () => {
      let res = await ask(game, level);
      if (!res) {
        const m = chooseMove(game, level); // worker na chale to purana chhota bot
        res = m ? { from: m.from, to: m.to, score: null } : null;
      }
      const wait = Math.max(0, 450 - (Date.now() - started));
      if (wait) await new Promise((r) => setTimeout(r, wait));
      if (cancelled) return;

      const next = res ? playMove(game, res.from, res.to) : null;
      if (next) {
        commit(game, next, game.turn);
        if (typeof res.score === "number") setEvalCp(game.turn === "w" ? res.score : -res.score);
      }
      setAiThinking(false);
    })();

    return () => {
      cancelled = true;
      setAiThinking(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, playerColor, level]);

  /* ---------- board ke liye data ---------- */
  const legal = useMemo(() => (game.winner ? [] : legalMoves(game)), [game]);
  const fromSelected = useMemo(
    () => (selected ? legal.filter((m) => m.from === selected) : []),
    [legal, selected]
  );
  const targets = fromSelected.filter((m) => !m.castle).map((m) => m.to);
  const castleOptions = fromSelected
    .filter((m) => m.castle)
    .map((m) => ({ side: m.castle, king: m.from, rook: m.to }));
  const castleTargets = castleOptions.map((c) => c.rook);
  const checkSquare = game.winner ? null : kingInCheck(game);
  const arrow = hint && hint.plies === game.plies ? { from: hint.from, to: hint.to } : null;

  /* ---------- actions ---------- */
  function handleSquareClick(sq) {
    if (!myTurn) return;
    if (selected && (targets.includes(sq) || castleTargets.includes(sq))) {
      const next = playMove(game, selected, sq);
      if (next) {
        commit(game, next, game.turn);
        setSelected(null);
      }
      return;
    }
    const piece = game.board[sq];
    setSelected(piece && piece.color === game.turn && sq !== selected ? sq : null);
  }

  function undo() {
    if (!history.length || aiThinking) return;
    const h = [...history];
    let prev = h.pop();
    while (prev && prev.turn !== playerColor && h.length) prev = h.pop();
    if (!prev || prev.turn !== playerColor) return;
    setHistory(h);
    setGame(prev);
    setSelected(null);
    setHint(null);
    setResultOpen(true);
  }

  async function giveHint() {
    if (!myTurn || hintsLeft <= 0 || hintBusy) return;
    setHintBusy(true);
    const plies = game.plies;
    let res = await ask(game, 3);
    if (!res) {
      const m = chooseMove(game, 3);
      res = m ? { from: m.from, to: m.to } : null;
    }
    setHintBusy(false);
    if (res) {
      setHint({ from: res.from, to: res.to, plies });
      setHintsLeft((n) => n - 1);
      setSelected(null);
    }
  }

  function resign() {
    setSelected(null);
    setGame((g) => ({ ...g, winner: opposite(playerColor), reason: `${PLAYERS[playerColor]} resigned.` }));
  }

  /* ---------- text aur chhoti cheeje ---------- */
  const turnText = game.winner
    ? game.reason
    : myTurn
      ? "Your move"
      : aiThinking
        ? `${opponent.name} is thinking...`
        : "Opponent's move";

  const myMoves = playerColor === "w" ? Math.ceil(game.plies / 2) : Math.floor(game.plies / 2);
  const clockText = (c) => (clocks ? fmt(clocks[c]) : "∞");
  const clockCls = (c) =>
    `c9-clock${game.turn === c && !game.winner ? " on" : ""}${clocks && clocks[c] <= 10 ? " low" : ""}`;
  const yes = (v) => <b className={v ? "yes" : "no"}>{v ? "available" : "gone"}</b>;

  const myStatus = game.winner ? "Game over" : myTurn ? "Your move" : "Waiting";
  const oppStatus = game.winner ? "Game over" : aiThinking ? "Thinking..." : myTurn ? "Waiting" : "Their move";

  let tip = "Select your king, then click your rook to castle. The king ends on g or c, the rook on f or d.";
  if (castleTargets.length) tip = "Castling: move the king onto the rook (gold ring). The ghosts show where they will land.";
  else if (checkSquare && myTurn) tip = "Your king is in check. Move it, block the attack, or capture the attacker.";
  else if (arrow) tip = "Hint: the arrow shows the bot's best move for you.";

  const oppLost = lostPieces(game.board, oppColor); // jo maine khaye
  const myLost = lostPieces(game.board, playerColor); // jo bot ne khaye
  const sum = (list) => list.reduce((a, t) => a + VALUE[t], 0);
  const lead = sum(oppLost) - sum(myLost); // + matlab main aage

  const capRow = (list, color) => (
    <span className="c9-cap" aria-label="Captured pieces">
      {list.map((t, i) => (
        <span key={i} className={`c9-cp ${color}`}>{SOLID[t]}&#xFE0E;</span>
      ))}
    </span>
  );

  const evalPct = evalCp === null ? 50 : Math.max(4, Math.min(96, 50 + 50 * Math.tanh(evalCp / 400)));
  const evalText =
    evalCp === null
      ? "—"
      : Math.abs(evalCp) >= 90000
        ? evalCp > 0 ? "White mates" : "Black mates"
        : `${evalCp > 0 ? "+" : ""}${(evalCp / 100).toFixed(1)}`;

  /* moves ko (white, black) ki jodi mein */
  const rows = useMemo(() => {
    const out = [];
    game.log.forEach((line) => {
      const m = line.match(/^(\d+)(\.{1,3}) (.+)$/);
      if (!m) return;
      const n = Number(m[1]);
      if (m[2] === ".") out.push({ n, w: m[3], b: "" });
      else {
        const last = out[out.length - 1];
        if (last && last.n === n) last.b = m[3];
        else out.push({ n, w: "…", b: m[3] });
      }
    });
    return out;
  }, [game.log]);

  const logRef = useRef(null);
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [rows.length]);

  return (
    <main className="c9-root">
      <header className="c9-top">
        <nav className="c9-crumbs" aria-label="Breadcrumb">
          <Ico d={ICON.pad} />
          {onHome ? <button type="button" onClick={onHome}>PLAY</button> : <span>PLAY</span>}
          <i>/</i>
          <b>CHESS960</b>
        </nav>
        <div className="c9-pill"><span className="c9-pdot" />Fischer Random · {opponent.name} bot</div>
        {onHome && (
          <button type="button" className="c9-exit" onClick={onHome}><Ico d={ICON.exit} />Exit</button>
        )}
      </header>

      <div className="c9-layout">
        {/* ---------- left ---------- */}
        <aside className="c9-col c9-left">
          <section className="c9-card">
            <div className="c9-who">
              <span className="c9-av">{"♚"}&#xFE0E;</span>
              <div className="c9-who-t">
                <b>You ({PLAYERS[playerColor]})</b>
                <small><i className={`c9-dot${myTurn ? " on" : ""}`} />{myStatus}</small>
              </div>
              <span className={clockCls(playerColor)}>{clockText(playerColor)}</span>
            </div>
            <div className="c9-capline">
              {capRow(oppLost, oppColor)}
              {lead > 0 && <b className="c9-lead">+{lead}</b>}
            </div>
          </section>

          <section className="c9-card c9-opp" style={{ "--c": opponent.color }}>
            <div className="c9-who">
              <span className="c9-av opp">{opponent.glyph}&#xFE0E;</span>
              <div className="c9-who-t">
                <b>{opponent.name} bot</b>
                <small><i className={`c9-dot${!myTurn && !game.winner ? " on" : ""}`} />{oppStatus}</small>
              </div>
              <span className={clockCls(oppColor)}>{clockText(oppColor)}</span>
            </div>
            <div className="c9-capline">
              {capRow(myLost, playerColor)}
              {lead < 0 && <b className="c9-lead">+{-lead}</b>}
            </div>
            <p className="c9-quote">{opponent.tag}</p>
          </section>

          <section className="c9-card">
            <h2>Controls</h2>
            <div className="c9-ctrl">
              <button type="button" className="c9-btn" onClick={undo} disabled={!history.length || aiThinking}>
                <Ico d={ICON.undo} />Undo
              </button>
              <button type="button" className="c9-btn" onClick={giveHint} disabled={!myTurn || hintsLeft <= 0 || hintBusy}>
                <Ico d={ICON.bulb} />{hintBusy ? "Thinking..." : `Hint (${hintsLeft})`}
              </button>
              <button type="button" className="c9-btn" onClick={() => setFlip((f) => !f)}>
                <Ico d={ICON.flip} />Flip board
              </button>
              {game.winner && !resultOpen ? (
                <button type="button" className="c9-btn" onClick={() => setResultOpen(true)}>Show result</button>
              ) : (
                <button type="button" className="c9-btn danger" onClick={resign} disabled={!!game.winner}>
                  <Ico d={ICON.flag} />Resign
                </button>
              )}
            </div>
            <button type="button" className="c9-btn wide" onClick={onSetup}>New setup</button>
          </section>

          <section className="c9-card">
            <h2>Start position</h2>
            <p className="c9-rank">
              {[...backRank].map((p, i) => (
                <span key={i} className={p === "K" ? "k" : ""}>{GLYPH[p]}&#xFE0E;</span>
              ))}
            </p>
            <p className="c9-mono">{backRank}</p>
          </section>
        </aside>

        {/* ---------- center ---------- */}
        <section className="c9-stage">
          <div className="c9-frame">
            <div className="c9-boardwrap">
              {/* shared Board: pieces, squares, click, keyboard, sound sab isi mein */}
              <Board
                fen={toFen(game)}
                flipped={flipped}
                lastMove={game.lastMove}
                selected={selected}
                targets={targets}
                arrow={arrow}
                onSquareClick={handleSquareClick}
              />
              {/* Chess960 ke apne effects, Board ke upar alag layer */}
              <Chess960Fx
                flipped={flipped}
                color={playerColor}
                castles={castleOptions}
                lastCastle={game.lastCastle}
                plies={game.plies}
                checkSquare={checkSquare}
              />
            </div>

            {game.winner && resultOpen && (
              <div className="c9-result" role="dialog" aria-label="Match result">
                <div className="c9-result-card">
                  <h2>{game.winner === "draw" ? "Draw" : game.winner === playerColor ? "You win" : `${opponent.name} wins`}</h2>
                  <p>{game.reason}</p>
                  <div className="c9-under">
                    <button type="button" className="c9-btn primary" onClick={onRematch}>Same position</button>
                    <button type="button" className="c9-btn" onClick={onSetup}>New setup</button>
                    <button type="button" className="c9-btn" onClick={() => setResultOpen(false)}>View board</button>
                  </div>
                </div>
              </div>
            )}
          </div>
          <p className="c9-sr" role="status" aria-live="polite">{turnText}</p>
        </section>

        {/* ---------- right ---------- */}
        <aside className="c9-col c9-right">
          <section className="c9-card">
            <h2>Bot's view</h2>
            <div className="c9-evalrow">
              <div className="c9-evalbar" role="img" aria-label={`Evaluation ${evalText}`}>
                <span style={{ width: `${evalPct}%` }} />
              </div>
              <b>{evalText}</b>
            </div>
            <p className="c9-evalnote">Positive = White is better. This is the bot's own guess, not a perfect score.</p>
          </section>

          <section className="c9-card">
            <h2>Game info</h2>
            <ul className="c9-info">
              <li><Ico d={ICON.arrow} /><div><small>Your moves</small><b>{myMoves}</b></div></li>
              <li><Ico d={ICON.shield} /><div><small>Castling, king side</small>{yes(game.rights[playerColor + "K"])}</div></li>
              <li><Ico d={ICON.shield} /><div><small>Castling, queen side</small>{yes(game.rights[playerColor + "Q"])}</div></li>
              <li><Ico d={ICON.cpu} /><div><small>Bot thinks up to</small><b>{SEARCH_DEPTH[level]} move{SEARCH_DEPTH[level] === 1 ? "" : "s"} ahead</b></div></li>
              <li><Ico d={ICON.clock} /><div><small>Time control</small><b>{config.timeLabel}</b></div></li>
            </ul>
          </section>

          <section className="c9-card">
            <h2>Moves</h2>
            <div className="c9-moves" ref={logRef}>
              {rows.length === 0 && <p className="c9-muted">No moves yet.</p>}
              {rows.map((r) => (
                <div key={r.n} className="c9-mrow">
                  <span className="c9-mn">{r.n}.</span>
                  <span>{r.w}</span>
                  <span>{r.b}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="c9-card">
            <h2>Tip</h2>
            <div className="c9-tiprow">
              <span className="c9-tipico"><Ico d={ICON.info} /></span>
              <p key={tip}>{tip}</p>
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}
