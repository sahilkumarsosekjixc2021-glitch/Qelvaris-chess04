/*
 * Chess960 (Fischer Random): sirf RULES (React nahi).
 * Pieces ki pehli line (back rank) random hoti hai, dono side ki same.
 * Rules: bishops opposite colour squares pe, king dono rooks ke beech mein.
 *
 * chess.js ka castling sirf normal chess ke liye hai, isliye FEN mein castling "-" rakhte hain
 * (chess.js castling nahi karega) aur Chess960 castling hum khud karte hain.
 * Castling ka tareeka: king ko apne rook ke upar le jao.
 */
import { Chess } from "chess.js";

const FILES = "abcdefgh";
const MAX_PLIES = 500;

export const PLAYERS = { w: "White", b: "Black" };
const VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export const opposite = (color) => (color === "w" ? "b" : "w");
const fileOf = (sq) => FILES.indexOf(sq[0]);
const rankOf = (sq) => Number(sq[1]);
const sqOf = (file, rank) =>
  file < 0 || file > 7 || rank < 1 || rank > 8 ? null : FILES[file] + rank;

/* ---------- starting position ---------- */
export function randomBackRank(rng = Math.random) {
  const rank = Array(8).fill(null);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const free = () => rank.map((p, i) => (p ? null : i)).filter((i) => i !== null);

  rank[pick([1, 3, 5, 7])] = "B"; // ek bishop dark square pe
  rank[pick([0, 2, 4, 6])] = "B"; // doosra light square pe
  rank[pick(free())] = "Q";
  rank[pick(free())] = "N";
  rank[pick(free())] = "N";
  const rest = free();
  ["R", "K", "R"].forEach((p, i) => {
    rank[rest[i]] = p;
  });
  return rank.join("");
}

/* ---------- board <-> FEN ---------- */
function placement(board) {
  const rows = [];
  for (let rank = 8; rank >= 1; rank--) {
    let row = "";
    let empty = 0;
    for (let file = 0; file < 8; file++) {
      const p = board[FILES[file] + rank];
      if (!p) {
        empty++;
        continue;
      }
      if (empty) {
        row += empty;
        empty = 0;
      }
      row += p.color === "w" ? p.type.toUpperCase() : p.type;
    }
    if (empty) row += empty;
    rows.push(row);
  }
  return rows.join("/");
}

/* shared Board component ko `fen` chahiye */
export const toFen = (game) => fenOf(game);

function fenOf(game) {
  return `${placement(game.board)} ${game.turn} - ${game.ep || "-"} ${game.halfmove} ${game.fullmove}`;
}

const openChess = (game) => new Chess(fenOf(game), { skipValidation: true });

function boardFromChess(chess) {
  const out = {};
  chess.board().forEach((row, ri) =>
    row.forEach((p, fi) => {
      if (p) out[FILES[fi] + (8 - ri)] = { type: p.type, color: p.color };
    })
  );
  return out;
}

const rightsKey = (r) => (r.wK ? "K" : "") + (r.wQ ? "Q" : "") + (r.bK ? "k" : "") + (r.bQ ? "q" : "");
const positionKey = (game) =>
  `${placement(game.board)} ${game.turn} ${rightsKey(game.rights)} ${game.ep || "-"}`;

export function createGame(backRank) {
  const board = {};
  [...backRank].forEach((letter, i) => {
    const type = letter.toLowerCase();
    board[FILES[i] + 1] = { type, color: "w" };
    board[FILES[i] + 8] = { type, color: "b" };
    board[FILES[i] + 2] = { type: "p", color: "w" };
    board[FILES[i] + 7] = { type: "p", color: "b" };
  });
  const game = {
    backRank,
    kingFile: backRank.indexOf("K"),
    rookQ: backRank.indexOf("R"),
    rookK: backRank.lastIndexOf("R"),
    board,
    turn: "w",
    rights: { wK: true, wQ: true, bK: true, bQ: true },
    ep: null,
    halfmove: 0,
    fullmove: 1,
    plies: 0,
    lastMove: null,
    lastCastle: null, // { kingTo, rookTo } castling ke effect ke liye
    winner: null,
    reason: "",
    log: [],
    seen: {},
  };
  game.seen[positionKey(game)] = 1;
  return game;
}

