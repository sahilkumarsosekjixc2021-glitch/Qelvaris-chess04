import { Chess } from "chess.js";
import { findOpening, isBookMove } from "./openings";
import { gradeMoves, moverWin, moveAccuracy } from "./grading";
import { winChance, MATE_SCORE } from "./grading";

/* ---------- Move labels ---------- */

export const CATEGORIES = {
  Brilliant: { symbol: "!!", color: "#22b8cf" },
  Great: { symbol: "!", color: "#5b8def" },
  Best: { symbol: "★", color: "#4caf63" },
  Excellent: { symbol: "✓", color: "#8bc34a" },
  Good: { symbol: "•", color: "#8fa79b" },
  Book: { symbol: "B", color: "#a97c50" },
  Inaccuracy: { symbol: "?!", color: "#e8b923" },
  Miss: { symbol: "✕", color: "#e5737f" },
  Mistake: { symbol: "?", color: "#f0903a" },
  Blunder: { symbol: "??", color: "#e0453d" },
  Pending: { symbol: "…", color: "#5c6470" },
};

export const CATEGORY_ORDER = [
  "Brilliant",
  "Great",
  "Best",
  "Excellent",
  "Good",
  "Book",
  "Inaccuracy",
  "Miss",
  "Mistake",
  "Blunder",
];

// "Next key moment" in moves par ruka karta hai
export const KEY_CATEGORIES = ["Brilliant", "Great", "Miss", "Mistake", "Blunder"];

/* ---------- Win chance and accuracy ---------- */

// Win chance / accuracy / grading rules ab grading.js mein hain (Node tests ke liye pure file).
export { winChance, moverWin, moveAccuracy } from "./grading";

const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));

function stdDev(list) {
  const mean = list.reduce((a, b) => a + b, 0) / list.length;
  return Math.sqrt(list.reduce((a, b) => a + (b - mean) ** 2, 0) / list.length);
}

/*
  Lichess-style move weights: a move played in a calm position matters less than one played while the
  evaluation is swinging. weights[i] belongs to moves[i]. Returns null when the game has no full set of
  scores (old saved games, pending moves), and the plain average is used instead.
*/
function volatilityWeights(moves) {
  if (moves.length < 2) return null;
  const seq = [];

  for (const move of moves) {
    if (!move || typeof move.evalBefore !== "number") return null;
    seq.push(winChance(move.evalBefore));
  }

  const last = moves[moves.length - 1];
  if (typeof last.evalAfter !== "number") return null;
  seq.push(winChance(last.evalAfter));

  const n = seq.length;
  const size = clamp(Math.floor(n / 10), 2, 8);
  const windows = [];
  for (let i = 0; i < size - 2; i += 1) windows.push(seq.slice(0, size));
  for (let i = 0; i + size <= n; i += 1) windows.push(seq.slice(i, i + size));

  return windows.slice(0, n - 1).map((w) => clamp(stdDev(w), 0.5, 12));
}

/* items = [{ acc, weight }]. Mean of (weighted mean, harmonic mean): the harmonic part punishes one bad move. */
function combine(items) {
  if (!items.length) return null;
  const totalWeight = items.reduce((a, b) => a + b.weight, 0);
  const mean = items.reduce((a, b) => a + b.acc * b.weight, 0) / totalWeight;
  const harmonic = items.length / items.reduce((a, b) => a + 1 / Math.max(b.acc, 1), 0);
  return Math.round(((mean + harmonic) / 2) * 10) / 10;
}

export function summarize(moves) {
  const counts = { w: {}, b: {} };
  const accs = { w: [], b: [] };
  const weights = volatilityWeights(moves);

  moves.forEach((move, index) => {
    if (!move || move.cat === "Pending") return;
    counts[move.color][move.cat] = (counts[move.color][move.cat] || 0) + 1;
    accs[move.color].push({ acc: moveAccuracy(move.winLoss ?? 0), weight: weights ? weights[index] : 1 });
  });

  return { counts, acc: { w: combine(accs.w), b: combine(accs.b) } };
}

export function formatEval(score) {
  if (typeof score !== "number" || !Number.isFinite(score)) return "—";
  const abs = Math.abs(score);

  if (abs >= MATE_SCORE) {
    const n = Math.round(100 - abs);
    return n <= 0 ? "Mate" : `${score > 0 ? "+" : "-"}M${n}`;
  }

  return `${score > 0 ? "+" : ""}${score.toFixed(1)}`;
}

/* ---------- Reading a PGN ---------- */

