/*
 * Dark Forest: sirf RULES (React nahi).
 * Idea: Bio mode ke cycle jaisa. Har kuch moves baad ek sapling dikhta hai,
 * phir ped ug jata hai. Ped raasta rokta hai. Capture ya check dene wale
 * piece ke paas roshni chamakti hai (flare) aur opponent ko dikh jata hai.
 */
import { Chess } from "chess.js";
import { createInitialBoard, applyMove } from "../fog-of-war/fogEngine.js";

const FILES = "abcdefgh";

export const TREE_EVERY = 6; // itne moves baad sapling dikhta hai
export const SAPLING_PLIES = 2; // sapling dikhne ke itne moves baad ped ugta hai
export const MAX_TREES = 8;
export const VISION = 2; // apne piece se itne square door tak dikhta hai
export const FLARE_PLIES = 2; // flare itne moves tak opponent ko dikhta hai
const MAX_PLIES = 400;

export const PLAYERS = { w: "White", b: "Black" };

const VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const LETTER = { p: "", n: "N", b: "B", r: "R", q: "Q", k: "K" };

export const opposite = (color) => (color === "w" ? "b" : "w");

const fileOf = (sq) => FILES.indexOf(sq[0]);
const rankOf = (sq) => Number(sq[1]);
export const sqOf = (file, rank) =>
  file < 0 || file > 7 || rank < 1 || rank > 8 ? null : FILES[file] + rank;

const INITIAL_CASTLING = { wK: true, wQ: true, bK: true, bQ: true };

/* ---------- chess.js ke liye position ---------- */
function createChess(board, turn, enPassant, castling) {
  const rows = [];
  for (let rank = 8; rank >= 1; rank--) {
    let row = "";
    let empty = 0;
    for (let file = 0; file < 8; file++) {
      const piece = board[FILES[file] + rank];
      if (!piece) {
        empty++;
        continue;
      }
      if (empty) {
        row += empty;
        empty = 0;
      }
      row += piece.color === "w" ? piece.type.toUpperCase() : piece.type;
    }
    if (empty) row += empty;
    rows.push(row);
  }
  const rights =
    (castling.wK ? "K" : "") +
    (castling.wQ ? "Q" : "") +
    (castling.bK ? "k" : "") +
    (castling.bQ ? "q" : "");
  const fen = `${rows.join("/")} ${turn} ${rights || "-"} ${enPassant || "-"} 0 1`;
  return new Chess(fen, { skipValidation: true });
}

/* from aur to ke beech ke squares (knight ke liye khaali list) */
function between(from, to) {
  const f1 = fileOf(from);
  const r1 = rankOf(from);
  const f2 = fileOf(to);
  const r2 = rankOf(to);
  const aligned =
    f1 === f2 || r1 === r2 || Math.abs(f2 - f1) === Math.abs(r2 - r1);
  if (!aligned) return [];

  const df = Math.sign(f2 - f1);
  const dr = Math.sign(r2 - r1);
  const out = [];
  let f = f1 + df;
  let r = r1 + dr;
  while (f !== f2 || r !== r2) {
    out.push(sqOf(f, r));
    f += df;
    r += dr;
  }
  return out;
}

export function kingSquare(board, color) {
  return (
    Object.keys(board).find(
      (sq) => board[sq]?.type === "k" && board[sq]?.color === color
    ) || null
  );
}

