# Qelvaris Coach: setup (5 minutes)

Floating coach bubble on every page. Stockfish and your leak data do the chess; the AI only explains.

## 1. Files
Extract this zip into the project root (the folder that has `src/` and `api/`). New files only, nothing is overwritten:

- `api/coach.js`, `api/_lib/coachCore.js` (server, key stays here)
- `src/features/coach/` (Coach.jsx, coach.css, coachApi.js, coachContext.js, coachFacts.js, coachLogic.js, strings.js)
- `tests/coach.test.mjs`
- `apply-coach.mjs`

## 2. Four small edits (automatic)
```
node apply-coach.mjs
```
It edits `src/App.jsx` (mounts the bubble), `src/Review.jsx` (tells the coach which position you are on),
`src/features/blindspot/blindspot.js` and `src/features/onboarding/Onboarding.jsx` (the "Train this" buttons used to
open the deleted Coach page, so they did nothing; now they open the bubble).
Keeps CRLF, saves `*.bak-coach` copies, safe to run twice. If it says "could not find the exact place", paste that file to Claude.

## 3. Vercel environment variables
| Name | Needed | Meaning |
|---|---|---|
| `ANTHROPIC_API_KEY` | yes | Your Anthropic API key (server only, never `VITE_`) |
| `COACH_MODEL` | no | default `claude-haiku-5-5` (cheap). `claude-sonnet-5-5` = better explanations, higher cost |
| `COACH_DAILY_FREE` | no | messages per user per day, default 25 |
| `COACH_DAILY_PRO` | no | same for Pro subscribers, default 150 |
| `COACH_PER_MINUTE` | no | default 8 |

Redeploy after adding them. Without the key the bubble shows "The coach is not switched on yet" and nothing breaks.
If you have a `vercel.json`, add: `"functions": { "api/coach.js": { "maxDuration": 30 } }`.

## 4. Test
- `node --test "tests/*.test.mjs"`
- `vite` alone does not serve `/api`. Use `vercel dev`, or test on a Vercel preview deploy.

## How it behaves
- **Review**: knows your position and the move you are looking at. While you are still guessing, the best move and engine lines are NOT sent (server enforces it).
- **Play**: live games get no position data at all; the coach only talks about general ideas.
- **Train this** (DNA, Review, Leak Lab, Focus card, Blind-spot map) opens the bubble and asks about that leak with your real examples.
- One free (no AI call) nudge per day about your biggest leak. Never during a game.
- Chat is saved per account on the device; New chat button clears it.
- Limits and cost: per-minute and per-day limits per user via your existing `rate_limit_hit`. Token usage is logged per reply (no message text).
- Events: `coach_open`, `coach_msg`, `coach_error`, `coach_nudge` go to your `events` table.

## Not verified in my sandbox
No React/`node_modules` there, so the bubble was not run in a real browser, and real Stockfish, Supabase and Anthropic were not called.
Checked: all 22 unit tests, the server endpoint end to end with stubs, the whole project bundles with esbuild after the edits, layout screenshots.
First things to try after deploy: open Review on a turning point, ask "why was my move a mistake?", then click "Train this" on DNA.
