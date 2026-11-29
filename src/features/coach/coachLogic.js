// Pure helpers for the coach UI (no React, no engine, no network). Tested in tests/coach.test.mjs.

export const MAX_HISTORY = 10; // turns sent to the server
export const STORE_LIMIT = 30; // turns kept on this device

// Messages that are real conversation (not errors, not the empty streaming placeholder).
export function trimHistory(messages, max = MAX_HISTORY) {
  return (messages || [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim() && !m.error && !m.pending)
    .slice(-max)
    .map((m) => ({ role: m.role, content: m.content }));
}

export function storable(messages) {
  return (messages || [])
    .filter((m) => m && !m.pending && typeof m.content === "string")
    .slice(-STORE_LIMIT)
    .map(({ id, role, content, error }) => ({ id, role, content, ...(error ? { error: true } : {}) }));
}

// Engine score (White's view) -> "+0.35", "-1.20", "mate in 3 for White"
export function evalText(cp, mate) {
  if (mate !== null && mate !== undefined) {
    const n = Math.abs(mate);
    return `mate in ${n} for ${mate > 0 ? "White" : "Black"}`;
  }
  if (cp === null || cp === undefined || !Number.isFinite(cp)) return "unknown";
  const pawns = (cp / 100).toFixed(2);
  return cp > 0 ? `+${pawns}` : pawns;
}

export const moveNumberOf = (ply) => Math.ceil((Number(ply) || 0) / 2);

// Which quick questions to offer for the current page / position.
export function chipsFor(ctx) {
  if (ctx && ctx.live) return ["c_ideas", "c_openings"];
  const list = [];
  if (ctx && ctx.hideAnswer) list.push("c_hint");
  else {
    if (ctx && ctx.puzzle) list.push("c_best");
    else if (ctx && ctx.turningPoint) list.push("c_why");
    if (ctx && ctx.fen) list.push("c_explain");
  }
  list.push("c_plan", "c_leak");
  return list.slice(0, 3);
}

export const LESSON_LABELS = {
  values: "piece values",
  forks: "forks",
  centre: "controlling the centre",
  promote: "promoting pawns",
  hanging: "not hanging pieces",
  develop: "developing pieces",
  backrank: "back-rank tactics",
};
export const lessonLabel = (lesson) => LESSON_LABELS[lesson] || String(lesson || "chess basics");

// Incremental parser for the `data: {...}\n\n` stream that /api/coach sends.
export function createSseParser(onEvent) {
  let buf = "";
  return {
    push(text) {
      buf += String(text).replace(/\r\n/g, "\n");
      let i;
      while ((i = buf.indexOf("\n\n")) !== -1) {
        const block = buf.slice(0, i);
        buf = buf.slice(i + 2);
        const data = block
          .split("\n")
          .filter((l) => l.startsWith("data:"))
          .map((l) => l.slice(5).trimStart())
          .join("\n");
        if (!data) continue;
        try {
          onEvent(JSON.parse(data));
        } catch {
          /* ignore a malformed event */
        }
      }
    },
  };
}

// error code / http status -> key in strings.js
export function errorKey(code, status) {
  if (code === "not-configured") return "err_notconfigured";
  if (code === "unauthenticated" || status === 401) return "err_unauth";
  if (code === "daily-limit") return "err_daily";
  if (code === "rate-limited" || status === 429) return "err_rate";
  if (code === "coach-busy") return "err_busy";
  if (code === "offline") return "err_offline";
  if (code === "not-available" || status === 404 || status === 405) return "err_dev";
  return "err_generic";
}

export function todayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// One friendly nudge per day, never during a game, never while the panel is open.
export function shouldNudge({ page, open, lastKey, key, hasLeak }) {
  if (open || !hasLeak) return false;
  if (page === "Play" || page === "Connect") return false;
  return lastKey !== key;
}

export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