/* Kya `sq` par `by` color ka koi piece attack kar raha hai? Ped raasta rokte hain. */
export function isAttacked(board, sq, by, trees) {
  if (!sq) return false;
  const blocked = new Set(trees || []);
  const f = fileOf(sq);
  const r = rankOf(sq);

  const pawnRank = by === "w" ? r - 1 : r + 1;
  for (const df of [-1, 1]) {
    const s = sqOf(f + df, pawnRank);
    if (s && board[s]?.color === by && board[s].type === "p") return true;
  }

  const knight = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  for (const [df, dr] of knight) {
    const s = sqOf(f + df, r + dr);
    if (s && board[s]?.color === by && board[s].type === "n") return true;
  }

  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (!df && !dr) continue;
      const s = sqOf(f + df, r + dr);
      if (s && board[s]?.color === by && board[s].type === "k") return true;
    }
  }

  const dirs = [
    [1, 0, "r"], [-1, 0, "r"], [0, 1, "r"], [0, -1, "r"],
    [1, 1, "b"], [1, -1, "b"], [-1, 1, "b"], [-1, -1, "b"],
  ];
  for (const [dx, dy, kind] of dirs) {
    let ff = f + dx;
    let rr = r + dy;
    for (;;) {
      const s = sqOf(ff, rr);
      if (!s || blocked.has(s)) break;
      const p = board[s];
      if (p) {
        if (p.color === by && (p.type === "q" || p.type === kind)) return true;
        break;
      }
      ff += dx;
      rr += dy;
    }
  }
  return false;
}

export const inCheck = (game, color) =>
  isAttacked(game.board, kingSquare(game.board, color), opposite(color), game.trees);

/* ---------- legal moves ---------- */
export function legalMoves(game) {
  let moves;
  try {
    moves = createChess(game.board, game.turn, game.enPassant, game.castling).moves({
      verbose: true,
    });
  } catch {
    return [];
  }

  const trees = new Set(game.trees);
  const seen = new Set();
  const out = [];

  for (const m of moves) {
    if (m.promotion && m.promotion !== "q") continue; // promotion sirf queen
    if (trees.has(m.to)) continue; // ped wale square pe nahi ja sakte
    if (between(m.from, m.to).some((s) => trees.has(s))) continue; // ped ke paar nahi
    const key = m.from + m.to;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ from: m.from, to: m.to });
  }
  return out;
}

/* ---------- game ---------- */
export function createGame() {
  return {
    board: createInitialBoard(),
    turn: "w",
    enPassant: null,
    castling: { ...INITIAL_CASTLING },
    trees: [],
    phase: "countdown", // countdown -> sapling -> (ped ugta hai) -> countdown
    phaseMoves: 0,
    sapling: null,
    grew: null,
    flares: [], // { sq, by, until }
    plies: 0,
    lastMove: null,
    winner: null,
    reason: "",
    log: [],
  };
}

function pickSapling(board, trees, rng) {
  const taken = new Set(trees);
  const empties = [];
  for (let rank = 1; rank <= 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const sq = FILES[file] + rank;
      if (!board[sq] && !taken.has(sq)) empties.push(sq);
    }
  }
  const middle = empties.filter((sq) => rankOf(sq) >= 3 && rankOf(sq) <= 6);
  const pool = middle.length ? middle : empties;
  return pool.length ? pool[Math.floor(rng() * pool.length)] : null;
}

const countPieces = (board) => Object.values(board).filter(Boolean).length;

