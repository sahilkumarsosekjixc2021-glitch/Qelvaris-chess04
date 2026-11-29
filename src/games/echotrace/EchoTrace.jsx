import { useEffect, useRef, useState } from "react";
import "./EchoTrace.css";
import EchoBoard from "./EchoBoard";
import EchoIcon from "./EchoIcons";
import EchoPiece from "./EchoPieces";
import { CapturedTray, DuelSide, EchoHistory, FootprintLegend, SoundIndicator, formatTime } from "./EchoPanels";
import { ECHO_CONFIG, PIECE_NAMES } from "./echoConfig";
import useEchoTrace from "./useEchoTrace";
import ModeSetup from "../shared/ModeSetup";
import ModeResult, { usePositionLog } from "../shared/ModeResult";
import background from "./assets/echo-bg.webp";

const TIME_OPTIONS = [
  { id: "1+0", label: "1 min", base: 60, inc: 0 },
  { id: "3+2", label: "3+2", base: 180, inc: 2 },
  { id: "5+0", label: "5 min", base: 300, inc: 0 },
  { id: "10+0", label: "10 min", base: 600, inc: 0 },
  { id: "15+10", label: "15+10", base: 900, inc: 10 },
  { id: "none", label: "No limit", base: null, inc: 0 },
];

const AI_LEVELS = ["Beginner", "Easy", "Medium", "Hard", "Master"];

const AI_HINTS = [
  "Level 1 plays random moves. Good for learning to read echoes.",
  "Level 2 grabs pieces but makes plenty of mistakes.",
  "Level 3 takes pieces and often protects its own.",
  "Level 4 rarely leaves a piece to be captured.",
  "Level 5 plays its sharpest. It can see the whole board.",
];

const BOARD_THEMES = [
  { id: "emerald", name: "Emerald", light: "#1d6450", dark: "#0b1d17" },
  { id: "ocean", name: "Ocean", light: "#2a5878", dark: "#0c1a28" },
  { id: "violet", name: "Violet", light: "#4b407a", dark: "#171229" },
  { id: "slate", name: "Slate", light: "#4d5866", dark: "#161a21" },
];

const opposite = (color) => (color === "w" ? "b" : "w");

const load = (key, fallback) => {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
};

const save = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // storage blocked: the choice lasts for this visit only
  }
};

function usePreference(key, fallback) {
  const [value, setValue] = useState(() => load(key, fallback));
  return [value, (next) => { setValue(next); save(key, next); }];
}

/*
 * <EchoTrace />  Hidden-information chess mode.
 * Props:
 *   onBack      : leave the mode
 *   config      : override parts of ECHO_CONFIG
 *   network     : object from createEchoNetwork(); with mode="online" the setup screen is skipped
 *   playerColor : "w" | "b" (online games)
 *   player / opponent : { name }
 */
