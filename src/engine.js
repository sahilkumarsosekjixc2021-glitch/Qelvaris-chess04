import { makeEval, parseInfoLine, terminalEval } from "./chessUtils";

export const ENGINE_URL = "/stockfish/stockfish-19-lite-single.js";

/*
  Two-pass analysis.
  Pass 1: every position gets a quick search (depth). Pass 2: only the moves that look wrong, or that
  look like "the only move", are searched again deeper (depth + 6, MultiPV 3). A shallow search is
  noisy, so a false Blunder or a missed Brilliant is usually settled by the second look. Only about a
  third of the positions are ever searched twice, so the game is not much slower.

  Depth 8 (the old default) was too shallow: good moves looked like mistakes.
*/
export const DEFAULT_DEPTH = 12;
const REFINE_EXTRA_DEPTH = 6; // second look = base depth + this
const REFINE_MAX_DEPTH = 20;
const REFINE_ROUNDS = 3; // a deeper position can change its neighbour's verdict, so look again (max 3 times)
const REFINE_LOSS = 5; // win% lost that makes a move worth a second look
const REFINE_ONLY_MOVE = 10; // best move is this much better than the 2nd best: check it is really the only move
const REFINE_SHARE = 0.35; // at most this share of the positions is searched a second time
const REFINE_MIN_CAP = 8;

/*
  Games import karte waqt (Add games) 30-100 games ek saath analyse hoti hain, aur wahan har game ka doosra
  gehra pass sabse zyada time leta hai. Isliye wahan halka pass: kam depth, kam positions, ek hi round.
  analyseGame(parsed, { depth, refineOptions: IMPORT_REFINE })
*/
export const IMPORT_REFINE = { extraDepth: 3, share: 0.2, rounds: 1, maxPositions: 14 };

