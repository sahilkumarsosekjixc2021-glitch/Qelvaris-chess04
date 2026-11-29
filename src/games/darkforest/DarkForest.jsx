import { useEffect, useMemo, useState } from "react";
import ForestBoard from "./ForestBoard";
import {
  createGame,
  legalMoves,
  playMove,
  visibleSquares,
  chooseForestMove,
  inCheck,
  kingSquare,
  opposite,
  PLAYERS,
  TREE_EVERY,
  SAPLING_PLIES,
  MAX_TREES,
  VISION,
  FLARE_PLIES,
} from "./forestEngine";
import "./DarkForest.css";

const LEVELS = [
  { name: "Random", hint: "Plays any legal move. Easy to beat." },
  { name: "Greedy", hint: "Loves captures, ignores danger." },
  { name: "Careful", hint: "Protects its pieces and uses the trees." },
];

export default function DarkForest({ onBack }) {
  const [screen, setScreen] = useState("setup");
  const [mode, setMode] = useState("ai"); // "ai" = andhera ON, "local" = andhera OFF
  const [side, setSide] = useState("w");
  const [level, setLevel] = useState(2);
  const [playerColor, setPlayerColor] = useState("w");

  const [game, setGame] = useState(() => createGame());
  const [history, setHistory] = useState([]);
  const [selected, setSelected] = useState(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [resultOpen, setResultOpen] = useState(true);

  const dark = mode === "ai";
  const viewer = dark ? playerColor : game.turn;

  const legal = useMemo(() => (game.winner ? [] : legalMoves(game)), [game]);
  const targets = useMemo(
    () => (selected ? legal.filter((m) => m.from === selected).map((m) => m.to) : []),
    [legal, selected]
  );

  const visible = useMemo(
    () => (dark ? visibleSquares(game, viewer) : null),
    [dark, game, viewer]
  );

  // Player ko sirf wahi pieces dikhte hain jo roshan squares mein hain
  const viewBoard = useMemo(() => {
    if (!visible) return game.board;
    const out = {};
    Object.keys(game.board).forEach((sq) => {
      const p = game.board[sq];
      if (p && (p.color === viewer || visible.has(sq))) out[sq] = p;
    });
    return out;
  }, [game.board, visible, viewer]);

  const activeFlares = dark
    ? game.flares.filter((f) => f.by !== viewer && f.until > game.plies)
    : [];

  const lastMover = opposite(game.turn);
  const lastMoveShown =
    game.lastMove &&
    (!dark ||
      lastMover === viewer ||
      visible.has(game.lastMove.from) ||
      visible.has(game.lastMove.to))
      ? game.lastMove
      : null;

  const checkSquare =
    !game.winner && inCheck(game, game.turn) ? kingSquare(game.board, game.turn) : null;

  /* ---------- actions ---------- */
  function startGame() {
    const pick = side === "r" ? (Math.random() < 0.5 ? "w" : "b") : side;
    setPlayerColor(pick);
    setGame(createGame());
    setHistory([]);
    setSelected(null);
    setAiThinking(false);
    setResultOpen(true);
    setScreen("game");
  }

  function doMove(from, to) {
    const next = playMove(game, from, to);
    if (!next) return;
    setHistory((h) => [...h, game]);
    setGame(next);
    setSelected(null);
  }

  function handleSquareClick(sq) {
    if (game.winner || (dark && game.turn !== playerColor)) return;
    if (selected && targets.includes(sq)) {
      doMove(selected, sq);
      return;
    }
    const piece = game.board[sq];
    if (piece && piece.color === game.turn) setSelected(sq === selected ? null : sq);
    else setSelected(null);
  }

  function undo() {
    if (!history.length) return;
    const h = [...history];
    let prev = h.pop();
    if (dark) {
      while (prev && prev.turn !== playerColor && h.length) prev = h.pop();
      if (!prev || prev.turn !== playerColor) return;
    }
    setHistory(h);
    setGame(prev);
    setSelected(null);
  }

  function resign() {
    const loser = dark ? playerColor : game.turn;
    setSelected(null);
    setGame((g) => ({ ...g, winner: opposite(loser), reason: `${PLAYERS[loser]} resigned.` }));
  }

  /* ---------- computer ki baari ---------- */
  useEffect(() => {
    if (screen !== "game" || !dark || game.winner || game.turn === playerColor) {
      return undefined;
    }
    setAiThinking(true);
    const timer = setTimeout(() => {
      const move = chooseForestMove(game, level);
      const next = move ? playMove(game, move.from, move.to) : null;
      if (next) {
        setHistory((h) => [...h, game]);
        setGame(next);
      }
      setAiThinking(false);
    }, 650);
    return () => {
      clearTimeout(timer);
      setAiThinking(false);
    };
  }, [game, screen, dark, playerColor, level]);

  /* ---------- text ---------- */
  const turnText = game.winner
    ? game.reason
    : dark
      ? game.turn === playerColor
        ? "Your move"
        : aiThinking
          ? "The forest is thinking..."
          : "Opponent's move"
      : `${PLAYERS[game.turn]} to move`;

  const treeText =
    game.phase === "sapling"
      ? `A tree will grow in ${SAPLING_PLIES - game.phaseMoves} move${
          SAPLING_PLIES - game.phaseMoves === 1 ? "" : "s"
        }`
      : game.trees.length >= MAX_TREES
        ? "The forest is full"
        : `Next sapling in ${TREE_EVERY - game.phaseMoves} moves`;

  let banner = "";
  if (game.grew) banner = `A tree grew on ${game.grew}`;
  else if (activeFlares.some((f) => f.until === game.plies + FLARE_PLIES)) {
    const f = activeFlares.find((x) => x.until === game.plies + FLARE_PLIES);
    banner = `Enemy piece revealed near ${f.sq}`;
  } else if (checkSquare) banner = "Your king is in check";

  /* ---------- setup screen ---------- */
  if (screen === "setup") {
    return (
      <div className="df-root">
        <div className="df-setup">
          <h1>Dark Forest</h1>
          <p className="df-lead">
            Trees grow while you play and block the long moves. In the dark you only see pieces
            within {VISION} squares of your own, until someone captures or gives check and lights
            themselves up.
          </p>

          <div className="df-group">
            <span>Opponent</span>
            <div className="df-seg">
              <button className={mode === "ai" ? "on" : ""} onClick={() => setMode("ai")}>
                Forest AI (dark)
              </button>
              <button className={mode === "local" ? "on" : ""} onClick={() => setMode("local")}>
                Two players (lit)
              </button>
            </div>
          </div>

          {mode === "ai" && (
            <>
              <div className="df-group">
                <span>Your side</span>
                <div className="df-seg">
                  {[["w", "White"], ["b", "Black"], ["r", "Random"]].map(([id, label]) => (
                    <button key={id} className={side === id ? "on" : ""} onClick={() => setSide(id)}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="df-group">
                <span>AI level</span>
                <div className="df-seg">
                  {LEVELS.map((item, i) => (
                    <button key={item.name} className={level === i + 1 ? "on" : ""} onClick={() => setLevel(i + 1)}>
                      {item.name}
                    </button>
                  ))}
                </div>
                <small>{LEVELS[level - 1].hint}</small>
              </div>
            </>
          )}

          <div className="df-actions">
            <button className="df-btn primary" onClick={startGame}>Enter the forest</button>
            {onBack && <button className="df-btn" onClick={onBack}>Back</button>}
          </div>
        </div>
      </div>
    );
  }

  /* ---------- game screen ---------- */
  return (
    <div className="df-root">
      <div className="df-layout">
        <aside className="df-side">
          <div className="df-card">
            <h2>Forest</h2>
            <p className="df-big">{game.trees.length}<small> / {MAX_TREES} trees</small></p>
            <p>{treeText}</p>
          </div>
          <div className="df-card">
            <h2>Light</h2>
            <p>
              {dark
                ? `You see ${VISION} squares around your pieces. Captures and checks light up the piece that made them for ${FLARE_PLIES} moves.`
                : "Darkness is off in two-player mode."}
            </p>
          </div>
        </aside>

        <main className="df-main">
          <div className="df-banner" key={game.plies} aria-live="polite">{banner || "\u00a0"}</div>
          <div className="df-board-area">
            <ForestBoard
              board={viewBoard}
              trees={game.trees}
              sapling={game.sapling}
              visible={visible}
              flareSquares={activeFlares.map((f) => f.sq)}
              lastMove={lastMoveShown}
              selected={selected}
              targets={targets}
              checkSquare={checkSquare}
              flipped={dark && playerColor === "b"}
              onSquareClick={handleSquareClick}
            />

            {game.winner && resultOpen && (
              <div className="df-result" role="dialog" aria-label="Match result">
                <div className="df-result-card">
                  <h2>
                    {game.winner === "draw" ? "Draw" : `${PLAYERS[game.winner]} wins`}
                  </h2>
                  <p>{game.reason}</p>
                  <div className="df-actions">
                    <button className="df-btn primary" onClick={startGame}>Play again</button>
                    <button className="df-btn" onClick={() => setScreen("setup")}>New setup</button>
                    <button className="df-btn" onClick={() => setResultOpen(false)}>View board</button>
                  </div>
                </div>
              </div>
            )}
          </div>
          <p className="df-status" role="status">{turnText}</p>
        </main>

        <aside className="df-side">
          <div className="df-card">
            <h2>Moves</h2>
            <ol className="df-log">
              {game.log.length === 0 && <li className="muted">No moves yet.</li>}
              {game.log.map((line, i) => (
                <li key={i} className={line.startsWith("Tree") ? "tree" : ""}>{line}</li>
              ))}
            </ol>
          </div>
          <div className="df-buttons">
            <button className="df-btn" onClick={undo} disabled={!history.length || aiThinking}>Undo</button>
            {game.winner && !resultOpen ? (
              <button className="df-btn" onClick={() => setResultOpen(true)}>Result</button>
            ) : (
              <button className="df-btn" onClick={resign} disabled={!!game.winner}>Resign</button>
            )}
            <button className="df-btn" onClick={() => setScreen("setup")}>New game</button>
            {onBack && <button className="df-btn" onClick={onBack}>Home</button>}
          </div>
        </aside>
      </div>
    </div>
  );
}
