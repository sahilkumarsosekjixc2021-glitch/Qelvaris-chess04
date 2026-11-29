import { Chess } from "chess.js";
import { dbAll } from "../../storage";

/* Board ke sawal: kaun sa piece free me le liya, kaun hanging hai, endgame kahan se aaye.
   Mission ya UI ka koi hisaab yahan nahi hai. */

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

function isFree(chess, move) {
  if (!move.captured || move.captured === "k") return false;

  const gain = VALUE[move.captured];
  const risk = VALUE[move.piece];

  chess.move(move);
  const recapture = chess.moves({ verbose: true }).some((m) => m.to === move.to && m.captured);
  chess.undo();

  return !recapture ? gain > 0 : gain - risk >= 2;
}

function withTurn(fen, color) {
  const parts = String(fen).split(" ");
  parts[1] = color;
  parts[3] = "-";
  return parts.join(" ");
}

export function hangingPieces(fen, color) {
  try {
    const chess = new Chess(withTurn(fen, color === "w" ? "b" : "w"));
    const found = new Map();

    for (const move of chess.moves({ verbose: true })) {
      if (isFree(chess, move) && !found.has(move.to)) found.set(move.to, { square: move.to, piece: move.captured });
    }

    return [...found.values()];
  } catch {
    return [];
  }
}

export function wasFreeCapture(fenBefore, from, to, promotion) {
  try {
    const chess = new Chess(fenBefore);
    const move = chess.move({ from, to, promotion });
    if (!move) return false;
    chess.undo();
    return isFree(chess, move);
  } catch {
    return false;
  }
}

const PIECE_NAME = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen" };
export const pieceName = (code) => PIECE_NAME[code] || "piece";

const STANDARD_ENDGAMES = [
  "8/5k2/8/8/8/8/2Q5/4K3 w - - 0 1",
  "8/8/8/4k3/8/8/8/R3K3 w - - 0 1",
  "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
];

export async function pickEndgame() {
  try {
    const items = (await dbAll("training")).filter((item) => item.leak === "endgame-conversion" && item.fen);
    const usable = items.filter((item) => {
      try {
        const chess = new Chess(item.fen);
        return !chess.isGameOver();
      } catch {
        return false;
      }
    });

    if (usable.length) {
      const item = usable[Math.floor(Math.random() * usable.length)];
      return { fen: item.fen, userColor: item.userColor === "b" ? "b" : "w", own: true };
    }
  } catch {}

  return { fen: STANDARD_ENDGAMES[Math.floor(Math.random() * STANDARD_ENDGAMES.length)], userColor: "w", own: false };
}
