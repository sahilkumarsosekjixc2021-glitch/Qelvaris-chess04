// Run from the project root:   node apply-coach.mjs
// Makes the small edits the coach needs in files that already exist. It does NOT overwrite whole files,
// so newer changes you pasted from your other account stay. Safe to run twice (already-applied edits are skipped).
// Keeps Windows (CRLF) line endings and saves a one-time backup next to each file as <name>.bak-coach.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

const PATCHES = [
  {
    file: "src/App.jsx",
    steps: [
      {
        name: "import Coach",
        done: 'features/coach/Coach"',
        find: 'import FeedbackButton from "./features/feedback/FeedbackButton"; // QV-FEEDBACK\n',
        replace: 'import FeedbackButton from "./features/feedback/FeedbackButton"; // QV-FEEDBACK\nimport Coach from "./features/coach/Coach"; // QV-COACH\n',
      },
      {
        name: "mount <Coach />",
        done: "<Coach page={active} />",
        find: "{active !== NO_BACKGROUND_PAGE && <FeedbackButton />}",
        replace: "<Coach page={active} />\n      {active !== NO_BACKGROUND_PAGE && <FeedbackButton />}",
      },
    ],
  },
  {
    file: "src/features/blindspot/blindspot.js",
    steps: [
      {
        name: "requestCoachLesson opens the coach",
        done: "// QV-COACH",
        find: `export function requestCoachLesson(leakId) {
  const m = TRAIN_MAP[leakId];
  if (!m) return false;
  try { sessionStorage.setItem(COACH_OPEN_KEY, JSON.stringify({ courseId: m[0], lessonId: m[1] })); } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent("qelvaris-navigate", { detail: "Coach" }));
  return true;
}`,
        replace: `// QV-COACH: "Train this" now opens the floating coach with this leak (the old Coach page no longer exists).
export function requestCoachLesson(leakId) {
  const m = TRAIN_MAP[leakId];
  if (!m) return false;
  window.dispatchEvent(new CustomEvent("qv-coach-ask", { detail: { leakId } }));
  return true;
}`,
      },
    ],
  },
  {
    file: "src/features/onboarding/Onboarding.jsx",
    steps: [
      {
        name: "first lesson opens the coach",
        done: "// QV-COACH",
        find: `        try { sessionStorage.setItem(COACH_OPEN_KEY, JSON.stringify({ courseId: f.course, lessonId: f.lesson })); } catch { /* ignore */ }
        window.dispatchEvent(new CustomEvent("qelvaris-navigate", { detail: "Coach" }));`,
        replace: `        window.dispatchEvent(new CustomEvent("qv-coach-ask", { detail: { lesson: f.lesson } })); // QV-COACH`,
      },
      {
        name: "remove unused COACH_OPEN_KEY import",
        done: "__never__",
        find: 'import { COACH_OPEN_KEY } from "../blindspot/blindspot";\n',
        replace: "",
        optional: true,
      },
    ],
  },
  {
    file: "src/Review.jsx",
    steps: [
      {
        name: "import useCoachContext",
        done: "useCoachContext",
        find: 'import { useExplore } from "./useExplore";\n',
        replace: 'import { useExplore } from "./useExplore";\nimport { useCoachContext } from "./features/coach/coachContext"; // QV-COACH\n',
      },
      {
        name: "tell the coach what Review shows",
        done: 'useCoachContext("Review"',
        find: "  const answerShown = Boolean(tp) && !awaitingGuess;\n",
        replace: `  const answerShown = Boolean(tp) && !awaitingGuess;

  /* QV-COACH: what the floating coach may talk about. While the player is still guessing, the best move stays hidden. */
  useCoachContext("Review", {
    fen: fen || undefined,
    userColor,
    hideAnswer: awaitingGuess,
    turningPoint: tp
      ? {
          moveNumber: Math.ceil(tp.ply / 2),
          played: tp.san,
          category: tp.cat,
          winChanceLostPct: Math.round(tp.winLoss || 0),
          best: awaitingGuess ? undefined : tp.bestSan,
          leak: tp.leak || undefined,
        }
      : undefined,
  });
`,
      },
    ],
  },
  {
    file: "src/LeakLab.jsx",
    steps: [
      {
        name: "import useCoachContext",
        done: "useCoachContext",
        find: 'import { useExplore } from "./useExplore";\n',
        replace: 'import { useExplore } from "./useExplore";\nimport { useCoachContext } from "./features/coach/coachContext"; // QV-COACH\n',
      },
      {
        name: "tell the coach which puzzle is open",
        done: 'useCoachContext("Leak Lab"',
        find: '  const info = leakInfo(item ? item.leak || "other" : leakId);\n',
        replace: `  const info = leakInfo(item ? item.leak || "other" : leakId);

  /* QV-COACH: the coach sees the open puzzle, but never the answer until it is solved or revealed. */
  const inPuzzle = Boolean(item) && section === "train" && view === "session";
  const answerOut = inPuzzle && phase !== "idle" && phase !== "checking";
  useCoachContext("Leak Lab", {
    fen: inPuzzle ? item.fen : undefined,
    userColor: inPuzzle ? item.userColor : undefined,
    hideAnswer: inPuzzle && !answerOut,
    puzzle: inPuzzle
      ? {
          leak: item.leak || undefined,
          youPlayedInGame: item.playedSan || undefined,
          attempts,
          solved: phase === "solved",
          best: answerOut ? item.bestSan || undefined : undefined,
        }
      : undefined,
  });
`,
      },
    ],
  },
];

let problems = 0;
let changedFiles = 0;

for (const { file, steps } of PATCHES) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) {
    console.log(`!! ${file}: file not found (run this from the project root, the folder that has src/ and api/)`);
    problems++;
    continue;
  }
  const original = fs.readFileSync(full, "utf8");
  const crlf = original.includes("\r\n");
  let src = original.replace(/\r\n/g, "\n");
  let touched = false;

  for (const step of steps) {
    if (src.includes(step.done)) {
      console.log(`   ${file}: ${step.name}: already done`);
      continue;
    }
    const count = src.split(step.find).length - 1;
    if (count !== 1) {
      if (step.optional && count === 0) {
        console.log(`   ${file}: ${step.name}: not needed`);
        continue;
      }
      console.log(`!! ${file}: ${step.name}: could not find the exact place (${count} matches). Tell Claude and paste that file.`);
      problems++;
      continue;
    }
    src = src.replace(step.find, () => step.replace);
    touched = true;
    console.log(`OK ${file}: ${step.name}`);
  }

  if (touched) {
    const backup = full + ".bak-coach";
    if (!fs.existsSync(backup)) fs.writeFileSync(backup, original);
    fs.writeFileSync(full, crlf ? src.replace(/\n/g, "\r\n") : src);
    changedFiles++;
  }
}

console.log(problems ? `\nDone with ${problems} problem(s). Fix those, then run again.` : `\nAll good. ${changedFiles} file(s) changed.`);
process.exit(problems ? 1 : 0);
