import test from "node:test";
import assert from "node:assert/strict";
import { gradeMoves, playedOutcome, moverWin } from "../src/grading.js";

const mv = (color, from, to, extra = {}) => ({ color, from, to, piece: "n", ...extra });
const base = (m, i) => ({ ply: i + 1, color: m.color, san: "x", from: m.from, to: m.to });
const L = (uci, score, pvUci = uci) => ({ uci, score, pvUci });
const E = (...lines) => ({ lines, bestSan: "", pvSan: "" });

/* ---------- playedOutcome ---------- */

test("a move outside the MultiPV lines cannot beat the last listed line", () => {
  // White to move. Best +1.0, 2nd +0.8. Played g1h3 is not listed, but the NEXT search noisily says +1.5 for White.
  const before = E(L("e2e4", 1.0), L("d2d4", 0.8));
  const after = E(L("e7e5", 1.5));
  const out = playedOutcome(before, after, "g1h3", "w");
  assert.equal(out.score, 0.8);
  assert.ok(out.win <= moverWin(0.8, "w") + 1e-9);
});

test("a move outside the lines keeps its own (worse) score when the next search is worse than the last line", () => {
  const before = E(L("e2e4", 1.0), L("d2d4", 0.8));
  const after = E(L("d8h4", 4.0)); // black now has -? from White POV = -(-)... score is White POV: 4.0 means good for White
  const white = playedOutcome(before, after, "g1h3", "w");
  assert.equal(white.score, 0.8); // capped, because 4.0 > 0.8

  const afterBad = E(L("d8h4", -3.0));
  const bad = playedOutcome(before, afterBad, "g1h3", "w");
  assert.equal(bad.score, -3.0);
});

test("black perspective cap works the other way round", () => {
  const before = E(L("e7e5", -1.0), L("c7c5", -0.8)); // scores are White POV
  const after = E(L("e2e4", -2.5)); // noisy: looks even better for Black than the best line
  const out = playedOutcome(before, after, "a7a6", "b");
  assert.equal(out.score, -0.8);
});

/* ---------- gradeMoves ---------- */

test("noisy next-position search no longer turns a bad move into Excellent", () => {
  const moves = [mv("w", "g1", "h3")];
  const evals = [E(L("e2e4", 1.0), L("d2d4", 0.9)), E(L("e7e5", 3.0))];
  const out = gradeMoves(moves, moves.map(base), evals);
  // capped at 0.9 -> win loss tiny -> Excellent/Good is correct here; the point: never BETTER than 0.9
  assert.ok(out[0].winLoss <= moverWin(1.0, "w") - moverWin(0.9, "w") + 1e-6);
});

test("a real blunder is still a Blunder", () => {
  const moves = [mv("w", "g1", "h3")];
  const evals = [E(L("e2e4", 0.3), L("d2d4", 0.2)), E(L("d8h4", -6.0))];
  const out = gradeMoves(moves, moves.map(base), evals);
  assert.equal(out[0].cat, "Blunder");
});

test("mate in 15 is a mate (threshold 50, not 90): missing it is a Miss", () => {
  // best line: mate in 15 for White (score 85). Played move keeps +9 only.
  const moves = [mv("w", "a2", "a3")];
  const evals = [E(L("e2e4", 85), L("a2a3", 9.0)), E(L("e7e5", 9.0))];
  const out = gradeMoves(moves, moves.map(base), evals);
  assert.equal(out[0].cat, "Miss");
});

test("best move stays Best", () => {
  const moves = [mv("w", "e2", "e4")];
  const evals = [E(L("e2e4", 0.3), L("d2d4", 0.25)), E(L("e7e5", 0.3))];
  assert.equal(gradeMoves(moves, moves.map(base), evals)[0].cat, "Best");
});

