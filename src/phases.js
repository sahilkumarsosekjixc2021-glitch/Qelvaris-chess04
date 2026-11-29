import { moveAccuracy } from "./grading.js";

/* Opening / middlegame / endgame accuracy. Pure (no chess.js): works from the FEN of each position. */

export const PHASES = ["opening", "middlegame", "endgame"];

const OPENING_PLIES = 20; // first 10 moves
const ENDGAME_MATERIAL = 20; // pieces left (not pawns/kings), both sides together: N/B=3, R=5, Q=9 (start = 62)
const VALUE = { n: 3, b: 3, r: 5, q: 9 };

export function pieceMaterial(fen) {
  let total = 0;
  for (const ch of String(fen || "").split(" ")[0]) {
    total += VALUE[ch.toLowerCase()] || 0;
  }
  return total;
}

/* Phase of the position in which move number `index` (0-based) was played. */
export function phaseOf(index, fen) {
  if (pieceMaterial(fen) <= ENDGAME_MATERIAL) return "endgame";
  return index < OPENING_PLIES ? "opening" : "middlegame";
}

/* { opening, middlegame, endgame } -> { acc, n } for one colour, or null when that side had no moves there. */
export function phaseAccuracy(fens, moves, color) {
  const buckets = { opening: [], middlegame: [], endgame: [] };

  moves.forEach((move, index) => {
    if (move.color !== color || move.cat === "Pending") return;
    buckets[phaseOf(index, fens[index])].push(moveAccuracy(move.winLoss ?? 0));
  });

  const out = {};
  for (const phase of PHASES) {
    const list = buckets[phase];
    out[phase] = list.length
      ? { acc: Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10, n: list.length }
      : null;
  }
  return out;
}
