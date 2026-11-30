import test from "node:test";
import assert from "node:assert/strict";
import { phaseOf, phaseAccuracy, pieceMaterial } from "../src/phases.js";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const ENDING = "8/5pk1/6p1/8/3R4/6P1/5PK1/8 w - - 0 1";

test("material and phase", () => {
  assert.equal(pieceMaterial(START), 62);
  assert.equal(phaseOf(0, START), "opening");
  assert.equal(phaseOf(30, START), "middlegame");
  assert.equal(phaseOf(5, ENDING), "endgame");
});

test("phase accuracy splits moves by phase and colour", () => {
  const fens = [START, START, START, ENDING];
  const moves = [
    { color: "w", cat: "Best", winLoss: 0 },
    { color: "b", cat: "Blunder", winLoss: 30 },
    { color: "w", cat: "Best", winLoss: 0 },
    { color: "w", cat: "Mistake", winLoss: 15 },
  ];
  const w = phaseAccuracy(fens, moves, "w");
  assert.equal(w.opening.n, 2);
  assert.ok(w.opening.acc > 99);
  assert.equal(w.middlegame, null);
  assert.equal(w.endgame.n, 1);
  assert.ok(w.endgame.acc < 60);
  assert.equal(phaseAccuracy(fens, moves, "b").opening.n, 1);
});