export default function EchoTrace({
  onBack,
  config = ECHO_CONFIG,
  network = null,
  mode,
  playerColor = "w",
  player = { name: "You" },
  opponent,
}) {
  const online = mode === "online" && Boolean(network);

  const [gameMode, setGameMode] = useState("ai");
  const [side, setSide] = useState("w");
  const [timeId, setTimeId] = useState("5+0");
  const [level, setLevel] = useState(3);
  const [swapColors, setSwapColors] = useState(true);
  const [match, setMatch] = useState(() => (online ? { id: 1, color: playerColor } : null));
  const [themeId, setThemeId] = usePreference("echo-board-theme", "emerald");
  const [effects, setEffects] = usePreference("echo-effects", "on");
  const [sound, setSound] = usePreference("echo-sound", "on");

  const theme = BOARD_THEMES.find((t) => t.id === themeId) || BOARD_THEMES[0];
  const time = TIME_OPTIONS.find((t) => t.id === timeId) || TIME_OPTIONS[2];
  const effectsOn = effects !== "off";
  const soundOn = sound !== "off";
  const toggleEffects = () => setEffects(effectsOn ? "off" : "on");
  const toggleSound = () => setSound(soundOn ? "off" : "on");

  const start = (color) =>
    setMatch((old) => ({ id: (old?.id || 0) + 1, color }));

  const startFromSetup = () => {
    if (gameMode === "friend") start("w");
    else start(side === "random" ? (Math.random() < 0.5 ? "w" : "b") : side);
  };

  const leave = () => {
    setMatch(null);
    onBack?.();
  };

  if (!match) {
    return (
      <ModeSetup
        title="Echo-Trace"
        icon={<EchoIcon name="echo" />}
        background={background}
        accent="#5fdcb0"
        base="#07150f"
        calm={!effectsOn}
        objective="Hunt the hidden army by sound and footprints."
        rules={[
          "You only see your own pieces.",
          "Opponent moves leave fading footprints.",
          "Each piece type has its own sound.",
          "A move the real board rejects can be retried.",
          "Checkmate wins the game.",
        ]}
        modes={[
          { id: "ai", label: "vs AI" },
          { id: "friend", label: "Friend" },
        ]}
        mode={gameMode}
        onModeChange={setGameMode}
        aiName="Echo Bot"
        side={side}
        onSideChange={setSide}
        sideInLocal={false}
        localNote="Pass and play on one screen. A cover appears between turns so nobody sees the other army."
        times={TIME_OPTIONS}
        timeId={timeId}
        onTimeChange={setTimeId}
        level={level}
        levelNames={AI_LEVELS}
        levelHint={AI_HINTS[level - 1]}
        onLevelChange={setLevel}
        themes={BOARD_THEMES}
        themeId={theme.id}
        onThemeChange={setThemeId}
        menu={
          <>
            <button type="button" onClick={toggleSound}>Sound: {soundOn ? "On" : "Off"}</button>
            <button type="button" onClick={toggleEffects}>Animations: {effectsOn ? "On" : "Off"}</button>
          </>
        }
        onStart={startFromSetup}
        onBack={onBack}
      />
    );
  }

  return (
    <EchoMatch
      key={match.id}
      mode={online ? "online" : gameMode === "friend" ? "local" : "bot"}
      playerColor={match.color}
      config={config}
      network={network}
      level={level}
      time={time}
      theme={theme}
      playerName={player.name}
      opponentName={opponent?.name || (online ? "Opponent" : "Echo Bot")}
      effectsOn={effectsOn}
      soundOn={soundOn}
      toggleEffects={toggleEffects}
      toggleSound={toggleSound}
      swapColors={swapColors}
      onSwapColorsChange={setSwapColors}
      onRematch={() => start(gameMode === "ai" && swapColors ? opposite(match.color) : match.color)}
      onNewGame={() => (online ? leave() : setMatch(null))}
      onExit={leave}
    />
  );
}

