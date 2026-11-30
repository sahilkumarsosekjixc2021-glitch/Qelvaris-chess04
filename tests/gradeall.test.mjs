import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

// chessUtils imports chess.js and openings, so only the wiring is checked here (text level).
const src = fs.readFileSync(new URL("../src/chessUtils.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");

test("chessUtils grades through grading.js", () => {
  assert.match(src, /import \{ gradeMoves, moverWin, moveAccuracy \} from "\.\/grading";/);
  assert.match(src, /export \{ winChance, moverWin, moveAccuracy \} from "\.\/grading";/);
  assert.match(src, /return gradeMoves\(parsed\.moves, bases, evals,/);
});
