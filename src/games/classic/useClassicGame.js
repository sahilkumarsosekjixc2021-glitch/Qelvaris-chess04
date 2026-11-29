import { useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import { go } from "../../lib/navigate";
import { playSound } from "../../sound";
import { computeLeaks, inWindow, loadReviewedGames } from "../../leaks";
import { getSetting, setSetting } from "../../storage";
import { setStepDone } from "../../todayData";
import { tx } from "../../i18n/pages/play"; // QV-I18N
import { lit } from "../../i18n/pages/today"; // QV-I18N
import { PERSONALITIES, createBot } from "./bot";
import { FRESH } from "./constants";
import { hangingPieces, pickEndgame, pieceName, wasFreeCapture } from "./chessHelpers";
import { MIN_MOVES, MISSIONS, TIME_CHOICES, cleanOutcome, missionFor, missionOutcome } from "./missions";
import { reviewGame } from "./reviewGame";
import { gameEnd, playCheckSound } from "./rules";
import { clearSession, readSavedGame, writeSession } from "./session";
import { hms } from "./timeFormat";

/* Classic Missions ka poora dimaag (state + game ka flow).
   Yahan sirf logic hai, koi JSX nahi. Screen ka kaam components/ me hai, wo isi se mila hua "g" object padhte hain.
   Khud ke kaam alag files me:
     missions.js     mission list + natija        session.js   adhoora game save / restore
     chessHelpers.js hanging piece, endgame       reviewGame.js game ke baad engine review
     rules.js        game over / check sound       bot.js       bot ka chaal chunna */
export default function useClassicGame() {
  /* ---------- Choices ---------- */
  const [missionId, setMissionId] = useState("safe-hands");
  const [personality, setPersonality] = useState("solid");
  const [level, setLevel] = useState(4);
  const [minutes, setMinutes] = useState(10);
  const [recommended, setRecommended] = useState(null);

  /* ---------- Game ---------- */
  const [phase, setPhase] = useState("setup");
  const [fen, setFen] = useState(() => new Chess().fen());
  const [lastMove, setLastMove] = useState(null);
  const [turn, setTurn] = useState("w");
  const [userColor, setUserColor] = useState("w");
  const [clocks, setClocks] = useState({ w: 600, b: 600 });
  const [stats, setStats] = useState(FRESH);
  const [selected, setSelected] = useState(null);
  const [pauseView, setPauseView] = useState(null);
  const [thinking, setThinking] = useState(false);
  const [startNote, setStartNote] = useState("");
  const [botError, setBotError] = useState("");
  const [outcome, setOutcome] = useState(null);
  const [review, setReview] = useState({ state: "idle" });
  const [starting, setStarting] = useState(false);

  const chessRef = useRef(null);
  const botRef = useRef(null);
  const engineRef = useRef(null);
  const timerRef = useRef(null);
  const lastTickRef = useRef(0);
  const clocksRef = useRef({ w: 600, b: 600 });
  const statsRef = useRef(FRESH);
  const endedRef = useRef(true);
  const cfgRef = useRef(null);
  const lowTimeWarnedRef = useRef({ w: false, b: false });
  const saveSessionRef = useRef(null); // QV-RESUME

  const mission =
    missionId === "open"
      ? null
      : MISSIONS.find((m) => m.id === missionId);

  const personalityInfo = PERSONALITIES.find(
    (p) => p.id === personality
  );

  /* ---------- Setup ---------- */
  useEffect(() => {
    let alive = true;

    (async () => {
      try {
        const prefs = await getSetting("playPrefs", null);
        const records = await loadReviewedGames();

        if (!alive) return;

        if (prefs) {
          if (PERSONALITIES.some((p) => p.id === prefs.personality)) {
            setPersonality(prefs.personality);
          }

          if (prefs.level >= 1 && prefs.level <= 8) {
            setLevel(prefs.level);
          }

          if (TIME_CHOICES.includes(prefs.minutes)) {
            setMinutes(prefs.minutes);
          }

          if (prefs.mission) {
            setMissionId(prefs.mission);
          }
        }

        if (records.length) {
          const report = computeLeaks(inWindow(records, 30), records);
          const top = report.leaks[0];
          const rec = missionFor(top ? top.id : null);

          setRecommended({
            id: rec.id,
            leak: top ? top.title : null,
            points: top ? top.points : null,
          });

          setMissionId(rec.id);
        }

        restoreSession(); // QV-RESUME: adhoora game ho to wahin se shuru
      } catch (error) {
        console.error("Play setup failed:", error);
      }
    })();

    return () => {
      alive = false;
      clearInterval(timerRef.current);

      if (!endedRef.current) {
        try {
          if (saveSessionRef.current) saveSessionRef.current(); // QV-RESUME
        } catch {
          /* ignore */
        }
      }

      endedRef.current = true;

      if (botRef.current) botRef.current.stop();
      if (engineRef.current) engineRef.current.stop();
    };
  }, []);

  /* QV-RESUME: har chaal ke baad game save karo */
  useEffect(() => {
    if (phase === "playing") saveSession();
  }, [fen, phase, stats]);

  /* QV-RESUME: tab chhupte / band hote waqt bhi save (clock ka sahi time yahin se aata hai) */
  useEffect(() => {
    const flush = () => {
      if (saveSessionRef.current) saveSessionRef.current();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };

    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  /* ---------- Helpers ---------- */

  function syncBoard(move) {
    const chess = chessRef.current;

    setFen(chess.fen());
    setTurn(chess.turn());

    if (move) {
      setLastMove({ from: move.from, to: move.to });
    }
  }

  function patchStats(patch) {
    statsRef.current = {
      ...statsRef.current,
      ...patch,
    };

    setStats(statsRef.current);
  }

  function stampClock(color) {
    try {
      chessRef.current.setComment(
        `[%clk ${hms(clocksRef.current[color])}]`
      );
    } catch {
      // Clock comment is optional.
    }
  }


  /* ---------- QV-RESUME: game save / restore (storage ka kaam session.js me hai) ---------- */

  function saveSession() {
    const chess = chessRef.current;
    const cfg = cfgRef.current;

    if (!chess || !cfg || endedRef.current) return;

    writeSession({ chess, cfg, clocks: clocksRef.current, stats: statsRef.current });
  }
  saveSessionRef.current = saveSession;

  function restoreSession() {
    const saved = readSavedGame();

    if (!saved) return false;

    try {
      const { chess, mission, color, side, clocks, startFen } = saved;

      chessRef.current = chess;

      cfgRef.current = {
        mission,
        personality: saved.personality,
        level: saved.level,
        minutes: saved.minutes,
        userColor: color,
        startFen,
        note: saved.startNote,
      };

      botRef.current = createBot();
      statsRef.current = saved.stats;
      clocksRef.current = clocks;
      endedRef.current = false;
      lowTimeWarnedRef.current = { w: clocks.w <= 30, b: clocks.b <= 30 };

      setMissionId(mission ? mission.id : "open");
      setPersonality(saved.personality);
      setLevel(saved.level);
      setMinutes(saved.minutes);
      setStats(statsRef.current);
      setClocks(clocks);
      setUserColor(color);
      setSelected(null);
      setPauseView(null);
      setOutcome(null);
      setReview({ state: "idle" });
      setBotError("");
      setStartNote(saved.startNote);
      setLastMove(saved.lastMove);
      syncBoard(null);
      setPhase("playing");

      if (side === color && clocks[side] <= 0) {
        finish(color === "w" ? "0-1" : "1-0", "time");
        return true;
      }

      startClock();

      if (side !== color) {
        botTurn();
      }

      return true;
    } catch (error) {
      console.error("Could not restore the game:", error);
      clearSession();
      chessRef.current = null;
      endedRef.current = true;
      return false;
    }
  }

  /* ---------- Clock ---------- */

  function startClock() {
    clearInterval(timerRef.current);
    lastTickRef.current = performance.now();

    timerRef.current = setInterval(() => {
      if (endedRef.current) return;

      const now = performance.now();
      const dt = (now - lastTickRef.current) / 1000;
      lastTickRef.current = now;

      const side = chessRef.current.turn();

      clocksRef.current = {
        ...clocksRef.current,
        [side]: Math.max(0, clocksRef.current[side] - dt),
      };

      setClocks(clocksRef.current);

      if (
        clocksRef.current[side] <= 30 &&
        clocksRef.current[side] > 0 &&
        !lowTimeWarnedRef.current[side]
      ) {
        lowTimeWarnedRef.current[side] = true;
        playSound("lowTime");
      }

      if (clocksRef.current[side] <= 0) {
        clocksRef.current = {
          ...clocksRef.current,
          [side]: 0,
        };

        setClocks(clocksRef.current);

        const cfg = cfgRef.current;
        const userRanOut = side === cfg.userColor;

        finish(
          userRanOut === (cfg.userColor === "w") ? "0-1" : "1-0",
          "time"
        );
      }
    }, 250);
  }

  /* ---------- Start ---------- */

  async function start() {
    if (starting) return;

    setStarting(true);
    setBotError("");

    try {
      const chosen = mission;
      let startFen = null;
      let color = "w";
      let note = "";

      if (chosen && chosen.id === "convert-win") {
        const endgame = await pickEndgame();

        startFen = endgame.fen;
        color = endgame.userColor;

        note = endgame.own
          ? tx("A winning endgame from one of your own games.")
          : tx("A standard winning endgame.");
      }

      const chess = startFen ? new Chess(startFen) : new Chess();

      chessRef.current = chess;

      cfgRef.current = {
        mission: chosen,
        personality,
        level,
        minutes,
        userColor: color,
        startFen,
        note,
      };

      botRef.current = createBot();

      statsRef.current = FRESH;
      clocksRef.current = {
        w: minutes * 60,
        b: minutes * 60,
      };

      endedRef.current = false;
      lowTimeWarnedRef.current = { w: false, b: false };

      setStats(FRESH);
      setClocks(clocksRef.current);
      setUserColor(color);
      setSelected(null);
      setPauseView(null);
      setOutcome(null);
      setReview({ state: "idle" });
      setLastMove(null);
      setStartNote(note);
      syncBoard(null);
      setPhase("playing");

      playSound("gameStart");

      setSetting("playPrefs", {
        mission: missionId,
        personality,
        level,
        minutes,
      }).catch(() => {});

      startClock();

      if (chess.turn() !== color) {
        botTurn();
      }
    } catch (error) {
      console.error("Could not start:", error);
      setBotError(tx("Could not start the game. Please try again."));
    } finally {
      setStarting(false);
    }
  }

  /* ---------- Bot ---------- */

  async function botTurn() {
    const chess = chessRef.current;
    const cfg = cfgRef.current;

    if (!chess || endedRef.current) return;

    setThinking(true);

    let uci = "";

    try {
      uci = await botRef.current.pick(chess.fen(), {
        level: cfg.level,
        personality: cfg.personality,
      });
    } catch (error) {
      if (endedRef.current) return;

      console.error("Bot failed:", error);
    }

    if (endedRef.current) return;

    setThinking(false);

    const fenBefore = chess.fen();
    let move = null;

    if (uci) {
      try {
        move = chess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci[4],
        });
      } catch {
        move = null;
      }
    }

    if (!move) {
      const legal = chess.moves({ verbose: true });

      if (!legal.length) return;

      const pick = legal[Math.floor(Math.random() * legal.length)];

      move = chess.move({
        from: pick.from,
        to: pick.to,
        promotion: pick.promotion,
      });

      setBotError(
        tx("The bot engine could not start, so it is playing random moves.")
      );
    }

    const botColor = cfg.userColor === "w" ? "b" : "w";

    stampClock(botColor);

    if (
      move.captured &&
      wasFreeCapture(fenBefore, move.from, move.to, move.promotion)
    ) {
      patchStats({
        freeLost: statsRef.current.freeLost + 1,
      });
    }

    syncBoard(move);
    setPauseView(null);

    const end = gameEnd(chessRef.current);

    if (end) {
      finish(end.result, end.reason);
    } else {
      playCheckSound(chessRef.current);
    }
  }

  /* ---------- Your move ---------- */

  const targets = useMemo(() => {
    if (!selected || phase !== "playing") return [];

    try {
      return new Chess(fen)
        .moves({ square: selected, verbose: true })
        .map((m) => m.to);
    } catch {
      return [];
    }
  }, [selected, phase, fen]);

  function onSquare(square) {
    const chess = chessRef.current;

    if (
      !chess ||
      phase !== "playing" ||
      endedRef.current ||
      thinking ||
      chess.turn() !== userColor
    ) {
      return;
    }

    if (selected && targets.includes(square)) {
      const legal = chess
        .moves({ square: selected, verbose: true })
        .filter((m) => m.to === square);

      const pick =
        legal.find((m) => !m.promotion || m.promotion === "q") ||
        legal[0];

      if (!pick) return;

      const move = chess.move({
        from: pick.from,
        to: pick.to,
        promotion: pick.promotion,
      });

      stampClock(userColor);

      const count = statsRef.current.userMoves + 1;

      patchStats({
        userMoves: count,
        clockAt25:
          count === MIN_MOVES
            ? clocksRef.current[userColor]
            : statsRef.current.clockAt25,
      });

      setSelected(null);
      setPauseView(null);
      syncBoard(move);

      const end = gameEnd(chessRef.current);

      if (end) {
        finish(end.result, end.reason);
      } else {
        playCheckSound(chessRef.current);
        botTurn();
      }

      return;
    }

    const piece = chess.get(square);

    if (
      piece &&
      piece.color === chess.turn() &&
      chess.moves({ square, verbose: true }).length
    ) {
      setSelected(square);
      setPauseView(null);
    } else {
      setSelected(null);
    }
  }

  function safetyPause() {
    const chess = chessRef.current;
    const cfg = cfgRef.current;

    if (
      !chess ||
      !cfg ||
      !cfg.mission ||
      cfg.mission.pauses - statsRef.current.pausesUsed <= 0
    ) {
      return;
    }

    if (
      endedRef.current ||
      thinking ||
      chess.turn() !== userColor
    ) {
      return;
    }

    patchStats({
      pausesUsed: statsRef.current.pausesUsed + 1,
    });

    setSelected(null);

    const list = hangingPieces(chess.fen(), userColor);

    setPauseView({
      squares: list.map((item) => item.square),
      text: list.length
        ? tx("Can be taken for free: {list}.", {
            list: list
              .map((item) =>
                tx("{piece} on {sq}", { piece: lit(pieceName(item.piece)), sq: item.square })
              )
              .join(", "),
          })
        : tx("Nothing of yours can be taken for free right now."),
    });
  }

  function resign() {
    if (endedRef.current) return;

    finish(
      userColor === "w" ? "0-1" : "1-0",
      "resignation"
    );
  }

  /* ---------- End of game ---------- */

  async function finish(result, reason) {
    if (endedRef.current) return;

    endedRef.current = true;
    clearInterval(timerRef.current);
    clearSession(); // QV-RESUME

    if (botRef.current) {
      botRef.current.stop();
    }

    botRef.current = null;

    setThinking(false);
    setSelected(null);
    setPhase("over");

    const cfg = cfgRef.current;
    const s = statsRef.current;

    const done = missionOutcome(cfg.mission, {
      result,
      userColor: cfg.userColor,
      freeLost: s.freeLost,
      clockAt25: s.clockAt25,
      reason,
    });

    setOutcome({
      ...done,
      result,
      reason,
    });

    if (reason === "checkmate") {
      playSound("checkmate");
    } else if (result === "1/2-1/2") {
      playSound("draw");
    } else {
      const userWon =
        (result === "1-0") === (cfg.userColor === "w");

      playSound(userWon ? "win" : "loss");
    }

    if (done.done && cfg.mission) {
      setStepDone("mission", true).catch(() => {});
    }

    await analyse(result, cfg, done);
  }


  async function analyse(result, cfg, done) {
    try {
      const out = await reviewGame({
        chess: chessRef.current,
        cfg,
        result,
        onProgress: (d, total) => {
          setReview({ state: "running", done: d, total });
        },
        registerEngine: (engine) => {
          engineRef.current = engine;
        },
      });

      if (out.skipped) {
        setReview({ state: "skipped" });
        return;
      }

      if (cfg.mission && cfg.mission.id === "clean-game") {
        const final = cleanOutcome(out.record.userMoves);

        setOutcome((prev) => ({
          ...prev,
          ...final,
          pending: false,
        }));

        if (final.done) {
          setStepDone("mission", true).catch(() => {});
        }
      }

      setReview({
        state: "done",
        gameId: out.gameId,
        tp: out.tp,
        added: out.added,
        candidates: out.candidates,
      });
    } catch (error) {
      if (String(error?.message) === "stopped") return;

      console.error("Review after game failed:", error);
      setReview({ state: "error" });
    }
  }

  function reset() {
    clearInterval(timerRef.current);
    endedRef.current = true;

    if (botRef.current) {
      botRef.current.stop();
    }

    botRef.current = null;

    if (engineRef.current) {
      engineRef.current.stop();
    }

    engineRef.current = null;
    chessRef.current = null;

    setPhase("setup");
    setFen(new Chess().fen());
    setLastMove(null);
    setTurn("w");
    setUserColor("w");
    setSelected(null);
    setPauseView(null);
    setOutcome(null);
    setReview({ state: "idle" });
    setBotError("");
    setStartNote("");
    setStats(FRESH);

    lowTimeWarnedRef.current = { w: false, b: false };

    const base = minutes * 60;

    clocksRef.current = {
      w: base,
      b: base,
    };

    setClocks(clocksRef.current);
  }

  function openInReview() {
    if (review.state !== "done") return;

    setSetting("selected-game", review.gameId)
      .catch(() => {})
      .finally(() => go("Review"));
  }

  /* ---------- Screen ke liye taiyaar values ---------- */

  const playing = phase === "playing";
  const locked = phase !== "setup";
  const cfg = cfgRef.current;

  const activeMission =
    playing || phase === "over"
      ? cfg?.mission ?? null
      : mission;

  const botColor = userColor === "w" ? "b" : "w";

  const botLabel = PERSONALITIES.find(
    (p) => p.id === (cfg?.personality || personality)
  )?.label;

  const pausesLeft = activeMission
    ? activeMission.pauses - stats.pausesUsed
    : 0;

  const myTurn = playing && turn === userColor && !thinking;

  const shownClocks =
    phase === "setup"
      ? { w: minutes * 60, b: minutes * 60 }
      : clocks;

  const boardTargets =
    pauseView && !selected ? pauseView.squares : targets;

  return {
    /* choices */
    missionId, setMissionId,
    personality, setPersonality,
    level, setLevel,
    minutes, setMinutes,
    recommended, mission, personalityInfo,
    /* game */
    phase, fen, lastMove, turn, userColor, clocks, stats, selected,
    pauseView, thinking, startNote, botError, outcome, review, starting,
    /* actions */
    start, onSquare, safetyPause, resign, reset, openInReview,
    /* derived */
    playing, locked, cfg, activeMission, botColor, botLabel,
    pausesLeft, myTurn, shownClocks, boardTargets,
  };
}
