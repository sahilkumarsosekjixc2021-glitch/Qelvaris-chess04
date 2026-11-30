/* Stockfish ko Web Worker me chalata hai, taaki page hang na ho.
   Files public/stockfish/ me rakho (dono ka naam same, sirf .js aur .wasm alag):
     public/stockfish/stockfish-19-lite-single.js
     public/stockfish/stockfish-19-lite-single.wasm */

const WORKER_URL = "/stockfish/stockfish-19-lite-single.js";

let shared = null;

/* Poori app me ek hi engine chalta hai */
export function getEngine() {
  if (!shared) shared = createEngine();
  return shared;
}

/* Chal rahi search roko (engine ko band nahi karta) */
export function cancelEngine() {
  if (shared) shared.cancel();
}

/* Page chhodte waqt memory khali karo */
export function destroyEngine() {
  if (shared) {
    shared.destroy();
    shared = null;
  }
}

/* "info depth 10 ... score cp 34 ... pv e2e4 e7e5" line ko samjho.
   Score hamesha WHITE ke hisaab se wapas karta hai (engine side-to-move ke hisaab se deta hai). */
function parseInfo(line, turn) {
  if (line.includes("lowerbound") || line.includes("upperbound")) return null;

  const depth = /\bdepth (\d+)/.exec(line);
  const score = /\bscore (cp|mate) (-?\d+)/.exec(line);
  const pv = / pv (.+)$/.exec(line);
  if (!depth || !score || !pv) return null;

  const multipv = /\bmultipv (\d+)/.exec(line);
  const sign = turn === "w" ? 1 : -1;
  const value = Number(score[2]) * sign;

  return {
    multipv: multipv ? Number(multipv[1]) : 1,
    depth: Number(depth[1]),
    cp: score[1] === "cp" ? value : null,
    mate: score[1] === "mate" ? value : null,
    pv: pv[1].trim().split(/\s+/),
  };
}

function createEngine() {
  const worker = new Worker(WORKER_URL);
  let ready = false;
  let busy = false;
  let failed = null;
  let job = null; // abhi chal rahi search
  let queued = null; // agli search (sirf ek, naya aaya to purana hat jata hai)

  const send = (cmd) => worker.postMessage(cmd);

  function pump() {
    if (!ready || busy || !queued) return;
    job = queued;
    queued = null;
    busy = true;
    send(`setoption name MultiPV value ${job.multipv}`);
    send(`position fen ${job.fen}`);
    send(`go depth ${job.depth}`);
  }

  worker.onmessage = (event) => {
    const line = typeof event.data === "string" ? event.data : "";

    if (line === "uciok") {
      send("isready");
    } else if (line === "readyok") {
      ready = true;
      pump();
    } else if (line.startsWith("info") && job && !job.cancelled) {
      const parsed = parseInfo(line, job.turn);
      if (!parsed) return;
      job.lines[parsed.multipv] = parsed;
      const list = Object.values(job.lines).sort((a, b) => a.multipv - b.multipv);
      job.onUpdate?.(list);
    } else if (line.startsWith("bestmove")) {
      const done = job;
      job = null;
      busy = false;
      if (done) done.resolve(!done.cancelled);
      pump();
    }
  };

  worker.onerror = () => {
    failed = new Error("Engine load nahi hua. Check karo ki /stockfish/ folder me .js aur .wasm dono hain.");
    if (job) job.reject(failed);
    if (queued) queued.reject(failed);
    job = null;
    queued = null;
    busy = false;
  };

  send("uci");

  return {
    /* Position analyse karo. Promise true deta hai jab search poori ho gayi, false agar beech me cancel hui. */
    analyse(fen, { depth = 10, multipv = 3, onUpdate } = {}) {
      return new Promise((resolve, reject) => {
        if (failed) {
          reject(failed);
          return;
        }

        if (queued) queued.resolve(false);

        queued = {
          fen,
          depth,
          multipv,
          onUpdate,
          resolve,
          reject,
          turn: fen.split(" ")[1] || "w",
          lines: {},
          cancelled: false,
        };

        if (busy) {
          job.cancelled = true;
          send("stop");
        } else {
          pump();
        }
      });
    },

    cancel() {
      if (queued) {
        queued.resolve(false);
        queued = null;
      }
      if (busy && job) {
        job.cancelled = true;
        send("stop");
      }
    },

    destroy() {
      try {
        send("quit");
      } catch {
        /* ignore */
      }
      worker.terminate();
    },
  };
}