# Qelvaris Pro: paywall plan (built on your latest src.zip, Nov 22 2026)

Status: BUILT. Nothing is locked until you set `VITE_PAYPAL_CLIENT_ID` and `VITE_PAYPAL_PLAN_ID` in Vercel (same switch your Billing card already uses). Before that, the whole site behaves exactly as today.

Marks: (you) = you decided, (me) = I decided, change freely.

## 1. Free vs Pro, page by page

| Page | Free | Pro | Gate name |
|---|---|---|---|
| Today, streak, QC, Store, Weekly report | everything | n/a | none |
| Play (all modes, bots) | everything | n/a | none |
| Games, Profile | everything. Rolling window is already there: newest 30 imported + 50 bot games stay active, Pro 70 + 100 | Pro window | (QV-ROLLING, already in `LIMITS.games`) |
| Connect | import from Lichess / Chess.com / PGN. Analysis depth Quick (8) | deeper analysis depth if set in Settings | `analysis` |
| Review | 2 different games per day (reopening the same game is free) (you) | unlimited | `reviews` |
| Review > Explore tab | Pro tag, tap shows the upgrade card (you) | open | `explore` |
| Review > Save rule | Ready but NOT ACTIVE: the Review Loop (Rule card, Why picker) is missing from your src.zip, see section 5. A saved rule and its check stay free; only the Save button is Pro (you) | open | `rule` |
| Leak Lab > Train, Progress | top 3 leaks (by rating points lost); the rest show Pro tag (you) | all leaks | `leaks` |
| Leak Lab > Blind spots | "All leaks" map + filter chips of the top 3 leaks only (you) | all chips | `leaks` |
| Leak Lab > Puzzles | 5 per day across For You / Themes / My Games (me) | unlimited | `puzzles` |
| Leak Lab > Puzzles: Weak themes, Review queue, Rush | Pro tag (me) | open | `puzzlesExtra` |
| Leak Lab > Analysis, Review Explore, puzzle Explore | Quick (8) only; 10 and 14 have Pro tag (you: "less depth for free") | all depths | `analysis` |
| DNA | last 30 days; 90 days and All time have Pro tag (me) | all windows | `dna` |
| Openings: tree, Explore, Study, Progress | everything | n/a | none |
| Openings > Repertoire | max 3 saved openings; removing is always free (me) | unlimited | `repertoire` |
| Openings > Middlegame Lab | first 5 lessons (list order); lesson 6 onwards has Pro tag (you: "partial", number is mine) | all 33 | `middlegame` |
| Openings > Practice (arena) | 5 new games per day; resuming a game does not count (me) | unlimited | `practice` |
| Openings > Practice AI strength | Casual and Club; Strong and Maximum have Pro tag (you: "less depth for free") | all 4 | `aiStrength` |
| Openings engine depth (Study, lesson compare) | Quick (8) (you) | full depth | `analysis` |
| Settings > Analysis depth | 8 only; 10, 14, 18 have Pro tag (me) | all | `analysis` |
| Settings > Backup | export, import, manual cloud backup and restore always free (me: never lock a user's own data) | automatic daily cloud backup | `autobackup` |

Never locked: anything of the user's own data, reading their games, streak, QC.

## 2. How to change things yourself (2 files only)

Almost every change is in `src/features/billing/paywallCore.js`.

### A. Change a number
Edit `LIMITS`:
```js
reviewsPerDay: 2,   // Review games per day
puzzlesPerDay: 5,
practicePerDay: 5,
repertoireMax: 3,
middlegameFree: 5,  // first N lessons free
topLeaks: 3,
freeDepth: 8,       // free engine depth
freeAiProfiles: ["ai_easy", "ai_medium"],  // add "ai_hard" to give Strong for free
```
The upgrade card text also contains numbers ("2 free reviews", "first 5 lessons", "all 33"). Update them in `paywall.dict.js` (search the number) in en, es, hi.

### B. Make a feature free for everyone (or Pro again)
Edit `GATES` in the same file. `true` = Pro-only, `false` = free for all:
```js
export const GATES = {
  reviews: true,
  explore: false,   // <- Explore is now free
  ...
};
```
Save, run `npm run dev`, done. The Pro tag and the lock disappear by themselves.

### C. Change wording
`src/features/billing/paywall.dict.js`:
- `why.<name>` = the sentence in the upgrade card
- `ui.*` = the "today's free ones are used" cards
- `perks` = the 4 bullet points
Always edit en, es and hi together (the test checks this).

### D. Change price
Only text: Vercel env `VITE_PRO_PRICE_LABEL` (for example `$4.99 / month`). The real price is the PayPal plan you made. Changing one does not change the other.

### E. Add a lock somewhere new (3 lines)
1. In `GATES` add `myThing: true,` and in `PRO_REASONS` add `"myThing"`, then add a `why.myThing` sentence in en, es, hi.
2. In the page:
```jsx
import { useLocked, showUpgrade } from "./features/billing/paywall";
import ProTag from "./components/ProTag";
const locked = useLocked("myThing");
<button onClick={() => (locked ? showUpgrade("myThing", true) : doIt())}>Do it {locked && <ProTag />}</button>
```
3. Run `node --test "tests/*.test.mjs"`. `paywall-wiring.test.mjs` fails loudly if a gate or reason name is mistyped.

Daily limits: use `await tryCountDaily("gateName", "paywall-myKey", 5)` (counts) or `tryOpenDaily` (counts different ids). Both return true/false.

## 3. What was added or changed (28 files inside `src`)

New: `components/LockCard.jsx`, `components/ProTag.jsx`, `components/UpgradeHost.jsx`, `features/billing/paywall.js`, `study/depthCap.js`.
Changed: `App.jsx` (mounts UpgradeHost, refreshes Pro on login), `features/billing/{Billing.jsx, paywall.dict.js, paywallCore.js}`, `Review.jsx`, `useExplore.js`, `ExplorePanel.jsx`, `AnalysisPage.jsx`, `LeakLab.jsx`, `PracticePuzzles.jsx`, `features/blindspot/BlindSpotMap.jsx`, `DNA.jsx`, `Openings.jsx`, `middlegames/{LabHome,LabDashboard,MiddlegameList}.jsx`, `practice/PracticeArena.jsx`, `study/studyEngine.js`, `Settings.jsx`, `Connect.jsx`, `Play.jsx`, `features/cloud/{cloud.js, CloudBackup.jsx}`.
Every edit is marked `QV-PAYWALL` in a comment, so you can search for it to see every lock.
Test added: `tests/paywall-wiring.test.mjs`.

How it decides "Pro": it reuses `isProNow()` and the same `plan.pro.cache` your rolling-games code uses, so the two never disagree. If the server cannot be reached it keeps the last known plan. While the plan is unknown it treats the user as Pro (a paying user never sees a lock flash).

## 3b. See the locks WITHOUT PayPal (preview)
Pro tags and locks stay hidden until `VITE_PAYPAL_CLIENT_ID` and `VITE_PAYPAL_PLAN_ID` exist (nobody can buy yet, so nothing is locked). To look at them anyway, open your site once with `?paywall=preview` at the end of the address, for example `https://your-site.vercel.app/?paywall=preview`. This browser now treats you as a free user (no network, no money). A small pill at the bottom left says "Paywall preview ON". "Reset today's limits" lets you test the daily limits again, "turn off" ends the preview (or open `?paywall=off`). It only changes what THIS browser shows, it can never give anyone Pro, and other visitors never see it.

## 4. Test before going live (full steps: docs/runbooks/paywall-test.md)

Do all of this with `VITE_PAYPAL_*` set and PayPal SANDBOX keys.
1. Free account: do each row of section 1 once. Expect a Pro tag, and one calm upgrade card per feature per visit (tapping a locked thing always opens it).
2. Review: open 3 different games. The 3rd shows "Today's free reviews are used"; the game picker still reopens the first two. Next day it resets.
3. Buy Pro in sandbox. Within seconds: tags gone, Explore opens, all leaks open. If not, reload once. If still locked, check the `subscriptions` row (`status`, `current_period_end`).
4. Cancel. Locks come back only after the paid period ends.
5. Offline: pages must still open (the last known plan is used).
6. Two browsers: log in on both, buy on one, reload the other. Both unlock.
7. Remove the two env vars: site is fully open again.
8. Language switch en/es/hi: lock cards and upgrade card change language.
9. Pro user who had automatic backup ON: still backs up. Free user who had it ON: it stops silently, manual backup still works.

## 5. Known gaps (honest list)

- **Save rule (Review)**: the Review Loop is NOT in your current src.zip. `Review.jsx` there does not import `ReviewLoop`, and the files `ReviewLoop.jsx`, `ReviewLoop.css`, `loopStore.js`, `loopStrings.js` are not in the zip (they were in your Nov 18 version, so probably lost in the folder accident). I only ever received `ReviewLoop.jsx`, not the other three. A ready lock is in `extras/ReviewLoop.jsx` (your Nov 18 file + 8 marked lines). Two ways forward: (a) your running site still shows the Moment / Why / Rule steps: then your real files differ from the zip, copy `extras/ReviewLoop.jsx` over your `src/ReviewLoop.jsx` and you are done; (b) the site no longer shows them: the feature is gone, nothing to lock, and I need `loopStore.js`, `loopStrings.js`, `ReviewLoop.css` and your Review.jsx if you want it back.
- **Several accounts per site (Connect)**: Connect keeps one username, so there is nothing to lock. The `accounts` text is unused.
- **Limits live in the browser**: a technical user can clear site data to reset daily counters. Accepted for launch. Pro status itself comes from the server table.
- **Rush** being Pro and **Strong/Maximum AI** being Pro are my choices (me).
- 7 older tests (onboarding, DNA/Auth tx keys, QC shop, security) already fail on your latest zip, with or without the paywall. Not caused by this work.
- Native review of es and hi lock texts is still pending.
- Support/legal placeholders (`CONTACT_EMAIL`, `FEEDBACK_URL`) still need real values before deploy.
