import { gradeAll, parseGame } from "../../chessUtils";
import { createEngine } from "../../engine";
import { getLang } from "../../i18n/i18n";
import { buildCandidates, seedTraining } from "../../lab";
import { analyseGame as buildRecord } from "../../leaks";
import { makeGameRecord, saveReviewedGame } from "../../library";
import { dbAll, getSetting } from "../../storage";
import { betterLabel, explainMoment } from "../../story";
import { PERSONALITIES } from "./bot";
import { MIN_SAVE_PLIES } from "./constants";

/* Game khatam hone ke baad: engine se check -> library me save -> Leak Lab ke liye positions.
   React ka koi state yahan nahi. Progress "onProgress" se aur engine "registerEngine" se bahar jata hai,
   taaki page chhodne par hook engine ko rok sake.
   Return: { skipped: true }  ya  { skipped: false, gameId, record, tp, added, candidates } */
export async function reviewGame({ chess, cfg, result, onProgress, registerEngine }) {
  const names = await getSetting("my-usernames", []);
  const me = Array.isArray(names) && names[0] ? names[0] : "You";

  const botName = `${
    PERSONALITIES.find((p) => p.id === cfg.personality).label
  } bot (level ${cfg.level})`;

  chess.setHeader("Event", cfg.mission ? `Mission · ${cfg.mission.title}` : "Open play");
  chess.setHeader("White", cfg.userColor === "w" ? me : botName);
  chess.setHeader("Black", cfg.userColor === "b" ? me : botName);
  chess.setHeader("Result", result);
  chess.setHeader("Date", new Date().toISOString().slice(0, 10).replace(/-/g, "."));

  if (cfg.startFen) {
    chess.setHeader("SetUp", "1");
    chess.setHeader("FEN", cfg.startFen);
  }

  if (chess.history().length < MIN_SAVE_PLIES) {
    return { skipped: true };
  }

  const parsed = parseGame(chess.pgn());

  /* Paywall ka depth limit lagana ho to yahin: clampDepth() (features/billing/paywall) */
  const depth =
    Number(await getSetting("analysis-depth", null)) ||
    Number(await getSetting("engineDepth", 12)) ||
    12;

  onProgress(0, parsed.fens.length);

  const engine = createEngine({ multiPv: 2 });
  registerEngine(engine);

  const evals = await engine.analyseGame(parsed, { depth, onProgress });

  engine.stop();
  registerEngine(null);

  const moves = gradeAll(parsed, evals);
  const id = `bot-${Date.now()}`;

  const game = makeGameRecord(parsed, {
    id,
    source: "bot",
    date: new Date().toISOString(),
    userColor: cfg.userColor,
  });

  const saved = await saveReviewedGame({ game, parsed, moves, depth });
  const record = buildRecord(saved, parsed, moves);

  const worst = record.userMoves
    .filter((m) => m.isError && (m.winLoss || 0) >= 6)
    .sort((a, b) => b.winLoss - a.winLoss)[0];

  const tp = worst
    ? {
        fen: worst.fenBefore,
        san: worst.san,
        cat: worst.cat,
        moveNumber: worst.moveNumber,
        better: worst.bestSan ? betterLabel(worst) : "",
        arrow:
          worst.best && worst.best !== worst.uci
            ? {
                from: worst.best.slice(0, 2),
                to: worst.best.slice(2, 4),
              }
            : null,
        text: (() => {
          const e = explainMoment({ ...worst, kind: "mistake" });
          return e[getLang()] || e.en;
        })(),
      }
    : null;

  const before = (await dbAll("training")).length;
  const list = await seedTraining([record]);
  const added = Math.max(0, list.length - before);

  return {
    skipped: false,
    gameId: id,
    record,
    tp,
    added,
    candidates: buildCandidates([record]).length,
  };
}
