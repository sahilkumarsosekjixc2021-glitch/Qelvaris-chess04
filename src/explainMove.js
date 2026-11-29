// Plain-language reasons for a chess move. Pure functions on top of chess.js (no engine, instant).
// Used by Leak Lab: "why was my move wrong?" and "what does the best move do?".
import { Chess } from "chess.js";

const NAME = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

function tryMove(chess, uci) {
  try {
    return chess.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.length > 4 ? uci[4] : undefined,
    });
  } catch {
    return null;
  }
}

// After `uci` is played from `fen`, what is the most serious thing the opponent can do?
// Returns a short English sentence, or "" when nothing obvious (so the caller keeps its own message).
export function explainWrongMove(fen, uci) {
  try {
    const chess = new Chess(fen);
    const mine = chess.turn();
    const played = tryMove(chess, uci);
    if (!played || chess.isGameOver()) return "";

    const replies = chess.moves({ verbose: true });

    // 1. The opponent can mate at once.
    for (const r of replies) {
      const c = new Chess(chess.fen());
      if (tryMove(c, r.from + r.to + (r.promotion || "")) && c.isCheckmate()) {
        return `After ${played.san}, the opponent has checkmate with ${r.san}.`;
      }
    }

    // 2. The opponent can win material.
    let worst = null;
    for (const r of replies) {
      if (!r.captured) continue;
      const c = new Chess(chess.fen());
      if (!tryMove(c, r.from + r.to + (r.promotion || ""))) continue;
      const recapture = c.moves({ verbose: true }).some((m) => m.to === r.to && m.captured);
      const gain = VALUE[r.captured] - (recapture ? VALUE[r.piece] : 0);
      if (gain >= 1 && (!worst || gain > worst.gain)) worst = { r, gain, recapture };
    }
    if (worst) {
      const { r, recapture } = worst;
      const target = NAME[r.captured];
      if (!recapture) {
        const where = r.to;
        return `After ${played.san}, your ${target} on ${where} is left undefended and ${r.san} wins it for free.`;
      }
      return `After ${played.san}, ${r.san} wins your ${target} for a ${NAME[r.piece]}.`;
    }

    // 3. The opponent gets a check that forks or forces matters: only mention if the move walked into one.
    const checks = replies.filter((r) => r.san.includes("+"));
    if (checks.length && played.piece === "k") {
      return `Moving the king to ${played.to} lets the opponent attack it with ${checks[0].san}.`;
    }
    void mine;
    return "";
  } catch {
    return "";
  }
}

// What does the best move actually do? One short English sentence, or "".
export function explainBestMove(fen, uci) {
  try {
    const chess = new Chess(fen);
    const move = tryMove(chess, uci);
    if (!move) return "";
    if (chess.isCheckmate()) return `${move.san} is checkmate.`;

    const parts = [];
    if (move.captured) {
      const before = new Chess(fen);
      const mv = tryMove(before, uci);
      void mv;
      const recapture = before.moves({ verbose: true }).some((m) => m.to === move.to && m.captured);
      parts.push(
        recapture
          ? `captures the ${NAME[move.captured]} on ${move.to}`
          : `wins the ${NAME[move.captured]} on ${move.to} with nothing to take it back`
      );
    }
    if (chess.inCheck()) parts.push("gives check");
    if (move.promotion) parts.push(`promotes to a ${NAME[move.promotion]}`);
    if (!parts.length) return "";
    return `${move.san} ${parts.join(" and ")}.`;
  } catch {
    return "";
  }
}
