# ModeSetup: ek setup screen, har game mode ke liye

(After-game screen `ModeResult` ka guide neeche hai.)

`shared` folder `games` ke andar, mode folders ke saath rakho:

    games/shared/
    games/fog-of-war/
    games/<naya-mode>/

## Naye mode mein lagana

Component ke "setup" wale return ko isse badlo. State names apne mode ke hisaab se do.

```jsx
import ModeSetup from "../shared/ModeSetup";
import background from "./assets/my-bg.webp"; // optional

return (
  <ModeSetup
    title="My Mode"
    icon={<MyIcon />}              // koi bhi <svg>
    background={background}
    accent="#6fe3d8"               // headings, borders
    base="#0b1726"                 // panel ka dark color
    objective="Ek line ka goal."
    rules={["Rule 1", "Rule 2"]}
    modes={[{ id: "ai", label: "vs AI" }, { id: "friend", label: "Friend" }]}
    mode={gameMode}                // "ai" matlab AI game
    onModeChange={setGameMode}
    aiName="My AI"
    side={selectedSide}            // "w" | "random" | "b"
    onSideChange={setSelectedSide}
    times={TIME_OPTIONS}           // [{ id, label }]
    timeId={timeId}
    onTimeChange={setTimeId}
    level={aiLevel}                // 1, 2, 3...
    levelNames={["Beginner", "Easy", "Medium", "Hard", "Master"]}
    levelHint="Is level ke baare mein ek line."
    onLevelChange={setAiLevel}
    onStart={() => startGame()}
    onBack={onBack}
  />
);
```

Optional props: `startLabel`, `sideInLocal={false}`, `localNote`, `calm` (animations off),
`menu` (gear menu ke buttons), `themes` + `themeId` + `onThemeChange` (board theme picker;
sirf tab do jab board CSS colors se theme leta ho).

---

# ModeResult: after-game screen + celebration

Kisi bhi mode mein sirf 3 jagah code chipkana hai. Teeno bane hue modes mein ye pehle se laga hai.

## 1. Import

```jsx
import ModeResult, { usePositionLog } from "../shared/ModeResult";
```

## 2. Board yaad rakhne wali line

`board`, `history`, `winner` wale states ke neeche, kisi bhi `return` (jaise setup screen) se **upar**:

```jsx
const positions = usePositionLog(myFen, history.length);
const [showResult, setShowResult] = useState(true);
```

`myFen` = abhi ka board FEN string mein. `history` = tumhari moves ki list.
Naya game shuru karte waqt `history` khaali karo aur `setShowResult(true)` karo.

## 3. JSX (main return ke andar, sabse neeche)

```jsx
{winner && showResult && (
  <ModeResult
    title="My Mode"
    effect="confetti"                 // "confetti" | "bubbles" | "pixels" | "echo" | "none"
    winner={winner}                   // "w" | "b" | "draw"
    you={gameMode === "ai" ? playerColor : null}
    reason={winReason}                // "Checkmate"
    players={{ w: "You", b: "My AI" }}
    positions={positions}
    moves={history}                   // ["e4", "e5", ...]
    onRematch={rematch}
    onNewGame={newGame}
    onClose={() => setShowResult(false)}
    onExit={onBack}
  />
)}
```

Bas itna kaafi hai. Result band karne ke baad dobara kholne ke liye ek button:

```jsx
{winner && !showResult && <button onClick={() => setShowResult(true)}>Result</button>}
```

## Optional props

| Prop | Kaam |
| --- | --- |
| `accent`, `base`, `background` | mode ke colors aur background (setup screen wale hi do) |
| `boardColors={{ light, dark }}` | result board ke colors |
| `flipped` | black neeche dikhana ho to `true` |
| `tagline` | jeetne par extra line, jaise "Fog lifted" |
| `stats={[["Moves", 41], ["Time", "4:12"]]}` | stats panel |
| `playerNotes={{ b: "Level 3" }}` | naam ke neeche chhoti line |
| `details` | upar chhoti line, jaise "vs AI · Lv 3 · 5 min" |
| `marked={["a8"]}`, `markedNote` | final board par gold ghere |
| `onCopy`, `copyLabel`, `copyNote` | copy button |
| `swapColors`, `onSwapColorsChange` | swap colors checkbox |
| `calm` | `true` to animations band |

`moves` mein koi special event (glitch jaisa) ho to string ki jagah `{ text: "Grid shift", event: true }` do.

## Celebration kab dikhta hai

- Jeet: poora animation. Local 2 player game mein jeetne wale ke naam ke saath.
- Draw: halke, dheere pieces.
- AI se haar: shaant "Defeat" screen, koi confetti nahi.
- `calm` ya phone mein "reduce motion" on ho to animation band.