/* ---------- attacks (castling ke liye) ---------- */
function attacked(board, sq, by) {
  const f = fileOf(sq);
  const r = rankOf(sq);
  const pr = by === "w" ? r - 1 : r + 1;
  for (const df of [-1, 1]) {
    const s = sqOf(f + df, pr);
    if (s && board[s]?.color === by && board[s].type === "p") return true;
  }
  for (const [df, dr] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) {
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
  const dirs = [[1, 0, "r"], [-1, 0, "r"], [0, 1, "r"], [0, -1, "r"], [1, 1, "b"], [1, -1, "b"], [-1, 1, "b"], [-1, -1, "b"]];
  for (const [dx, dy, kind] of dirs) {
    let ff = f + dx;
    let rr = r + dy;
    for (;;) {
      const s = sqOf(ff, rr);
      if (!s) break;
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

/* ---------- moves ---------- */
function castleMoves(game) {
  const c = game.turn;
  const rank = c === "w" ? 1 : 8;
  let chess;
  try {
    chess = openChess(game);
  } catch {
    return [];
  }
  if (chess.isCheck()) return [];

  const out = [];
  for (const side of ["K", "Q"]) {
    if (!game.rights[c + side]) continue;

    const kf = game.kingFile;
    const rf = side === "K" ? game.rookK : game.rookQ;
    const kd = side === "K" ? 6 : 2; // king g ya c file pe
    const rd = side === "K" ? 5 : 3; // rook f ya d file pe
    const kSq = FILES[kf] + rank;
    const rSq = FILES[rf] + rank;

    if (game.board[kSq]?.type !== "k" || game.board[kSq].color !== c) continue;
    if (game.board[rSq]?.type !== "r" || game.board[rSq].color !== c) continue;

    // king aur rook ke raaste mein (unke apne squares chhodkar) koi nahi hona chahiye
    const lo = Math.min(kf, rf, kd, rd);
    const hi = Math.max(kf, rf, kd, rd);
    let ok = true;
    for (let f = lo; f <= hi; f++) {
      if (f === kf || f === rf) continue;
      if (game.board[FILES[f] + rank]) ok = false;
    }
    if (!ok) continue;

    // king jis raaste se guzre, wahan attack nahi hona chahiye
    const tmp = { ...game.board };
    delete tmp[kSq];
    delete tmp[rSq];
    const step = Math.sign(kd - kf);
    const path = [];
    for (let f = kf; f !== kd; f += step) path.push(f);
    path.push(kd);
    if (path.some((f) => attacked(tmp, FILES[f] + rank, opposite(c)))) continue;

    out.push({ from: kSq, to: rSq, castle: side });
  }
  return out;
}

export function legalMoves(game) {
  let moves;
  try {
    moves = openChess(game).moves({ verbose: true });
  } catch {
    return [];
  }
  const seen = new Set();
  const out = [];
  for (const m of moves) {
    if (m.promotion && m.promotion !== "q") continue;
    const key = m.from + m.to;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ from: m.from, to: m.to });
  }
  return [...out, ...castleMoves(game)];
}

export function kingInCheck(game) {
  try {
    if (!openChess(game).isCheck()) return null;
  } catch {
    return null;
  }
  return (
    Object.keys(game.board).find(
      (sq) => game.board[sq].type === "k" && game.board[sq].color === game.turn
    ) || null
  );
}

/* ---------- ek move chalao ---------- */
export function playMove(game, from, to) {
  if (game.winner) return null;
  const move = legalMoves(game).find((m) => m.from === from && m.to === to);
  if (!move) return null;

  const mover = game.turn;
  const enemy = opposite(mover);
  const piece = game.board[from];
  const rights = { ...game.rights };

  let board;
  let ep = null;
  let halfmove;
  let san;
  let landed = to;
  let lastCastle = null;

  if (move.castle) {
    const rank = mover === "w" ? 1 : 8;
    const kd = move.castle === "K" ? 6 : 2;
    const rd = move.castle === "K" ? 5 : 3;
    board = { ...game.board };
    delete board[from];
    delete board[to];
    board[FILES[kd] + rank] = { type: "k", color: mover };
    board[FILES[rd] + rank] = { type: "r", color: mover };
    rights[mover + "K"] = false;
    rights[mover + "Q"] = false;
    halfmove = game.halfmove + 1;
    san = move.castle === "K" ? "O-O" : "O-O-O";
    landed = FILES[kd] + rank;
    lastCastle = { kingTo: landed, rookTo: FILES[rd] + rank };
  } else {
    let chess;
    let mv;
    try {
      chess = openChess(game);
      mv = chess.move({ from, to, promotion: "q" });
    } catch {
      return null;
    }
    if (!mv) return null;

    board = boardFromChess(chess);
    const parts = chess.fen().split(" ");
    ep = parts[3] === "-" ? null : parts[3];
    halfmove = Number(parts[4]);
    san = mv.san;

    const home = mover === "w" ? 1 : 8;
    const foeHome = mover === "w" ? 8 : 1;
    if (piece.type === "k") {
      rights[mover + "K"] = false;
      rights[mover + "Q"] = false;
    }
    if (piece.type === "r" && rankOf(from) === home) {
      if (fileOf(from) === game.rookK) rights[mover + "K"] = false;
      if (fileOf(from) === game.rookQ) rights[mover + "Q"] = false;
    }
    if (mv.captured === "r" && rankOf(to) === foeHome) {
      if (fileOf(to) === game.rookK) rights[enemy + "K"] = false;
      if (fileOf(to) === game.rookQ) rights[enemy + "Q"] = false;
    }
  }

  const plies = game.plies + 1;
  const next = {
    ...game,
    board,
    turn: enemy,
    rights,
    ep,
    halfmove,
    fullmove: game.fullmove + (mover === "b" ? 1 : 0),
    plies,
    lastMove: { from, to: landed },
    lastCastle,
  };

  let after;
  try {
    after = openChess(next);
  } catch {
    return null;
  }
  const checked = after.isCheck();
  if (move.castle && checked) san += "+";
  next.log = [...game.log, `${Math.floor(game.plies / 2) + 1}${mover === "w" ? "." : "..."} ${san}`];

  const key = positionKey(next);
  next.seen = { ...game.seen, [key]: (game.seen[key] || 0) + 1 };

  if (!legalMoves(next).length) {
    next.winner = checked ? mover : "draw";
    next.reason = checked ? `${PLAYERS[enemy]} is checkmated.` : "Stalemate: no legal moves.";
  } else if (after.isInsufficientMaterial()) {
    next.winner = "draw";
    next.reason = "Draw: not enough pieces to checkmate.";
  } else if (after.isDrawByFiftyMoves()) {
    next.winner = "draw";
    next.reason = "Draw: 50 moves without a capture or pawn move.";
  } else if (next.seen[key] >= 3) {
    next.winner = "draw";
    next.reason = "Draw: the same position came up three times.";
  } else if (plies >= MAX_PLIES) {
    next.winner = "draw";
    next.reason = "Draw: move limit reached.";
  }
  return next;
}

/* ---------- computer ---------- */
/* Level 1: random. Level 2: capture pasand. Level 3: apne piece bachata hai. */
export function chooseMove(game, level = 2) {
  const moves = legalMoves(game);
  if (!moves.length) return null;
  if (level <= 1) return moves[Math.floor(Math.random() * moves.length)];

  const me = game.turn;
  const foe = opposite(me);
  let best = [];
  let bestScore = -Infinity;

  for (const m of moves) {
    const piece = game.board[m.from];
    const target = m.castle ? null : game.board[m.to];
    let score = (target ? VALUES[target.type] : 0) + Math.random() * 0.3;

    if (m.castle) {
      score += 0.6;
    } else {
      if (piece.type === "p" && (m.to[1] === "8" || m.to[1] === "1")) score += 8;

      if (level >= 3) {
        try {
          const c = openChess(game);
          c.move({ from: m.from, to: m.to, promotion: "q" });
          const after = boardFromChess(c);
          if (attacked(after, m.to, foe)) {
            score -= VALUES[piece.type] * (attacked(after, m.to, me) ? 0.3 : 1);
          }
          if (c.isCheck()) score += 0.4;
        } catch {
          /* is move ko ignore karo */
        }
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