const strip = (san) => san.replace(/[+#]/g, "");

export function parseGame(text) {
  const chess = new Chess();
  chess.loadPgn(text);

  const verbose = chess.history({ verbose: true });
  if (!verbose.length) throw new Error("PGN has no moves");

  const headers = chess.getHeaders();
  const custom = Boolean(headers.FEN);
  const replay = custom ? new Chess(headers.FEN) : new Chess();
  const fens = [replay.fen()];

  for (const move of verbose) {
    replay.move(move.san);
    fens.push(replay.fen());
  }

  const sans = verbose.map((move) => move.san);

  return {
    pgn: chess.pgn(),
    moves: verbose,
    sans,
    clean: sans.map(strip),
    fens,
    headers,
    custom,
    result: headers.Result || "*",
    opening: custom ? "" : findOpening(sans),
  };
}

function baseMove(parsed, index) {
  const move = parsed.moves[index];
  return {
    ply: index + 1,
    moveNumber: Math.floor(index / 2) + 1,
    color: move.color,
    san: move.san,
    from: move.from,
    to: move.to,
    uci: move.from + move.to + (move.promotion || ""),
  };
}

export function makeBaseMoves(parsed) {
  return parsed.moves.map((_, index) => ({ ...baseMove(parsed, index), cat: "Pending" }));
}

/* ---------- Engine output ---------- */

export function parseInfoLine(line, fen) {
  if (!line.startsWith("info ")) return null;
  if (/\b(lowerbound|upperbound)\b/.test(line)) return null;

  const scoreMatch = line.match(/\bscore\s+(cp|mate)\s+(-?\d+)/);
  const pvMatch = line.match(/\bpv\s+(.+)$/);
  if (!scoreMatch || !pvMatch) return null;

  const value = Number(scoreMatch[2]);
  let score =
    scoreMatch[1] === "mate"
      ? Math.sign(value) * (100 - Math.abs(value))
      : value / 100;

  // Engine side-to-move ke hisaab se batata hai. Hum hamesha White ke hisaab se rakhte hain.
  if (String(fen).split(" ")[1] === "b") score = -score;

  return {
    mpv: Number((line.match(/\bmultipv\s+(\d+)/) || [])[1] || 1),
    depth: Number((line.match(/\bdepth\s+(\d+)/) || [])[1] || 0),
    score,
    pv: pvMatch[1].trim(),
  };
}

export function parsePv(fen, pv) {
  if (!fen || !pv) return [];

  try {
    const chess = new Chess(fen);
    const result = [];

    for (const token of pv.trim().split(/\s+/)) {
      if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(token)) break;

      const move = chess.move({
        from: token.slice(0, 2),
        to: token.slice(2, 4),
        promotion: token.length > 4 ? token[4].toLowerCase() : undefined,
      });

      if (!move) break;
      result.push(move.san);
    }

    return result;
  } catch {
    return [];
  }
}

// lines = [{ uci, score, pvUci }] best se kam best ke order mein
export function makeEval(fen, lines) {
  const sans = parsePv(fen, lines[0]?.pvUci || "");
  return { lines, bestSan: sans[0] || "", pvSan: sans.slice(0, 8).join(" ") };
}

// Checkmate ya draw wali position par engine nahi chalta
export function terminalEval(fen) {
  try {
    const chess = new Chess(fen);
    let score = null;

    if (chess.isCheckmate()) score = chess.turn() === "w" ? -100 : 100;
    else if (chess.isDraw() || chess.isStalemate()) score = 0;

    if (score === null) return null;
    return { lines: [{ uci: "", score, pvUci: "" }], bestSan: "", pvSan: "" };
  } catch {
    return null;
  }
}

/* ---------- Grading ---------- */

const round2 = (value) => Number(value.toFixed(2));

// evals[i] = position i ka result (i = 0 start position). Rules grading.js mein hain.
export function gradeAll(parsed, evals) {
  const bases = parsed.moves.map((_, index) => baseMove(parsed, index));
  return gradeMoves(parsed.moves, bases, evals, {
    custom: Boolean(parsed.custom),
    isBook: (index) => isBookMove(parsed.clean, index),
  });
}

/* ---------- Old format se / mein badalna ---------- */

// History, Coach aur Dashboard abhi purana format padhte hain
const LEGACY_CATEGORY = { Brilliant: "Best", Great: "Best", Book: "Good", Miss: "Mistake" };

export function toLegacyAnalysis(parsed, moves, depth) {
  return moves.map((move, index) => ({
    ply: move.ply,
    moveNumber: move.moveNumber,
    san: move.san,
    color: move.color,
    from: move.from,
    to: move.to,
    fenBefore: parsed.fens[index],
    fenAfter: parsed.fens[index + 1],
    bestMove: move.best || "",
    bestMoveSan: move.bestSan || "",
    bestVariation: move.pv || "",
    beforeScore: move.evalBefore ?? null,
    afterScore: move.evalAfter ?? null,
    loss: move.loss ?? null,
    category: LEGACY_CATEGORY[move.cat] || move.cat,
    depth,
  }));
}

export function fromLegacyAnalysis(analysis, parsed) {
  return parsed.moves.map((move, index) => {
    const base = baseMove(parsed, index);
    const item = analysis[index] || {};
    const cat = item.category && CATEGORIES[item.category] ? item.category : "Pending";

    if (cat === "Pending") return { ...base, cat };

    const hasScores =
      typeof item.beforeScore === "number" && typeof item.afterScore === "number";
    const winLoss =
      cat === "Best" || !hasScores
        ? 0
        : Math.max(0, moverWin(item.beforeScore, move.color) - moverWin(item.afterScore, move.color));

    return {
      ...base,
      cat,
      winLoss: round2(winLoss),
      loss: Number(item.loss) || 0,
      evalBefore: hasScores ? item.beforeScore : null,
      evalAfter: hasScores ? item.afterScore : null,
      best: item.bestMove || "",
      bestSan: item.bestMoveSan || "",
      pv: item.bestVariation || "",
    };
  });
}