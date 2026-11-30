import { useEffect, useMemo, useState } from "react";
import Chess960Setup, { OPPONENTS, GLYPH } from "./Chess960Setup";
/* APNE PROJECT KE HISAAB SE: shared Board.jsx jis folder mein hai, uska sahi path likho
   (Classic aur Fog of War jo Board use karte hain wahi). */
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
};

const Ico = ({ d, size = 20 }) => (
  <svg className="c9-ico" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

const fmt = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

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

  const [game, setGame] = useState(() => createGame(backRank));
  const [clocks, setClocks] = useState(
    timeControl ? { w: timeControl.base, b: timeControl.base } : null
  );
  const [selected, setSelected] = useState(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [resultOpen, setResultOpen] = useState(true);

  const myTurn = !game.winner && game.turn === playerColor;

  function commit(next, mover) {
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

  /* ---------- computer ki baari ---------- */
  useEffect(() => {
    if (game.winner || game.turn === playerColor) return undefined;
    setAiThinking(true);
    const timer = setTimeout(() => {
      const move = chooseMove(game, level);
      const next = move ? playMove(game, move.from, move.to) : null;
      if (next) commit(next, game.turn);
      setAiThinking(false);
    }, 600);
    return () => {
      clearTimeout(timer);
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

  /* ---------- actions ---------- */
  function handleSquareClick(sq) {
    if (!myTurn) return;

    if (selected && (targets.includes(sq) || castleTargets.includes(sq))) {
      const next = playMove(game, selected, sq);
      if (next) {
        commit(next, game.turn);
        setSelected(null);
      }
      return;
    }
    const piece = game.board[sq];
    setSelected(piece && piece.color === game.turn && sq !== selected ? sq : null);
  }

  function resign() {
    setSelected(null);
    setGame((g) => ({ ...g, winner: opposite(playerColor), reason: `${PLAYERS[playerColor]} resigned.` }));
  }

  /* ---------- text ---------- */
  const turnText = game.winner
    ? game.reason
    : myTurn
      ? "Your move"
      : aiThinking
        ? `${opponent.name} is thinking...`
        : "Opponent's move";

  const oppColor = opposite(playerColor);
  const myMoves = playerColor === "w" ? Math.ceil(game.plies / 2) : Math.floor(game.plies / 2);
  const clockText = (c) => (clocks ? fmt(clocks[c]) : "∞");
  const clockCls = (c) =>
    `c9-clock${game.turn === c && !game.winner ? " on" : ""}${clocks && clocks[c] <= 10 ? " low" : ""}`;
  const yes = (v) => <b className={v ? "yes" : "no"}>{v ? "available" : "gone"}</b>;

  let tip = "Select your king, then click your rook to castle. The king ends on g or c, the rook on f or d.";
  if (castleTargets.length) tip = "Castling: move the king onto the rook (gold ring). The ghosts show where they will land.";
  else if (checkSquare && myTurn) tip = "Your king is in check. Move it, block the attack, or capture the attacker.";

  const myStatus = game.winner ? "Game over" : myTurn ? "Your move" : "Waiting";
  const oppStatus = game.winner ? "Game over" : aiThinking ? "Thinking..." : myTurn ? "Waiting" : "Their move";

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
          <section className="c9-card c9-who">
            <span className="c9-av">{"♚"}&#xFE0E;</span>
            <div className="c9-who-t">
              <b>You ({PLAYERS[playerColor]})</b>
              <small><i className={`c9-dot${myTurn ? " on" : ""}`} />{myStatus}</small>
            </div>
            <span className={clockCls(playerColor)}>{clockText(playerColor)}</span>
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
            <p className="c9-quote">{opponent.tag}</p>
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

          <section className="c9-card c9-btns">
            {game.winner && !resultOpen ? (
              <button type="button" className="c9-btn" onClick={() => setResultOpen(true)}>Show result</button>
            ) : (
              <button type="button" className="c9-btn danger" onClick={resign} disabled={!!game.winner}>
                <Ico d={ICON.flag} />Resign
              </button>
            )}
            <button type="button" className="c9-btn" onClick={onSetup}>New setup</button>
          </section>
        </aside>

        {/* ---------- center ---------- */}
        <section className="c9-stage">
          <div className="c9-frame">
            <div className="c9-boardwrap">
              {/* shared Board: pieces, squares, click, keyboard, sound sab isi mein */}
              <Board
                fen={toFen(game)}
                flipped={playerColor === "b"}
                lastMove={game.lastMove}
                selected={selected}
                targets={targets}
                onSquareClick={handleSquareClick}
              />
              {/* Chess960 ke apne effects, Board ke upar alag layer */}
              <Chess960Fx
                flipped={playerColor === "b"}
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

          <div className="c9-youbar">
            <span className="c9-av">{"♚"}&#xFE0E;</span>
            <div className="c9-who-t">
              <b>You</b>
              <small>{PLAYERS[playerColor]}</small>
            </div>
            <span className={clockCls(playerColor)}>{clockText(playerColor)}</span>
          </div>
          <p className="c9-sr" role="status" aria-live="polite">{turnText}</p>
        </section>

        {/* ---------- right ---------- */}
        <aside className="c9-col c9-right">
          <section className="c9-card">
            <h2>Game info</h2>
            <ul className="c9-info">
              <li><Ico d={ICON.arrow} /><div><small>Your moves</small><b>{myMoves}</b></div></li>
              <li><Ico d={ICON.shield} /><div><small>Castling, king side</small>{yes(game.rights[playerColor + "K"])}</div></li>
              <li><Ico d={ICON.shield} /><div><small>Castling, queen side</small>{yes(game.rights[playerColor + "Q"])}</div></li>
              <li><Ico d={ICON.bars} /><div><small>Opponent</small><b>{opponent.name}</b></div></li>
              <li><Ico d={ICON.clock} /><div><small>Time control</small><b>{config.timeLabel}</b></div></li>
            </ul>
          </section>

          <section className="c9-card">
            <h2>Moves</h2>
            <ol className="c9-log">
              {game.log.length === 0 && <li className="muted">No moves yet.</li>}
              {game.log.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ol>
          </section>

          <section className="c9-card c9-tip">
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
