/* Pure move-grading logic. No imports on purpose: it runs in Node for tests (grading.test.mjs)
   and in the browser. chessUtils.js re-exports everything here, so existing imports keep working. */

/* ---------- Win chance and accuracy (Lichess formulas) ---------- */

// pawns from White's view -> White's winning chance 0-100
export function winChance(pawns) {
  const cp = Math.max(-1000, Math.min(1000, (Number(pawns) || 0) * 100));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

export function moverWin(pawns, color) {
  const white = winChance(pawns);
  return color === "w" ? white : 100 - white;
}

export function moveAccuracy(loss) {
  const value = 103.1668 * Math.exp(-0.04354 * loss) - 3.1669;
  return Math.max(0, Math.min(100, value));
}

/* ---------- Tunables ---------- */

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const MATE_SCORE = 50; // |score| >= 50 pawns means a forced mate (parseInfoLine stores mate in N as 100 - N)
const TIE_WIN = 1.0; // a move this close (win%) to the engine's best counts as "best"
const round2 = (value) => Number(value.toFixed(2));

const uciOf = (move) => move.from + move.to + (move.promotion || "");
const pvTokens = (pv) => String(pv || "").trim().split(/\s+/).filter(Boolean);

/* Position score for the side that moved (positive = good for the mover). */
const moverScore = (score, color) => (color === "w" ? score : -score);

/*
  How good was the move that was actually played, measured as fairly as the search allows.
  - Listed in the MultiPV lines of its own position: use that line (same search as the best move).
  - Not listed: it cannot be better than the LAST listed line (otherwise the engine would have listed it),
    so the score from the next position's separate search is capped by that line. Without this cap a
    noisy deeper search of the next position could make a bad move look harmless.
  Shared by gradeMoves and by engine.js (which decides what to search again), so both always agree.
*/
export function playedOutcome(before, after, played, color) {
  const best = before.lines[0];
  const winBefore = moverWin(best.score, color);
  const line = before.lines.find((l) => l.uci === played) || null;

  if (line) return { line, winBefore, win: moverWin(line.score, color), score: line.score };

  const reply = after.lines[0];
  let score = reply.score;
  if (before.lines.length >= 2) {
    const last = before.lines[before.lines.length - 1];
    if (moverScore(last.score, color) < moverScore(score, color)) score = last.score;
  }
  return { line: null, winBefore, win: moverWin(score, color), score };
}

/*
  moves : chess.js verbose moves of the game
  bases : baseMove() objects, same length as moves
  evals : evals[i] = engine result of position i ({ lines:[{uci,score,pvUci}], bestSan, pvSan })
  opts  : { custom: boolean, isBook: (index) => boolean }

  Fixes over the first version:
  - the played move is looked up in the MultiPV lines of the position BEFORE it, so its loss is
    measured against the best move in the SAME search (less noise than comparing two shallow searches)
  - a move within TIE_WIN of the best line counts as best
  - Book only wins when the move is not actually bad
  - Brilliant needs a real sacrifice (no recapture by the same player on the next ply)
  - failing to play a forced mate is a Miss
*/
export function gradeMoves(moves, bases, evals, opts = {}) {
  const { custom = false, isBook = () => false } = opts;
  const out = [];
  let previousLoss = null;

  moves.forEach((move, index) => {
    const base = bases[index];
    const before = evals[index];
    const after = evals[index + 1];

    if (!before || !after || !before.lines?.length || !after.lines?.length) {
      out.push({ ...base, cat: "Pending" });
      previousLoss = null;
      return;
    }

    const color = move.color;
    const played = uciOf(move);
    const bestLine = before.lines[0];
    const replyLine = after.lines[0];

    const outcome = playedOutcome(before, after, played, color);
    const winBefore = outcome.winBefore;
    const playedLine = outcome.line;

    const isTopLine = Boolean(bestLine.uci) && bestLine.uci === played;
    const isTie = Boolean(playedLine) && winBefore - outcome.win <= TIE_WIN;
    const playedBest = isTopLine || isTie;

    // winAfter for the rest of the logic: never better than what the best line promised
    const winAfter = outcome.win;
    const winLoss = playedBest ? 0 : Math.max(0, winBefore - winAfter);

    const sign = color === "w" ? 1 : -1;
    const lossPawns = playedBest
      ? 0
      : Math.min(15, Math.max(0, (bestLine.score - outcome.score) * sign));

    let cat;

    if (winLoss <= 2) cat = playedBest ? "Best" : "Excellent";
    else if (winLoss <= 5) cat = "Good";
    else if (winLoss <= 10) cat = "Inaccuracy";
    else if (winLoss <= 20) cat = "Mistake";
    else cat = "Blunder";

    if (!custom && isBook(index) && winLoss <= 10) {
      cat = "Book";
    } else {
      // Brilliant: a piece sacrifice that stays good and is NOT immediately won back.
      if (cat === "Best" || cat === "Excellent") {
        const replyPv = pvTokens(isTopLine ? bestLine.pvUci : replyLine.pvUci);
        // after our move: [0] = their reply, [1] = our next move (when the PV starts at their reply)
        const theirReply = isTopLine ? replyPv[1] : replyPv[0];
        const ourNext = isTopLine ? replyPv[2] : replyPv[1];
        const lostValue = (VALUE[move.piece] || 0) - (VALUE[move.captured] || 0);
        const captured = Boolean(theirReply) && theirReply.slice(2, 4) === move.to;
        const wonBack = Boolean(ourNext) && ourNext.slice(2, 4) === move.to;
        const sacrifice =
          move.piece !== "p" && move.piece !== "k" && captured && !wonBack && lostValue >= 2;

        if (sacrifice && winAfter >= 40 && winBefore <= 85) cat = "Brilliant";
      }

      // Great: the only move that keeps the position
      if (cat === "Best" && before.lines.length >= 2) {
        const second = moverWin(before.lines[1].score, color);
        if (winBefore - second >= 12 && winBefore >= 30 && winBefore <= 90) cat = "Great";
      }

      // Miss: opponent slipped, we did not punish
      if (
        (cat === "Inaccuracy" || cat === "Mistake") &&
        previousLoss !== null &&
        previousLoss >= 15 &&
        winBefore >= 65
      ) {
        cat = "Miss";
      }

      // Miss: a forced mate was on the board and we did not play it (the win% clamp hides this)
      const hadMate = moverScore(bestLine.score, color) >= MATE_SCORE;
      const stillMate = moverScore(outcome.score, color) >= MATE_SCORE;
      if (hadMate && !stillMate && !playedBest && cat !== "Mistake" && cat !== "Blunder") {
        cat = "Miss";
      }
    }

    previousLoss = winLoss;

    out.push({
      ...base,
      cat,
      winLoss: round2(winLoss),
      loss: round2(lossPawns),
      evalBefore: bestLine.score,
      evalAfter: replyLine.score,
      best: bestLine.uci,
      bestSan: before.bestSan,
      pv: before.pvSan,
    });
  });

  return out;
}