function EchoMatch({
  mode, playerColor, config, network, level, time, theme, playerName, opponentName,
  effectsOn, soundOn, toggleEffects, toggleSound, swapColors, onSwapColorsChange,
  onRematch, onNewGame, onExit,
}) {
  const [dialog, setDialog] = useState(null); // "leave" | "resign" | "draw" | "restart"
  const [menuOpen, setMenuOpen] = useState(false);
  const [showResult, setShowResult] = useState(true);
  const [flip, setFlip] = useState(false);
  const [copyNote, setCopyNote] = useState("");

  const g = useEchoTrace({
    playerColor, mode, config, network, level,
    seconds: time.base, increment: time.inc,
    soundOn, paused: Boolean(dialog) && mode !== "online",
  });
  const positions = usePositionLog(g.fen, g.currentPly);
  const local = mode === "local";

  const names = local
    ? { w: "Player 1", b: "Player 2" }
    : { [playerColor]: playerName, [opposite(playerColor)]: opponentName };
  const colorName = (color) => (color === "w" ? "White" : "Black");

  const rootRef = useRef(null);

  // Fit the match screen into the space left under the app's top bar.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const fit = () => {
      if (!root.clientWidth) return; // page is hidden
      const top = root.getBoundingClientRect().top + window.scrollY;
      root.style.setProperty("--ec-h", `${Math.max(420, window.innerHeight - top)}px`);
      root.style.setProperty("--ec-w", `${root.clientWidth}px`);
    };
    fit();
    window.addEventListener("resize", fit);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    observer?.observe(root);
    observer?.observe(document.body);
    return () => {
      window.removeEventListener("resize", fit);
      observer?.disconnect();
    };
  }, []);

  const leftColor = local ? "w" : playerColor;
  const baseFlipped = g.viewer === "b";
  const flipped = baseFlipped !== flip;

  const duel = (color, side) => {
    const taken = g.captured[opposite(color)].length;
    const hiddenCount = 16 - taken;
    return (
      <DuelSide
        side={side}
        color={color}
        name={names[color]}
        note={
          color === g.viewer || g.over
            ? `${colorName(color)} · ${hiddenCount} pieces`
            : `${colorName(color)} · ${hiddenCount} hidden`
        }
        time={g.clock[color]}
        active={g.turn === color && !g.over}
      />
    );
  };

  const turnText = g.over
    ? g.result.winner === "draw" ? "Game drawn" : `${names[g.result.winner]} won`
    : g.curtain
      ? "Pass the device"
      : g.thinking
        ? `${opponentName} is moving...`
        : local ? `${names[g.turn]}'s turn: ${colorName(g.turn)}` : `Your turn: ${colorName(g.turn)}`;

  const copyLog = async () => {
    const result = g.result.winner === "draw" ? "1/2-1/2" : g.result.winner === "w" ? "1-0" : "0-1";
    const moves = g.log
      .map((e, i) => (i % 2 ? e.san : `${i / 2 + 1}. ${e.san}`))
      .join(" ");
    const text = `[Event "Qelvaris Echo-Trace"]\n[White "${names.w}"]\n[Black "${names.b}"]\n[Result "${result}"]\n\n${moves} ${result}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopyNote("PGN copied");
    } catch {
      setCopyNote("Could not copy");
    }
  };

  const ask = (name) => {
    setMenuOpen(false);
    setDialog(name);
  };

  const DIALOGS = {
    leave: ["Leave match?", "This match will be lost.", "Leave", onExit],
    restart: ["Restart match?", "The current game will be cleared.", "Restart", onRematch],
    resign: ["Resign?", `${names[g.viewer]} will lose this match.`, "Resign", g.resign],
    draw: ["Draw offer", `${names[g.viewer]} offers a draw. Hand the screen to ${names[opposite(g.viewer)]}.`, "Accept draw", g.agreeDraw],
  };

  const moves = Math.ceil(g.log.length / 2);

  return (
    <div
      ref={rootRef}
      className={`ec-root${effectsOn ? "" : " ec-calm"}`}
      style={{ "--sq-light": theme.light, "--sq-dark": theme.dark }}
    >
      <div className="ec-game">
        <header className="ec-head">
          <div className="ec-crumbs">
            <EchoIcon name="gamepad" />
            <span>PLAY</span>
            <span>/</span>
            <strong>ECHO-TRACE</strong>
          </div>

          <span className="ec-pill">
            <EchoIcon name="echo" />
            {mode === "bot" ? `Practice · Lv ${level}` : local ? "Pass & play" : "Online"}
          </span>

          <div className="ec-menu-wrap">
            <button type="button" className="ec-gear" onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen} aria-label="Match settings">
              <EchoIcon name="gear" />
            </button>
            {menuOpen && (
              <div className="ec-menu">
                {mode !== "online" && <button type="button" onClick={() => ask("restart")}>Restart match</button>}
                <button type="button" onClick={toggleSound}>Sound: {soundOn ? "On" : "Off"}</button>
                <button type="button" onClick={toggleEffects}>Animations: {effectsOn ? "On" : "Off"}</button>
              </div>
            )}
          </div>

          <button type="button" className="ec-exit" onClick={() => (g.over ? onExit() : ask("leave"))}>
            <EchoIcon name="exit" />
            Exit
          </button>
        </header>

        <div className="ec-duel">
          {duel(leftColor, "left")}
          <span className="ec-emblem" aria-hidden="true"><EchoIcon name="echo" /></span>
          {duel(opposite(leftColor), "right")}
        </div>

        <aside className="ec-side ec-left">
          <SoundIndicator event={g.echo} on={soundOn} onToggle={toggleSound} reveal={config.soundReveal} />

          <div className="ec-actions">
            <button type="button" onClick={() => setFlip((v) => !v)}>
              <EchoIcon name="flip" />
              Flip board
            </button>
            {mode !== "online" && (
              <button type="button" onClick={local ? () => ask("draw") : g.offerDrawToBot} disabled={g.over}>
                <EchoIcon name="draw" />
                Offer draw
              </button>
            )}
            <button type="button" onClick={() => ask("resign")} disabled={g.over}>
              <EchoIcon name="flag" />
              Resign
            </button>
          </div>
        </aside>

        <main className="ec-center">
          <EchoBoard
            pieces={g.pieces}
            footprints={g.footprints}
            currentPly={g.currentPly}
            config={config}
            flipped={flipped}
            selected={g.selected}
            hints={g.hints}
            lastOwn={g.lastOwn}
            onSquareClick={g.onSquareClick}
          />

          {g.promotion && (
            <div className="ec-promo" role="dialog" aria-label="Choose promotion">
              <strong>Promote to</strong>
              <div>
                {["q", "r", "b", "n"].map((piece) => (
                  <button type="button" key={piece} onClick={() => g.choosePromotion(piece)} aria-label={PIECE_NAMES[piece]}>
                    <EchoPiece type={piece} color={g.viewer} />
                  </button>
                ))}
              </div>
              <button type="button" className="ec-promo-cancel" onClick={g.cancelPromotion}>Cancel</button>
            </div>
          )}
        </main>

        <aside className="ec-side ec-right">
          <FootprintLegend config={config} />
          <EchoHistory log={g.log} viewer={g.viewer} reveal={config.soundReveal} over={g.over} />
          <CapturedTray captured={g.captured} viewer={g.viewer} />
        </aside>

        <footer className="ec-foot">
          <span className="ec-turn" role="status">
            <i className={g.thinking ? "thinking" : ""} />
            {turnText}
          </span>
          <span className={`ec-msg${g.message ? " is-alert" : ""}`} role="status">
            {g.over ? g.result.reason : g.message || "Watch the footprints. Listen for the echo."}
          </span>
          {g.over && !showResult && (
            <span className="ec-foot-actions">
              <button type="button" onClick={() => setShowResult(true)}>Result</button>
              <button type="button" onClick={mode === "online" ? onNewGame : onRematch}>
                {mode === "online" ? "Leave" : "Rematch"}
              </button>
            </span>
          )}
        </footer>
      </div>

      {g.curtain && !dialog && (
        <div className="ec-overlay ec-overlay--solid">
          <div className="ec-dialog" role="dialog" aria-label="Pass the device">
            <span className="ec-dialog-icon"><EchoIcon name="echo" /></span>
            <h2>{names[g.turn]}</h2>
            <p>{colorName(g.turn)} to move. Make sure only you can see the screen.</p>
            <div>
              <button type="button" className="ec-primary" onClick={g.ready} autoFocus>I am ready</button>
              <button type="button" onClick={() => ask("leave")}>Leave match</button>
            </div>
          </div>
        </div>
      )}

      {dialog && (
        <div className={`ec-overlay${local ? " ec-overlay--solid" : ""}`}>
          <div className="ec-dialog" role="dialog" aria-label={DIALOGS[dialog][0]}>
            <h2>{DIALOGS[dialog][0]}</h2>
            <p>{DIALOGS[dialog][1]}</p>
            <div>
              <button type="button" className="ec-primary" onClick={() => { setDialog(null); DIALOGS[dialog][3](); }}>
                {DIALOGS[dialog][2]}
              </button>
              <button type="button" onClick={() => setDialog(null)} autoFocus>
                {dialog === "draw" ? "Decline" : "Keep playing"}
              </button>
            </div>
          </div>
        </div>
      )}

      {g.over && showResult && !dialog && (
        <ModeResult
          title="Echo-Trace"
          accent="#5fdcb0"
          base="#07150f"
          background={background}
          effect="echo"
          boardColors={theme}
          calm={!effectsOn}
          winner={g.result.winner}
          you={local ? null : playerColor}
          reason={g.result.reason}
          tagline="Every echo revealed"
          players={names}
          playerNotes={mode === "bot" ? { [opposite(playerColor)]: `Level ${level}` } : undefined}
          details={`${mode === "bot" ? `vs Echo Bot · Lv ${level}` : local ? "Local match" : "Online match"} · ${time.base ? time.label : "No limit"}`}
          stats={[
            ["Moves", moves],
            ["Time", formatTime(g.elapsed)],
            ["Captures", g.captured.w.length + g.captured.b.length],
            ["Rejected", g.tries],
          ]}
          positions={positions}
          moves={g.log.map((e) => e.san)}
          flipped={flipped}
          onRematch={mode === "online" ? undefined : onRematch}
          onNewGame={onNewGame}
          onClose={() => setShowResult(false)}
          onExit={onExit}
          onCopy={copyLog}
          copyNote={copyNote}
          swapColors={swapColors}
          onSwapColorsChange={mode === "bot" ? onSwapColorsChange : undefined}
        />
      )}
    </div>
  );
}
