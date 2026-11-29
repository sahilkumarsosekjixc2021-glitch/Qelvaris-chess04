// Collects the FACTS the coach talks about. The language model never calculates chess: Stockfish and
// the app's own game review do, and the model only explains. This file is loaded on first use (dynamic import),
// so the floating button itself stays tiny.
import { Chess } from "chess.js";
import { getSetting } from "../../storage";
import { LEAK_DEFS, computeLeaks, loadReviewedGames } from "../../leaks";
import { evalText, moveNumberOf } from "./coachLogic";

const ENGINE_TIMEOUT_MS = 7000;
const analysisCache = new Map(); // fen -> engine facts, so a second question about the same position is instant

function validFen(fen) {
  try {
    new Chess(fen);
    return true;
  } catch {
    return false;
  }
}

function uciToSan(fen, pv, max) {
  const chess = new Chess(fen);
  const out = [];
  for (const u of (pv || []).slice(0, max)) {
    try {
      const m = chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      if (!m) break;
      out.push(m.san);
    } catch {
      break;
    }
  }
  return out.join(" ");
}

export async function engineFacts(fen) {
  if (analysisCache.has(fen)) return analysisCache.get(fen);
  try {
    const { getEngine } = await import("../../engine2");
    const engine = getEngine();
    let lines = [];
    const run = engine.analyse(fen, { depth: 12, multipv: 3, onUpdate: (list) => { lines = list; } });
    const timeout = new Promise((resolve) => setTimeout(() => resolve("timeout"), ENGINE_TIMEOUT_MS));
    const result = await Promise.race([run, timeout]);
    if (result === "timeout") engine.cancel();
    if (!lines.length) return null;

    const facts = {
      sideToMove: fen.split(" ")[1] === "b" ? "Black" : "White",
      depth: lines[0].depth,
      lines: lines.slice(0, 3).map((ln, i) => ({ rank: i + 1, eval: evalText(ln.cp, ln.mate), line: uciToSan(fen, ln.pv, 6) })),
    };
    if (result !== "timeout" && result !== false) {
      analysisCache.set(fen, facts);
      if (analysisCache.size > 20) analysisCache.delete(analysisCache.keys().next().value);
    }
    return facts;
  } catch (e) {
    console.error("Coach: engine analysis failed:", e);
    return null;
  }
}

// Who the player is: level, goal and the biggest leaks found in their own games.
export async function profileFacts() {
  const out = {};
  try {
    const level = await getSetting("player-level", null);
    const goal = await getSetting("player-goal", null);
    if (level) out.level = level;
    if (goal) out.goal = goal;
  } catch { /* settings not readable: skip */ }
  try {
    const records = await loadReviewedGames();
    if (records.length) {
      const { games, leaks } = computeLeaks(records);
      out.reviewedGames = games;
      out.topLeaks = leaks.slice(0, 3).map((l) => ({ id: l.id, title: l.title, eloPoints: l.points, inGames: l.games, status: l.status }));
    }
  } catch { /* no games yet: skip */ }
  return out;
}

export async function leakFacts(leakId) {
  try {
    const { leaks } = computeLeaks(await loadReviewedGames());
    const l = leaks.find((x) => x.id === leakId);
    const def = LEAK_DEFS.find((x) => x.id === leakId);
    if (!l && !def) return null;
    const src = l || def;
    return {
      id: src.id,
      title: src.title,
      whatItIs: src.text,
      rule: src.ask,
      ...(l
        ? {
            eloPoints: l.points,
            inGames: l.games,
            times: l.occurrences,
            status: l.status,
            examples: (l.examples || []).slice(0, 3).map((e) => ({
              moveNumber: e?.ply ? moveNumberOf(e.ply) : undefined,
              played: e?.san,
              best: e?.bestSan,
              category: e?.cat,
              winChanceLostPct: Math.round(e?.winLoss || 0),
              fen: e?.fenBefore,
            })),
          }
        : {}),
    };
  } catch {
    return null;
  }
}

export async function topLeakTitle() {
  const p = await profileFacts();
  return p.topLeaks?.[0] ? { id: p.topLeaks[0].id, title: p.topLeaks[0].title } : null;
}

// Everything the server gets next to the chat. Live games get NO position data at all.
export async function buildContext({ page, pageCtx = {}, extra = {}, onStatus }) {
  const out = { page, ...(await profileFacts()), ...extra };
  if (page === "Play" || pageCtx.live) {
    out.live = true;
    return out;
  }
  const { fen, ...rest } = pageCtx;
  Object.assign(out, rest);
  if (fen && validFen(fen)) {
    out.fen = fen;
    if (!pageCtx.hideAnswer) {
      onStatus?.("analysing");
      const engine = await engineFacts(fen);
      if (engine) out.engine = engine;
    }
  }
  return out;
}
