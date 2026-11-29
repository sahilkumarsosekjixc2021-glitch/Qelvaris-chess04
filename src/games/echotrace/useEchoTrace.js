import { useEffect, useReducer, useRef, useState } from "react";
import { ECHO_CONFIG } from "./echoConfig";
import {
  applyMove, botMove, createGame, footprintStage, getStatus,
  getVisiblePieces, hintsFor, makeFootprint, material,
} from "./echoEngine";
import { playEchoSound, playOutcomeSound, playRejected } from "./echoSound";

const other = (color) => (color === "w" ? "b" : "w");

/*
 * Connects the pure engine to React for ONE match. Remount (change the key) to start
 * a new one. mode: "bot" | "local" (pass and play) | "online" (needs `network`).
 */
export default function useEchoTrace({
  playerColor = "w",
  mode = "bot",
  config = ECHO_CONFIG,
  network = null,
  level = 3,
  seconds = null, // null = no clock
  increment = 0,
  soundOn = true,
  paused = false, // a dialog is open
} = {}) {
  const gameRef = useRef(null);
  if (!gameRef.current) gameRef.current = createGame();
  const game = gameRef.current;
  const local = mode === "local";

  const [version, bump] = useReducer((x) => x + 1, 0);
  const [selected, setSelected] = useState(null);
  const [hints, setHints] = useState([]);
  const [promotion, setPromotion] = useState(null);
  const [footprints, setFootprints] = useState([]);
  const [log, setLog] = useState([]);
  const [captured, setCaptured] = useState({ w: [], b: [] }); // what each colour has taken
  const [lastMoves, setLastMoves] = useState({ w: null, b: null });
  const [note, setNote] = useState("");
  const [echo, setEcho] = useState(null);
  const [tries, setTries] = useState(0);
  const [end, setEnd] = useState(null); // resignation, agreement or time
  const [clock, setClock] = useState({ w: seconds ?? Infinity, b: seconds ?? Infinity });
  const [elapsed, setElapsed] = useState(0);
  const [curtain, setCurtain] = useState(local); // "pass the device" screen
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;

  const turn = game.chess.turn();
  const viewer = local ? turn : playerColor;

  let result = end;
  if (!result) {
    const status = getStatus(game, viewer);
    if (status.over) {
      if (game.chess.isCheckmate()) result = { winner: other(turn), reason: "Checkmate" };
      else result = { winner: "draw", reason: game.chess.isStalemate() ? "Stalemate" : "Draw by rule" };
    }
  }
  const over = Boolean(result);
  const stopped = paused || curtain || Boolean(promotion);

  const clearSelection = () => {
    setSelected(null);
    setHints([]);
    setPromotion(null);
  };

  const hear = (piece) => {
    setEcho({ piece, id: Date.now() });
    playEchoSound(piece, soundRef.current);
  };

  /* Handles any accepted move, by either side. */
  const commit = (mv) => {
    const mover = mv.color;
    if (mv.captured) setCaptured((c) => ({ ...c, [mover]: [...c[mover], mv.captured] }));
    const ply = game.ply;
    const fp = { ...makeFootprint(mv, ply, config), color: mover };
    setFootprints((list) => [...list.filter((x) => footprintStage(x, ply, config)), fp]);
    setLog((list) => [...list, { color: mover, san: mv.san, piece: mv.piece, capture: !!mv.captured }]);
    setLastMoves((m) => ({ ...m, [mover]: { from: mv.from, to: mv.to } }));
    if (increment) setClock((c) => ({ ...c, [mover]: c[mover] + increment }));
    setNote("");
    clearSelection();
    if (local) {
      setEcho(null);
      if (!getStatus(game, mover).over) setCurtain(true);
    } else if (mover !== playerColor) hear(mv.piece);
    bump();
  };

  /* Local game: the next player confirms, then hears the last move. */
  const ready = () => {
    setCurtain(false);
    const last = log[log.length - 1];
    if (last) hear(last.piece);
  };

  const attempt = (from, to, piece = config.autoPromote) => {
    const res = applyMove(game, { from, to, promotion: piece });
    if (!res.ok) {
      playRejected(soundRef.current);
      setTries((n) => n + 1);
      setNote(config.messages.rejected);
      clearSelection();
      return;
    }
    commit(res.move);
    if (mode === "online" && network) network.sendMove({ from, to, promotion: piece });
  };

  const onSquareClick = (sq) => {
    if (over || stopped || game.chess.turn() !== viewer) return;
    if (selected && hints.some((h) => h.sq === sq)) {
      const piece = game.chess.get(selected);
      if (piece?.type === "p" && (sq[1] === "8" || sq[1] === "1")) setPromotion({ from: selected, to: sq });
      else attempt(selected, sq);
      return;
    }
    const p = game.chess.get(sq);
    if (p && p.color === viewer) {
      setSelected(sq);
      setHints(hintsFor(game, viewer, sq, config));
      setNote("");
    } else clearSelection();
  };

  /* Clock */
  useEffect(() => {
    if (over || stopped) return undefined;
    const id = setInterval(() => {
      setElapsed((s) => s + 1);
      setClock((c) => ({ ...c, [turn]: Math.max(0, c[turn] - 1) }));
    }, 1000);
    return () => clearInterval(id);
  }, [turn, over, stopped]);

  useEffect(() => {
    if (!over && clock[turn] === 0) setEnd({ winner: other(turn), reason: "Time out" });
  }, [clock, turn, over]);

  /* Practice opponent */
  useEffect(() => {
    if (mode !== "bot" || over || paused || game.chess.turn() === playerColor) return undefined;
    const t = setTimeout(() => {
      const m = botMove(game, level);
      if (!m) return;
      const r = applyMove(game, { from: m.from, to: m.to, promotion: m.promotion || "q" });
      if (r.ok) commit(r.move);
    }, 700 + Math.random() * 600);
    return () => clearTimeout(t);
  }, [version, over, paused]); // eslint-disable-line

  /* Real multiplayer hook-up point: opponent moves arrive from echoNetwork. */
  useEffect(() => {
    if (mode !== "online" || !network) return undefined;
    return network.onOpponentMove((m) => {
      const r = applyMove(game, m);
      if (r.ok) commit(r.move);
    });
  }, [mode, network]); // eslint-disable-line

  useEffect(() => {
    if (!result) return;
    clearSelection();
    setCurtain(false);
    const outcome = result.winner === "draw" ? "draw" : !local && result.winner !== playerColor ? "loss" : "win";
    playOutcomeSound(outcome, soundRef.current);
  }, [over]); // eslint-disable-line

  const resign = () => {
    if (over) return;
    const loser = viewer;
    setEnd({ winner: other(loser), reason: "Resignation" });
    if (mode === "online" && network) network.sendResign();
  };

  const agreeDraw = () => !over && setEnd({ winner: "draw", reason: "Draw agreed" });

  /* The bot only agrees in a long game where it is not ahead. */
  const offerDrawToBot = () => {
    if (over) return;
    if (game.ply >= 20 && material(game, other(playerColor)) <= material(game, playerColor)) agreeDraw();
    else setNote("Draw offer declined.");
  };

  let message = note;
  if (!message && !over && config.announceCheck && game.chess.isCheck()) {
    message = turn === viewer ? config.messages.yourCheck : config.messages.theirCheck;
  }

  const hidden = curtain && !over;

  return {
    fen: game.chess.fen(),
    pieces: hidden ? [] : getVisiblePieces(game, viewer, config, over),
    footprints: hidden ? [] : footprints.filter((fp) => fp.color !== viewer),
    currentPly: game.ply,
    viewer,
    turn,
    selected,
    hints,
    promotion,
    choosePromotion: (piece) => attempt(promotion.from, promotion.to, piece),
    cancelPromotion: clearSelection,
    lastOwn: hidden ? null : lastMoves[viewer],
    log,
    captured,
    message,
    echo,
    tries,
    result,
    over,
    clock,
    elapsed,
    curtain: hidden,
    ready,
    thinking: !over && !local && turn !== viewer,
    onSquareClick,
    resign,
    agreeDraw,
    offerDrawToBot,
  };
}
