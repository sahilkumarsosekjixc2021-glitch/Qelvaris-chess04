// Run: node src/grading.test.mjs   (no dependencies)
import { gradeMoves, winChance, moveAccuracy } from "../src/grading.js";

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } };
const line = (uci, score, pvUci = uci) => ({ uci, score, pvUci });
const ev = (...lines) => ({ lines, bestSan: "", pvSan: "" });
const mv = (o) => ({ color: "w", from: "e2", to: "e4", piece: "p", ...o });
const grade = (move, before, after, opts) =>
  gradeMoves([move], [{ ply: 1 }], [before, after], opts)[0];

// formulas
ok(Math.abs(winChance(0) - 50) < 1e-9, "equal position = 50%");
ok(winChance(20) > 97 && winChance(-20) < 3, "clamped at +-10 pawns");
ok(Math.abs(moveAccuracy(0) - 100) < 0.01, "no loss = 100 accuracy");

// 1. top line = Best
{
  const r = grade(mv({}), ev(line("e2e4", 0.3), line("d2d4", 0.2)), ev(line("e7e5", 0.3)));
  ok(r.cat === "Best" && r.winLoss === 0, "top line is Best: " + r.cat);
}
// 2. second line within 1% of best counts as Best (depth noise)
{
  const r = grade(mv({ from: "d2", to: "d4" }), ev(line("e2e4", 0.30), line("d2d4", 0.27)), ev(line("d7d5", 0.1)));
  ok(r.cat === "Best", "near-tie second line = Best: " + r.cat);
}
// 3. played move graded against the SAME search, not the reply search
{
  // reply search says -3.0 (noise), but MultiPV line for the played move says 0.2 => only tiny loss
  const r = grade(mv({ from: "d2", to: "d4" }), ev(line("e2e4", 0.5), line("d2d4", 0.2)), ev(line("d7d5", -3.0)));
  ok(r.winLoss < 5, "uses same-search line, loss=" + r.winLoss);
}
// 4. real blunder still detected (move not in MultiPV -> falls back to reply eval)
{
  const r = grade(mv({ from: "a2", to: "a3" }), ev(line("e2e4", 1.0), line("d2d4", 0.9)), ev(line("d8h4", -6.0)));
  ok(r.cat === "Blunder", "blunder detected: " + r.cat);
}
// 5. Black move: scores are White-POV
{
  const r = grade(mv({ color: "b", from: "e7", to: "e5" }), ev(line("e7e5", 0.3), line("c7c5", 0.4)), ev(line("g1f3", 0.3)));
  ok(r.cat === "Best", "black best move: " + r.cat);
  const bad = grade(mv({ color: "b", from: "a7", to: "a6" }), ev(line("e7e5", 0.0)), ev(line("d1h5", 4.0)));
  ok(bad.cat === "Blunder", "black blunder (white +4): " + bad.cat);
}
// 6. Book move that is actually bad is NOT Book anymore
{
  const bad = grade(mv({ from: "a2", to: "a3" }), ev(line("e2e4", 0.3)), ev(line("d7d5", -4.0)), { isBook: () => true });
  ok(bad.cat !== "Book", "bad 'book' move graded normally: " + bad.cat);
  const fine = grade(mv({}), ev(line("e2e4", 0.3)), ev(line("e7e5", 0.3)), { isBook: () => true });
  ok(fine.cat === "Book", "fine book move stays Book");
}
// 7. Brilliant: knight sac that is not won back
{
  const m = mv({ piece: "n", from: "f3", to: "g5", captured: "p" }); // N takes pawn, lost 3-1 = 2
  const before = ev(line("f3g5", 0.5, "f3g5 h7g5 d1g4"), line("d2d4", 0.3)); // reply captures g5, we play Qg4 (not on g5)
  const r = grade(m, before, ev(line("h7g5", 0.5, "h7g5 d1g4")));
  ok(r.cat === "Brilliant", "real sacrifice = Brilliant: " + r.cat);
}
// 8. Not Brilliant when we simply recapture on the same square
{
  const m = mv({ piece: "n", from: "f3", to: "g5", captured: "p" });
  const before = ev(line("f3g5", 0.5, "f3g5 h7g5 c1g5"), line("d2d4", 0.1)); // we win the piece back on g5
  const r = grade(m, before, ev(line("h7g5", 0.5, "h7g5 c1g5")));
  ok(r.cat !== "Brilliant", "recaptured = not Brilliant: " + r.cat);
}
// 9. Missing a forced mate = Miss
{
  const r = grade(mv({ from: "a2", to: "a3" }), ev(line("d1h5", 97), line("e2e4", 12)), ev(line("e7e5", 12)));
  ok(r.cat === "Miss", "missed mate: " + r.cat);
}
// 10. Great: only move
{
  const r = grade(mv({}), ev(line("e2e4", 1.0), line("d2d4", -2.0)), ev(line("e7e5", 1.0)));
  ok(r.cat === "Great", "only move = Great: " + r.cat);
}
// 11. missing eval -> Pending
{
  const r = gradeMoves([mv({})], [{ ply: 1 }], [null, null])[0];
  ok(r.cat === "Pending", "no eval = Pending");
}

if (fails) { console.log(fails + " test(s) failed"); process.exit(1); }
console.log("grading tests: all passed");