/* Same win% curve the grader uses (score is in pawns, White POV). Kept here so engine.js needs nothing new. */
function moverWin(score, color) {
  const cp = Math.max(-10, Math.min(10, color === "w" ? score : -score)) * 100;
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

const uciOf = (move) => move.from + move.to + (move.promotion || "");

/* How wrong was move i, judged the same way the grader does (same search when possible). */
function moveStats(parsed, evals, i) {
  const move = parsed.moves[i];
  const before = evals[i];
  const after = evals[i + 1];
  if (!move || !before?.lines?.length || !after?.lines?.length) return null;

  const top = before.lines[0];
  const played = uciOf(move);
  const playedLine = before.lines.find((line) => line.uci === played);
  const isTop = top.uci === played;

  const winBefore = moverWin(top.score, move.color);
  const winAfter = moverWin((playedLine || after.lines[0]).score, move.color);
  const loss = isTop ? 0 : Math.max(0, winBefore - winAfter);
  const gap = isTop && before.lines[1] ? winBefore - moverWin(before.lines[1].score, move.color) : 0;

  return { loss, gap };
}

/* Positions worth a second look, most suspicious first. */
function pickRefine(parsed, evals, depthAt, deep, room) {
  const wanted = [];

  for (let i = 0; i < parsed.moves.length; i += 1) {
    const stats = moveStats(parsed, evals, i);
    if (!stats) continue;
    if (stats.loss < REFINE_LOSS && stats.gap < REFINE_ONLY_MOVE) continue;
    wanted.push({ i, weight: Math.max(stats.loss, stats.gap) });
  }

  wanted.sort((a, b) => b.weight - a.weight);

  const picked = [];
  for (const { i } of wanted) {
    for (const index of [i, i + 1]) {
      if (depthAt[index] < deep && !picked.includes(index)) picked.push(index);
    }
    if (picked.length >= room) break;
  }

  return picked.slice(0, room);
}

/*
  Stockfish ko ek baar chalake bahut saari games analyse karta hai.
  Har position sirf ek baar analyse hoti hai (aur sirf shak wali positions dobara, gehre depth par).
  Position i ka result move i ke pehle aur move i-1 ke baad, dono ke liye kaam aata hai.

  const engine = createEngine({ multiPv: 2 });
  const evals = await engine.analyseGame(parsed, { depth: 12, onProgress });
  engine.stop();

  onProgress(done, total, stage, refined): stage "scan" while every position is searched once,
  then "refine" (done === total) while the doubtful ones are searched again.
*/
export function createEngine({ multiPv = 2, refineMultiPv = 3 } = {}) {
  let worker = null;
  let booting = null;
  let pending = null;
  let stopped = false;
  let currentMpv = multiPv;

  function onLine(line) {
    if (!pending) return;

    if (line.startsWith("info ")) {
      const info = parseInfoLine(line, pending.fen);
      const seen = pending.found[info?.mpv];
      if (info && (!seen || info.depth >= seen.depth)) pending.found[info.mpv] = info;
      return;
    }

    if (line.startsWith("bestmove")) {
      const job = pending;
      pending = null;

      const lines = Object.values(job.found)
        .sort((a, b) => a.mpv - b.mpv)
        .map((item) => ({ uci: item.pv.split(" ")[0], score: item.score, pvUci: item.pv }));

      if (!lines.length) {
        const token = line.split(" ")[1];
        const uci = token && token !== "(none)" ? token : "";
        lines.push({ uci, score: 0, pvUci: uci });
      }

      job.resolve(makeEval(job.fen, lines));
    }
  }

  // QV-RELIABLE: engine kabhi load na ho ya ek position par atak jaye to hamesha ke liye ruka na rahe
  const BOOT_TIMEOUT_MS = 20000;
  const POSITION_TIMEOUT_MS = 45000;

  function resetWorker() {
    if (worker) {
      try { worker.terminate(); } catch { /* ignore */ }
      worker = null;
    }
    booting = null; // agli baar fir se boot ho sakta hai
  }

  function boot() {
    if (booting) return booting;

    booting = new Promise((resolve, reject) => {
      const bootTimer = setTimeout(() => {
        resetWorker();
        reject(new Error("Stockfish took too long to start. Check your connection and try again."));
      }, BOOT_TIMEOUT_MS);
      const settle = (fn) => (value) => { clearTimeout(bootTimer); fn(value); };
      const resolveBoot = settle(resolve);
      const rejectBoot = settle(reject);

      try {
        worker = new Worker(ENGINE_URL);
      } catch (error) {
        rejectBoot(error);
        return;
      }

      let stage = "uci";

      worker.onmessage = (event) => {
        const line = String(event.data || "");

        if (stage === "uci") {
          if (line === "uciok") {
            stage = "ready";
            currentMpv = multiPv;
            worker.postMessage(`setoption name MultiPV value ${multiPv}`);
            worker.postMessage("isready");
          }
        } else if (stage === "ready") {
          if (line === "readyok") {
            stage = "run";
            resolveBoot();
          }
        } else {
          onLine(line);
        }
      };

      worker.onerror = () => {
        const error = new Error("Stockfish could not start");
        rejectBoot(error);
        if (pending) {
          pending.reject(error);
          pending = null;
        }
      };

      worker.postMessage("uci");
    });

    return booting;
  }

  function analysePosition(fen, depth, mpv = multiPv) {
    return new Promise((resolve, reject) => {
      if (!worker) { reject(new Error("stopped")); return; }
      const timer = setTimeout(() => {
        pending = null;
        resetWorker();
        reject(new Error("Stockfish stopped responding. Please try again."));
      }, POSITION_TIMEOUT_MS);
      pending = {
        fen,
        found: {},
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      };
      if (mpv !== currentMpv) {
        currentMpv = mpv;
        worker.postMessage(`setoption name MultiPV value ${mpv}`);
      }
      worker.postMessage(`position fen ${fen}`);
      worker.postMessage(`go depth ${depth}`);
    });
  }

  /* Pass 2: search the doubtful positions again, deeper. A failure here keeps the quick result. */
  async function refineEvals(parsed, evals, depthAt, depth, onProgress, options = {}) {
    const deep = Math.min(REFINE_MAX_DEPTH, depth + (options.extraDepth ?? REFINE_EXTRA_DEPTH));
    if (deep <= depth) return;

    const total = parsed.fens.length;
    let budget = Math.max(REFINE_MIN_CAP, Math.ceil(total * (options.share ?? REFINE_SHARE)));
    if (options.maxPositions) budget = Math.min(budget, options.maxPositions);
    const rounds = options.rounds ?? REFINE_ROUNDS;
    let refined = 0;

    for (let round = 0; round < rounds && budget > 0; round += 1) {
      const todo = pickRefine(parsed, evals, depthAt, deep, budget);
      if (!todo.length) break;

      for (const index of todo) {
        if (stopped) throw new Error("stopped");

        try {
          if (!worker) await boot(); // an earlier timeout may have restarted the engine
          evals[index] = await analysePosition(parsed.fens[index], deep, refineMultiPv);
        } catch (error) {
          if (stopped || error?.message === "stopped") throw error;
          // keep the quick result for this position
        }

        depthAt[index] = deep; // never try the same position twice
        budget -= 1;
        refined += 1;
        if (onProgress) onProgress(total, total, "refine", refined);
      }
    }
  }

  async function analyseGame(parsed, { depth = DEFAULT_DEPTH, refine = true, refineOptions, onProgress } = {}) {
    await boot();
    if (worker) worker.postMessage("ucinewgame"); // fresh hash: results do not depend on earlier games

    const total = parsed.fens.length;
    const evals = new Array(total).fill(null);
    const depthAt = new Array(total).fill(0);

    for (let i = 0; i < total; i += 1) {
      if (stopped) throw new Error("stopped");

      const terminal = terminalEval(parsed.fens[i]);
      if (terminal) {
        evals[i] = terminal;
        depthAt[i] = Infinity; // nothing to search
      } else {
        evals[i] = await analysePosition(parsed.fens[i], depth);
        depthAt[i] = depth;
      }

      if (onProgress) onProgress(i + 1, total, "scan", 0);
    }

    if (refine) await refineEvals(parsed, evals, depthAt, depth, onProgress, refineOptions);

    return evals;
  }

  function stop() {
    stopped = true;

    if (worker) {
      try {
        worker.terminate();
      } catch {
        // ignore
      }
      worker = null;
    }

    if (pending) {
      pending.reject(new Error("stopped"));
      pending = null;
    }
  }

  return { analyseGame, stop };
}
