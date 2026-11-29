/*
  /api/explorer?fen=<FEN>&db=lichess|masters

  Lichess opening explorer ab bina token ke band hai (anonymous requests allowed nahi).
  Isliye browser seedha Lichess ko nahi bulata: token sirf is server function me rehta hai.

  Setup:
    1) https://lichess.org/account/oauth/token par ek personal token banao (koi scope select mat karo).
    2) Hosting ke environment variables me LICHESS_EXPLORER_TOKEN = <token> daalo (VITE_ ke bina).
    3) Redeploy. Local test ke liye `vercel dev` chalao, kyunki sirf `vite` /api nahi chalata.

  Format Vercel serverless function ka hai (jaise /api/coach). Doosre host par signature badalna pad sakta hai.
*/

const EXPLORER = "https://explorer.lichess.org";

// Sirf valid FEN jaane do: random text Lichess tak nahi pahunchna chahiye
const FEN_RE = /^[1-8pnbrqkPNBRQK/]{8,80} [wb] (?:[KQkq]{1,4}|-) (?:[a-h][36]|-)(?: \d{1,3} \d{1,4})?$/;

const SPEEDS = "blitz,rapid,classical";
const RATINGS = "1000,1200,1400,1600,1800,2000,2200,2500";

function fail(res, status, code) {
  return res.status(status).json({ error: { code } });
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return fail(res, 405, "method-not-allowed");
  }

  const token = process.env.LICHESS_EXPLORER_TOKEN;
  if (!token) return fail(res, 503, "not-configured");

  const fen = String(req.query?.fen || "").trim();
  if (fen.length > 100 || !FEN_RE.test(fen)) return fail(res, 400, "bad-fen");

  const db = req.query?.db === "masters" ? "masters" : "lichess";
  const params = new URLSearchParams({ fen, moves: "3", topGames: "0", recentGames: "0" });
  if (db === "lichess") {
    params.set("variant", "standard");
    params.set("speeds", SPEEDS);
    params.set("ratings", RATINGS);
  }

  let upstream;
  try {
    upstream = await fetch(`${EXPLORER}/${db}?${params}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return fail(res, 502, "upstream-unreachable");
  }

  if (upstream.status === 429) {
    res.setHeader("Retry-After", upstream.headers.get("retry-after") || "60");
    return fail(res, 429, "rate-limited");
  }
  if (!upstream.ok) return fail(res, 502, `upstream-${upstream.status}`);

  let json;
  try {
    json = await upstream.json();
  } catch {
    return fail(res, 502, "upstream-bad-json");
  }

  // Sirf kaam ka data wapas bhejo (chhota response, aur cache karna aasaan)
  const count = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
  const body = {
    white: count(json.white),
    draws: count(json.draws),
    black: count(json.black),
    moves: (Array.isArray(json.moves) ? json.moves : []).slice(0, 3).map((m) => ({
      uci: String(m.uci || ""),
      san: String(m.san || ""),
      white: count(m.white),
      draws: count(m.draws),
      black: count(m.black),
    })),
  };

  // Ek position ke stats roz nahi badalte: CDN pe cache, taaki Lichess par kam load jaye
  res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
  return res.status(200).json(body);
}
