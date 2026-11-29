import { Chess } from "chess.js";
import { getLocalJSON, setLocalJSON } from "../../storage";
import { PERSONALITIES } from "./bot";
import { FRESH, SESSION_KEY, SESSION_MAX_AWAY_S } from "./constants";
import { MISSIONS, TIME_CHOICES } from "./missions";

/* QV-RESUME: adhoora game ko save / wapas padhna. Sirf storage + validation hai,
   React ka koi state yahan nahi. useClassicGame.js isse use karta hai. */

/* Play() router isse puchta hai: refresh ke baad seedha Classic me khulna hai? */
export function hasResumableGame() {
  try {
    const snap = getLocalJSON(SESSION_KEY, null);
    if (!snap || snap.v !== 1) return false;
    const away = (Date.now() - Number(snap.savedAt || 0)) / 1000;
    return away >= 0 && away <= SESSION_MAX_AWAY_S;
  } catch {
    return false;
  }
}

export function clearSession() {
  try {
    setLocalJSON(SESSION_KEY, null);
  } catch {
    /* ignore */
  }
}

export function writeSession({ chess, cfg, clocks, stats }) {
  try {
    const last = chess.history({ verbose: true }).slice(-1)[0] || null;

    setLocalJSON(SESSION_KEY, {
      v: 1,
      savedAt: Date.now(),
      pgn: chess.pgn(),
      sans: chess.history(),
      fen: chess.fen(),
      cfg: {
        missionId: cfg.mission ? cfg.mission.id : "open",
        personality: cfg.personality,
        level: cfg.level,
        minutes: cfg.minutes,
        userColor: cfg.userColor,
        startFen: cfg.startFen || null,
      },
      clocks,
      stats,
      lastMove: last ? { from: last.from, to: last.to } : null,
      startNote: cfg.note || "",
    });
  } catch {
    /* storage full / blocked: game phir bhi chalta rahe */
  }
}

/* Saved game padho aur check karo. Theek ho to sab kuch ek object me dega, warna null
   (aur kharab / purana save apne aap hata deta hai). */
export function readSavedGame() {
  let snap = null;

  try {
    snap = getLocalJSON(SESSION_KEY, null);
  } catch {
    snap = null;
  }

  if (!snap || snap.v !== 1 || !snap.cfg || !snap.clocks) return null;

  const away = (Date.now() - Number(snap.savedAt || 0)) / 1000;

  if (!(away >= 0) || away > SESSION_MAX_AWAY_S) {
    clearSession();
    return null;
  }

  try {
    const c = snap.cfg;
    const startFen = c.startFen || null;

    if (!PERSONALITIES.some((p) => p.id === c.personality)) throw new Error("bad-personality");
    if (!(c.level >= 1 && c.level <= 8)) throw new Error("bad-level");
    if (!TIME_CHOICES.includes(c.minutes)) throw new Error("bad-minutes");

    /* Pehle PGN se (clock comments ke saath), na chale to chaalein dohra ke */
    let chess = null;

    try {
      const t = new Chess();
      t.loadPgn(snap.pgn);
      if (t.fen() === snap.fen) chess = t;
    } catch {
      chess = null;
    }

    if (!chess) {
      const t = startFen ? new Chess(startFen) : new Chess();
      for (const san of snap.sans) t.move(san);
      if (t.fen() !== snap.fen) throw new Error("mismatch");
      chess = t;
    }

    if (chess.isGameOver()) {
      clearSession();
      return null;
    }

    const mission =
      c.missionId && c.missionId !== "open"
        ? MISSIONS.find((m) => m.id === c.missionId) || null
        : null;

    const color = c.userColor === "b" ? "b" : "w";
    const side = chess.turn();

    const clocks = {
      w: Number(snap.clocks.w) || 0,
      b: Number(snap.clocks.b) || 0,
    };

    /* Door rehne ka time sirf tumhari baari mein tumhare clock se katta hai */
    if (side === color) {
      clocks[side] = Math.max(0, clocks[side] - away);
    }

    return {
      chess,
      mission,
      color,
      side,
      clocks,
      startFen,
      personality: c.personality,
      level: c.level,
      minutes: c.minutes,
      stats: { ...FRESH, ...(snap.stats || {}) },
      startNote: snap.startNote || "",
      lastMove: snap.lastMove || null,
    };
  } catch (error) {
    console.error("Could not restore the game:", error);
    clearSession();
    return null;
  }
}
