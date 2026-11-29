/*
  Next-move stats ka pure logic (React nahi). Position ke liye: log kaunse moves khelte hain,
  aur har move ke baad kitne % jeete / draw / haare (us side ke liye jo move karta hai).
*/

export class NextMovesError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

// 3 numbers ko 100 tak round karo (largest remainder), taaki bar hamesha poori bhare
export function percents(parts) {
  const sum = parts.reduce((a, b) => a + b, 0);
  if (!sum) return parts.map(() => 0);

  const raw = parts.map((p) => (p / sum) * 100);
  const out = raw.map(Math.floor);
  let left = 100 - out.reduce((a, b) => a + b, 0);

  raw
    .map((r, i) => [r - out[i], i])
    .sort((a, b) => b[0] - a[0])
    .forEach(([, i]) => {
      if (left > 0) {
        out[i] += 1;
        left -= 1;
      }
    });

  return out;
}

export const turnOf = (fen) => (String(fen).split(" ")[1] === "b" ? "b" : "w");

// Cache key: FEN ke pehle 4 hisse (move counters se fark nahi padta)
export const keyOf = (fen, db) => `${db}|${String(fen).split(" ").slice(0, 4).join(" ")}`;

// Lichess castling ko "e1h1" (king takes rook) bhejta hai. Board ko "e1g1" chahiye.
export function playableUci(move, turn) {
  if (move.san === "O-O" || move.san === "O-O-O") {
    const rank = turn === "w" ? "1" : "8";
    return `e${rank}${move.san === "O-O" ? "g" : "c"}${rank}`;
  }
  return move.uci;
}

export function formatGames(n) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}k`;
  return String(n);
}

// Lichess ka response -> top 3 moves, mover ke nazariye se win / draw / loss
export function normalize(json, fen) {
  const turn = turnOf(fen);
  const total = (json?.white || 0) + (json?.draws || 0) + (json?.black || 0);

  const moves = (Array.isArray(json?.moves) ? json.moves : [])
    .map((m) => {
      const games = (m.white || 0) + (m.draws || 0) + (m.black || 0);
      const wins = turn === "w" ? m.white || 0 : m.black || 0;
      const losses = turn === "w" ? m.black || 0 : m.white || 0;
      const [win, draw, loss] = percents([wins, m.draws || 0, losses]);

      return {
        uci: m.uci,
        san: m.san,
        games,
        share: total ? Math.round((games / total) * 100) : 0,
        win,
        draw,
        loss,
      };
    })
    .filter((m) => m.games > 0 && m.uci && m.san)
    .sort((a, b) => b.games - a.games)
    .slice(0, 3);

  return { total, moves, turn };
}

const cache = new Map();
const CACHE_LIMIT = 300;

export async function fetchNextMoves(fen, db, signal) {
  const key = keyOf(fen, db);
  if (cache.has(key)) return cache.get(key);

  let res;
  try {
    res = await fetch(`/api/explorer?${new URLSearchParams({ fen, db })}`, { signal });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new NextMovesError("offline");
  }

  if (res.status === 429) throw new NextMovesError("rate-limited");
  if (res.status === 503) throw new NextMovesError("not-configured");
  if (!res.ok) throw new NextMovesError(res.status === 404 ? "not-available" : `http-${res.status}`);

  // `vite` akela /api nahi chalata aur index.html wapas deta hai
  if (!(res.headers.get("content-type") || "").includes("application/json")) {
    throw new NextMovesError("not-available");
  }

  const data = normalize(await res.json(), fen);

  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
  cache.set(key, data);
  return data;
}

export function cachedNextMoves(fen, db) {
  return cache.get(keyOf(fen, db)) || null;
}