/* Ek move chalao. Naya game return hota hai (ya illegal ho to null). */
export function playMove(game, from, to, rng = Math.random) {
  if (game.winner) return null;
  if (!legalMoves(game).some((m) => m.from === from && m.to === to)) return null;

  const mover = game.turn;
  const enemy = opposite(mover);
  const piece = game.board[from];

  const result = applyMove(game.board, from, to, game.enPassant, game.castling, "q");
  if (!result?.board) return null;

  const board = result.board;
  const captured = countPieces(board) < countPieces(game.board);
  const plies = game.plies + 1;

  // 1) ped ka cycle
  let trees = [...game.trees];
  let { phase, phaseMoves, sapling } = game;
  let grew = null;

  if (phase === "countdown") {
    phaseMoves += 1;
    if (phaseMoves >= TREE_EVERY && trees.length < MAX_TREES) {
      const spot = pickSapling(board, trees, rng);
      if (spot) {
        phase = "sapling";
        sapling = spot;
        phaseMoves = 0;
      }
    }
  } else {
    phaseMoves += 1;
    if (phaseMoves >= SAPLING_PLIES) {
      if (sapling && !board[sapling]) {
        trees.push(sapling);
        grew = sapling;
      }
      phase = "countdown";
      phaseMoves = 0;
      sapling = null;
    }
  }

  // 2) flare: capture ya check dene wale ki jagah opponent ko dikhti hai
  const gaveCheck = isAttacked(board, kingSquare(board, enemy), mover, trees);
  const flares = game.flares.filter((f) => f.until > plies);
  if (captured || gaveCheck) {
    flares.push({ sq: to, by: mover, until: plies + FLARE_PLIES });
  }

  // 3) log
  const line =
    `${Math.floor(game.plies / 2) + 1}${mover === "w" ? "." : "..."} ` +
    `${LETTER[piece.type]}${from}${captured ? "x" : "-"}${to}${gaveCheck ? "+" : ""}`;
  const log = [...game.log, line];
  if (grew) log.push(`Tree grew on ${grew}`);

  const next = {
    ...game,
    board,
    turn: enemy,
    enPassant: result.enPassant ?? null,
    castling: result.castling ?? game.castling,
    trees,
    phase,
    phaseMoves,
    sapling,
    grew,
    flares,
    plies,
    lastMove: { from, to },
    log,
  };

  // 4) game khatam?
  if (!legalMoves(next).length) {
    const checked = isAttacked(board, kingSquare(board, enemy), mover, trees);
    next.winner = checked ? mover : "draw";
    next.reason = checked
      ? `${PLAYERS[enemy]} is checkmated.`
      : "Stalemate: no legal moves.";
  } else if (plies >= MAX_PLIES) {
    next.winner = "draw";
    next.reason = "Draw: move limit reached.";
  }

  return next;
}

/* ---------- darkness: `viewer` ko kaun se squares dikhte hain ---------- */
export function visibleSquares(game, viewer) {
  const visible = new Set();
  const lightUp = (sq, radius) => {
    const f = fileOf(sq);
    const r = rankOf(sq);
    for (let df = -radius; df <= radius; df++) {
      for (let dr = -radius; dr <= radius; dr++) {
        const s = sqOf(f + df, r + dr);
        if (s) visible.add(s);
      }
    }
  };

  for (const [sq, p] of Object.entries(game.board)) {
    if (p && p.color === viewer) lightUp(sq, VISION);
  }
  for (const flare of game.flares) {
    if (flare.by !== viewer && flare.until > game.plies) lightUp(flare.sq, 1);
  }
  return visible;
}

/* ---------- computer ki chaal ---------- */
/* Level 1: random. Level 2: capture pasand. Level 3: apne piece bachata hai.
 * Note: AI poora board dekh sakta hai (andhera sirf player ke liye hai). */
export function chooseForestMove(game, level = 2) {
  const moves = legalMoves(game);
  if (!moves.length) return null;
  if (level <= 1) return moves[Math.floor(Math.random() * moves.length)];

  const me = game.turn;
  const foe = opposite(me);
  let best = [];
  let bestScore = -Infinity;

  for (const m of moves) {
    const piece = game.board[m.from];
    const target = game.board[m.to];
    let score = (target ? VALUES[target.type] : 0) + Math.random() * 0.3;

    const res = applyMove(game.board, m.from, m.to, game.enPassant, game.castling, "q");
    if (res?.board) {
      if (piece.type === "p" && (m.to[1] === "8" || m.to[1] === "1")) score += 8;

      if (level >= 3) {
        if (isAttacked(res.board, m.to, foe, game.trees)) {
          const defended = isAttacked(res.board, m.to, me, game.trees);
          score -= VALUES[piece.type] * (defended ? 0.3 : 1);
        }
        if (isAttacked(res.board, kingSquare(res.board, foe), me, game.trees)) score += 0.4;
        const centre = 3.5 - Math.max(Math.abs(fileOf(m.to) - 3.5), Math.abs(rankOf(m.to) - 4.5));
        if (piece.type !== "k") score += centre * 0.05;
      }
    }

    if (score > bestScore + 1e-9) {
      bestScore = score;
      best = [m];
    } else if (Math.abs(score - bestScore) <= 1e-9) {
      best.push(m);
    }
  }
  return best[Math.floor(Math.random() * best.length)];
}
