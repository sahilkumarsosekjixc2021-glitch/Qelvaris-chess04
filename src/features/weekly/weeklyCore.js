// Weekly Improvement Report: pure maths, no browser. Compares the last 7 days with the 7 days before.
// Only real learning counts: games you reviewed, positions you actually remembered, days you actually trained.
import { LEAK_DEFS } from "../../leaks";
import { keyOf, shiftKey } from "../streak/streakCore";

const DAY = 86400000;
const SERIOUS = new Set(["Mistake", "Miss", "Blunder"]);

function windowOf(records, from, to) {
  return records.filter((r) => r.time >= from && r.time < to);
}

function seriousPerGame(games) {
  if (!games.length) return null;
  let n = 0;
  for (const g of games) for (const m of g.userMoves || []) if (SERIOUS.has(m.cat)) n += 1;
  return n / games.length;
}

function leakPerGame(games, leakId) {
  if (!games.length) return null;
  let n = 0;
  for (const g of games) {
    n += (g.userMoves || []).filter((m) => m.leak === leakId).length;
    n += (g.gameLeaks || []).filter((x) => x.leakId === leakId).length;
  }
  return n / games.length;
}

const round1 = (x) => Math.round(x * 10) / 10;

export function buildWeeklyReport({ records = [], training = [], streakDays = [], now = Date.now() }) {
  const thisWeek = windowOf(records, now - 7 * DAY, now + DAY);
  const lastWeek = windowOf(records, now - 14 * DAY, now - 7 * DAY);

  // 1. Mistakes reduced (serious mistakes per reviewed game)
  const cur = seriousPerGame(thisWeek);
  const prev = seriousPerGame(lastWeek);
  const mistakes = {
    games: thisWeek.length,
    prevGames: lastWeek.length,
    perGame: cur === null ? null : round1(cur),
    prevPerGame: prev === null ? null : round1(prev),
    change: cur === null || prev === null ? null : round1(prev - cur), // positive = fewer mistakes
  };

  // 2 + 3. Most improved and weakest remaining category
  let improved = null;
  let weakest = null;
  for (const def of LEAK_DEFS) {
    const a = leakPerGame(thisWeek, def.id);
    const b = leakPerGame(lastWeek, def.id);
    if (a !== null && b !== null && b - a > 0 && (!improved || b - a > improved.drop)) {
      improved = { id: def.id, title: def.title, drop: round1(b - a), now: round1(a), before: round1(b) };
    }
    if (a !== null && a > 0 && (!weakest || a > weakest.perGame)) {
      weakest = { id: def.id, title: def.title, perGame: round1(a) };
    }
  }

  // 4. Positions mastered this week (reached box 3+, last practised in the past 7 days)
  const mastered = training.filter((t) => (t.box || 0) >= 3 && (t.lastSeenAt || 0) >= now - 7 * DAY).length;

  // 5. Training consistency: distinct active days out of the last 7
  const today = keyOf(new Date(now));
  const last7 = new Set(Array.from({ length: 7 }, (_, i) => shiftKey(today, -i)));
  const activeDays = new Set(streakDays.filter((d) => last7.has(d))).size;

  return { mistakes, improved, weakest, mastered, activeDays, hasData: thisWeek.length > 0 || activeDays > 0 || mastered > 0 };
}
