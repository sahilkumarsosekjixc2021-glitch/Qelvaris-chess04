import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import BitBoard from "./BitBoard";
import BitIcon from "./BitIcons";
import ModeSetup from "../shared/ModeSetup";
import setupBackground from "./assets/bit-bg.webp";

import {
  createInitialBoard,
  getLegalMoves,
  applyMove,
  getStatus,
  boardToFen,
  pickGlitch,
  applyGlitch,
  ghostsFor,
} from "./bitflipEngine.js";

import { chooseAiMove } from "./bitflipAI.js";

import "./BitFlip.css";

const GLITCH_EVERY = 8;
const GLITCH_DELAY = 750;

const TIME_OPTIONS = [
  { id: "1+0", label: "1 min", base: 60, inc: 0 },
  { id: "3+2", label: "3+2", base: 180, inc: 2 },
  { id: "5+0", label: "5 min", base: 300, inc: 0 },
  { id: "10+0", label: "10 min", base: 600, inc: 0 },
  { id: "15+10", label: "15+10", base: 900, inc: 10 },
  { id: "none", label: "No limit", base: null, inc: 0 },
];

const AI_LEVELS = ["Beginner", "Easy", "Medium", "Hard", "Master"];

const AI_LEVEL_HINTS = [
  "Level 1 plays random moves. Good for learning the glitch.",
  "Level 2 grabs pieces but makes plenty of mistakes.",
  "Level 3 looks 2 moves ahead and avoids simple blunders.",
  "Level 4 looks 3 moves ahead and rarely blunders.",
  "Level 5 searches deep (about 2 sec per move). A tough opponent.",
];

const LETTER = { p: "", n: "N", b: "B", r: "R", q: "Q", k: "K" };
const GLYPH = { p: "♟", n: "♞", b: "♝", r: "♜", q: "♛", k: "♚" };

function opposite(color) {
  return color === "w" ? "b" : "w";
}

function formatTime(seconds) {
  if (seconds === Infinity) return "∞";

  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const remaining = safe % 60;

  return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
}

function moveLabel(item) {
  return `${LETTER[item.piece] || ""}${item.from}${item.captured ? "x" : "-"}${item.to}`;
}

function PlayerCard({ name, color, active, time, isAi, label, leading }) {
  return (
    <div className={`bfm-card bfm-player ${active ? "is-active" : ""}`}>
      <span className="bfm-avatar">
        <BitIcon name={isAi ? "command" : "king"} />
      </span>

      <div className="bfm-player-info">
        <strong>{name}</strong>
        <small>
          <i className="bfm-dot" />
          {label}
        </small>
      </div>

      <span className="bfm-player-side">
        {leading && (
          <span className="bfm-lead" title="Ahead on captures">
            <BitIcon name="crown" />
          </span>
        )}
        <span className={`bfm-player-time bfm-${color}`}>
          {formatTime(time)}
        </span>
      </span>
    </div>
  );
}

export default function BitFlip({ onBack }) {
  const [phase, setPhase] = useState("setup");
  const [gameMode, setGameMode] = useState("ai");
  const [playerColor, setPlayerColor] = useState("w");
  const [selectedSide, setSelectedSide] = useState("w");
  const [timeId, setTimeId] = useState("5+0");
  const [aiLevel, setAiLevel] = useState(3);

  const timeControl =
    TIME_OPTIONS.find((option) => option.id === timeId) || TIME_OPTIONS[2];

  const startSecs = timeControl.base ?? Infinity;

  const [elapsed, setElapsed] = useState(0);
  const [resultHidden, setResultHidden] = useState(false);
  const [swapColors, setSwapColors] = useState(true);
  const [copyState, setCopyState] = useState("");

  const [board, setBoard] = useState(() => createInitialBoard());
  const [turn, setTurn] = useState("w");
  const [selected, setSelected] = useState(null);
  const [lastMove, setLastMove] = useState(null);

  const [enPassant, setEnPassant] = useState(null);

  const [castling, setCastling] = useState({
    wK: true,
    wQ: true,
    bK: true,
    bQ: true,
  });

  const [winner, setWinner] = useState(null);
  const [winReason, setWinReason] = useState("");

  const [promotion, setPromotion] = useState(null);
  const [history, setHistory] = useState([]);
  const [plies, setPlies] = useState(0);

  const [time, setTime] = useState({
    w: 300,
    b: 300,
  });

  const [lost, setLost] = useState({
    w: [],
    b: [],
  });

  const [glitchSquares, setGlitchSquares] = useState([]);
  const [ghosts, setGhosts] = useState([]);
  const [glitching, setGlitching] = useState(false);
  const [pendingGlitch, setPendingGlitch] = useState(false);
  const [manualFlip, setManualFlip] = useState(false);
  const [undoStack, setUndoStack] = useState([]);
  const [leaveAsk, setLeaveAsk] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [effectsOn, setEffectsOn] = useState(() => {
    try {
      return localStorage.getItem("bf-effects") !== "off";
    } catch {
      return true;
    }
  });

  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState([]);
  const [drawOffer, setDrawOffer] = useState(null);
  const [notice, setNotice] = useState("");

  const glitchTimer = useRef(null);
  const aiTimer = useRef(null);
  const noticeTimer = useRef(null);
  const visualTimer = useRef(null);

  const rootRef = useRef(null);
  const logRef = useRef(null);

  // Fit the match screen into the space left under the app's top bar.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || phase === "setup") return undefined;

    const fit = () => {
      if (!root.clientWidth) return; // page is hidden
      const top = root.getBoundingClientRect().top + window.scrollY;
      const height = Math.max(420, window.innerHeight - top);
      root.style.setProperty("--bf-h", `${height}px`);
      root.style.setProperty("--bf-w", `${root.clientWidth}px`);
    };

    fit();
    window.addEventListener("resize", fit);

    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    observer?.observe(root);
    observer?.observe(document.body);

    return () => {
      window.removeEventListener("resize", fit);
      observer?.disconnect();
    };
  }, [phase]);

  // keep the newest move visible
  useEffect(() => {
    const list = logRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [history]);

  const fen = useMemo(() => boardToFen(board), [board]);

  const positionStatus = useMemo(
    () => getStatus(board, turn, enPassant, castling),
    [board, turn, enPassant, castling]
  );

  const playerNames = useMemo(() => {
    if (gameMode === "friend") {
      return {
        w: "Player 1",
        b: "Player 2",
      };
    }

    return playerColor === "w"
      ? {
          w: "You",
          b: "BitFlip AI",
        }
      : {
          w: "BitFlip AI",
          b: "You",
        };
  }, [gameMode, playerColor]);

  const isAiTurn =
    !leaveAsk &&
    phase === "playing" &&
    gameMode === "ai" &&
    turn !== playerColor &&
    !winner &&
    !promotion &&
    !pendingGlitch;

  const legalTargets = useMemo(() => {
    if (
      !selected ||
      phase !== "playing" ||
      pendingGlitch
    ) {
      return [];
    }

    return getLegalMoves(
      board,
      selected,
      enPassant,
      castling
    );
  }, [
    board,
    selected,
    enPassant,
    castling,
    phase,
    pendingGlitch,
  ]);

  const showNotice = useCallback((message) => {
    setNotice(message);

    if (noticeTimer.current) {
      clearTimeout(noticeTimer.current);
    }

    noticeTimer.current = setTimeout(() => {
      setNotice("");
    }, 2600);
  }, []);

  const finishGame = useCallback((winningSide, reason) => {
    setWinner(winningSide);
    setWinReason(reason);
    setPhase("over");
    setPendingGlitch(false);
    setPromotion(null);
    setSelected(null);

    if (glitchTimer.current) {
      clearTimeout(glitchTimer.current);
    }

    if (aiTimer.current) {
      clearTimeout(aiTimer.current);
    }

    if (visualTimer.current) {
      clearTimeout(visualTimer.current);
    }
  }, []);

  const checkGameResult = useCallback(
    (nextBoard, nextTurn, nextEnPassant, nextCastling) => {
      const status = getStatus(
        nextBoard,
        nextTurn,
        nextEnPassant,
        nextCastling
      );

      if (status.state === "checkmate") {
        finishGame(
          opposite(nextTurn),
          `${playerNames[nextTurn]} is checkmated`
        );
        return true;
      }

      if (status.state === "stalemate") {
        finishGame("draw", "STALEMATE");
        return true;
      }

      if (status.state === "draw") {
        finishGame(
          "draw",
          "DRAW — " + (status.reason || "CHESS RULES")
        );
        return true;
      }

      return false;
    },
    [finishGame, playerNames]
  );

  const startGame = (forcedSide) => {
    const pick = typeof forcedSide === "string" ? forcedSide : selectedSide;

    const finalSide =
      pick === "random" ? (Math.random() < 0.5 ? "w" : "b") : pick;

    setPlayerColor(finalSide);
    setElapsed(0);
    setResultHidden(false);
    setCopyState("");

    if (glitchTimer.current) clearTimeout(glitchTimer.current);
    if (aiTimer.current) clearTimeout(aiTimer.current);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    if (visualTimer.current) clearTimeout(visualTimer.current);

    setBoard(createInitialBoard());
    setTurn("w");
    setSelected(null);
    setLastMove(null);

    setEnPassant(null);

    setCastling({
      wK: true,
      wQ: true,
      bK: true,
      bQ: true,
    });

    setWinner(null);
    setWinReason("");
    setPromotion(null);
    setHistory([]);
    setPlies(0);

    setTime({
      w: startSecs,
      b: startSecs,
    });

    setLost({
      w: [],
      b: [],
    });

    setGlitchSquares([]);
    setGhosts([]);
    setGlitching(false);
    setPendingGlitch(false);

    setChatMessages([]);
    setDrawOffer(null);
    setNotice("");

    setUndoStack([]);
    setManualFlip(false);
    setLeaveAsk(false);
    setMenuOpen(false);

    setPhase("playing");
  };

  const restart = () => {
    startGame(playerColor);
  };

  const rematch = () => {
    startGame(
      gameMode === "ai" && swapColors ? opposite(playerColor) : playerColor
    );
  };

  const newGame = () => {
    if (glitchTimer.current) clearTimeout(glitchTimer.current);
    if (aiTimer.current) clearTimeout(aiTimer.current);
    if (visualTimer.current) clearTimeout(visualTimer.current);

    setPhase("setup");
    setWinner(null);
    setWinReason("");
    setPendingGlitch(false);
    setPromotion(null);
    setSelected(null);
    setDrawOffer(null);
    setResultHidden(false);
  };

  /*
   * CLOCK
   */
  useEffect(() => {
    if (
      phase !== "playing" ||
      winner ||
      pendingGlitch ||
      promotion ||
      leaveAsk
    ) {
      return undefined;
    }

    const timer = setInterval(() => {
      setElapsed((value) => value + 1);

      setTime((current) => {
        if (current[turn] === Infinity) return current;

        if (current[turn] <= 1) {
          const next = {
            ...current,
            [turn]: 0,
          };

          setTimeout(() => {
            finishGame(opposite(turn), "TIME OUT");
          }, 0);

          return next;
        }

        return {
          ...current,
          [turn]: current[turn] - 1,
        };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [
    phase,
    turn,
    winner,
    pendingGlitch,
    promotion,
    leaveAsk,
    finishGame,
  ]);

  /*
   * GLITCH PROCESS
   *
   * Glitch ke baad updated board par legal chess status
   * dobara calculate hota hai.
   */
  useEffect(() => {
    if (!pendingGlitch || phase !== "playing" || winner || leaveAsk) {
      return undefined;
    }

    glitchTimer.current = setTimeout(() => {
      const pair = pickGlitch(board);

      if (!pair) {
        setPendingGlitch(false);

        checkGameResult(
          board,
          turn,
          enPassant,
          castling
        );

        return;
      }

      const before = { ...board };

      const result = applyGlitch(
        board,
        castling,
        pair
      );

      if (!result?.board) {
        setPendingGlitch(false);
        showNotice("GRID SHIFT FAILED");
        return;
      }

      setBoard(result.board);
      setCastling(result.castling);
      setEnPassant(null);

      setGlitchSquares(pair);
      setGhosts(ghostsFor(before, pair));

      setHistory((current) => [
        ...current,
        {
          type: "glitch",
          text: `GRID SHIFT: ${pair[0]} ↔ ${pair[1]}`,
          ply: plies,
        },
      ]);

      setGlitching(true);
      setPendingGlitch(false);

      const ended = checkGameResult(
        result.board,
        turn,
        null,
        result.castling
      );

      showNotice(
        ended
          ? "GRID SHIFT COMPLETE"
          : "GRID SHIFT COMPLETE — POSITION VALIDATED"
      );

      visualTimer.current = setTimeout(() => {
        setGlitching(false);
        setGlitchSquares([]);
        setGhosts([]);
      }, 1000);
    }, GLITCH_DELAY);

    return () => {
      if (glitchTimer.current) {
        clearTimeout(glitchTimer.current);
      }
    };
  }, [
    pendingGlitch,
    phase,
    winner,
    board,
    turn,
    enPassant,
    castling,
    plies,
    checkGameResult,
    showNotice,
    leaveAsk,
  ]);

  /*
   * STANDARD CHESS MOVE
   *
   * applyMove() engine ke andar legal move verify karta hai.
   * Illegal move par null return hota hai aur board update nahi hota.
   */
  const makeTurn = useCallback(
    (from, to, promotionPiece = "q") => {
      if (
        phase !== "playing" ||
        winner ||
        pendingGlitch
      ) {
        return;
      }

      const movingPiece = board[from];

      if (!movingPiece || movingPiece.color !== turn) {
        return;
      }

      const result = applyMove(
        board,
        from,
        to,
        enPassant,
        castling,
        promotionPiece
      );

      if (!result?.board) {
        showNotice("ILLEGAL MOVE — KING SAFETY RULE");
        setSelected(null);
        return;
      }

      setUndoStack((current) => [
        ...current,
        {
          board,
          turn,
          castling,
          enPassant,
          lastMove,
          history,
          lost,
          plies,
          time,
          elapsed,
        },
      ]);

      const nextPly = plies + 1;
      const nextTurn = opposite(turn);
      const capturedPiece = result.captured;

      setBoard(result.board);
      setCastling(result.castling);
      setEnPassant(result.enPassant);
      setLastMove({ from, to });
      setSelected(null);
      setPromotion(null);

      if (capturedPiece) {
        setLost((current) => ({
          ...current,
          [capturedPiece.color]: [
            ...current[capturedPiece.color],
            capturedPiece.type,
          ],
        }));
      }

      setPlies(nextPly);

      if (timeControl.inc && timeControl.base !== null) {
        setTime((current) => ({
          ...current,
          [turn]: current[turn] + timeControl.inc,
        }));
      }

      setHistory((current) => [
        ...current,
        {
          type: "move",
          from,
          to,
          piece: movingPiece.type,
          color: turn,
          captured: capturedPiece || null,
          ply: nextPly,
          san: `${from} → ${to}`,
        },
      ]);

      setTurn(nextTurn);

      const ended = checkGameResult(
        result.board,
        nextTurn,
        result.enPassant,
        result.castling
      );

      if (ended) return;

      if (nextPly % GLITCH_EVERY === 0) {
        setPendingGlitch(true);
        showNotice("WARNING: GRID DESTABILIZATION DETECTED");
      }
    },
    [
      phase,
      winner,
      pendingGlitch,
      board,
      turn,
      enPassant,
      castling,
      plies,
      lastMove,
      history,
      lost,
      time,
      elapsed,
      timeControl,
      checkGameResult,
      showNotice,
    ]
  );

  /*
   * BOARD INPUT
   */
  const handleSquareClick = (square) => {
    if (
      phase !== "playing" ||
      winner ||
      pendingGlitch ||
      promotion
    ) {
      return;
    }

    if (gameMode === "ai" && turn !== playerColor) {
      return;
    }

    const piece = board[square];

    if (selected) {
      const legalMoves = getLegalMoves(
        board,
        selected,
        enPassant,
        castling
      );

      const chosen = legalMoves.includes(square);

      if (chosen) {
        const selectedPiece = board[selected];
        const promotionRank =
          selectedPiece?.color === "w" ? "8" : "1";

        if (
          selectedPiece?.type === "p" &&
          square[1] === promotionRank
        ) {
          setPromotion({
            from: selected,
            to: square,
          });

          return;
        }

        makeTurn(selected, square);
        return;
      }
    }

    if (piece && piece.color === turn) {
      const moves = getLegalMoves(
        board,
        square,
        enPassant,
        castling
      );

      if (moves.length) {
        setSelected(square);
      } else {
        setSelected(null);
      }
    } else {
      setSelected(null);
    }
  };

  /*
   * AI — SAME LEGAL ENGINE AS HUMAN
   */
  useEffect(() => {
    if (!isAiTurn) return undefined;

    aiTimer.current = setTimeout(() => {
      const move = chooseAiMove(
        board,
        turn,
        enPassant,
        castling,
        aiLevel
      );

      if (!move) {
        const status = getStatus(
          board,
          turn,
          enPassant,
          castling
        );

        if (status.state === "checkmate") {
          finishGame(playerColor, "CHECKMATE");
        } else if (status.state === "stalemate") {
          finishGame("draw", "STALEMATE");
        } else {
          finishGame("draw", "DRAW");
        }

        return;
      }

      makeTurn(
        move.from,
        move.to,
        move.promotion || "q"
      );
    }, aiLevel >= 4 ? 350 : 650);

    return () => {
      if (aiTimer.current) {
        clearTimeout(aiTimer.current);
      }
    };
  }, [
    isAiTurn,
    board,
    turn,
    enPassant,
    castling,
    makeTurn,
    finishGame,
    playerColor,
    aiLevel,
  ]);

  /*
   * ACTIONS
   */
  const resign = () => {
    if (phase !== "playing" || winner) return;

    finishGame(
      opposite(turn),
      `${playerNames[turn]} RESIGNED`
    );
  };

  const offerDraw = () => {
    if (phase !== "playing" || winner || drawOffer) return;

    setDrawOffer(turn);
    showNotice(`${playerNames[turn]} offered a draw`);
  };

  const answerDraw = (accepted) => {
    if (accepted) {
      finishGame("draw", "DRAW AGREED");
    } else {
      showNotice("Draw offer declined");
    }

    setDrawOffer(null);
  };

  const sendChat = (event) => {
    event.preventDefault();

    const message = chatInput.trim();

    if (!message) return;

    setChatMessages((current) => [
      ...current,
      {
        id: `${Date.now()}-${Math.random()}`,
        sender:
          gameMode === "friend"
            ? playerNames[turn]
            : "You",
        message,
      },
    ]);

    setChatInput("");
  };

  /*
   * UNDO: vs AI it goes back to your previous turn, in local play one move.
   * A grid shift that happened after that move is undone with it.
   */
  let undoIndex = undoStack.length - 1;

  if (gameMode === "ai") {
    while (undoIndex >= 0 && undoStack[undoIndex].turn !== playerColor) {
      undoIndex -= 1;
    }
  }

  const canUndo = phase === "playing" && !winner && undoIndex >= 0;

  const undoMove = () => {
    if (!canUndo) return;

    if (glitchTimer.current) clearTimeout(glitchTimer.current);
    if (aiTimer.current) clearTimeout(aiTimer.current);
    if (visualTimer.current) clearTimeout(visualTimer.current);

    const previous = undoStack[undoIndex];

    setBoard(previous.board);
    setTurn(previous.turn);
    setCastling(previous.castling);
    setEnPassant(previous.enPassant);
    setLastMove(previous.lastMove);
    setHistory(previous.history);
    setLost(previous.lost);
    setPlies(previous.plies);
    setTime(previous.time);
    setElapsed(previous.elapsed);
    setUndoStack(undoStack.slice(0, undoIndex));

    setSelected(null);
    setPromotion(null);
    setPendingGlitch(false);
    setGlitching(false);
    setGlitchSquares([]);
    setGhosts([]);
    setDrawOffer(null);
    showNotice("MOVE UNDONE");
  };

  const toggleEffects = () => {
    const next = !effectsOn;
    setEffectsOn(next);
    try {
      localStorage.setItem("bf-effects", next ? "on" : "off");
    } catch {
      // storage blocked: setting lasts for this visit only
    }
  };

  const leaveMatch = () => {
    setLeaveAsk(false);
    newGame();
    if (onBack) onBack();
  };

  const requestExit = () => {
    setMenuOpen(false);
    if (phase === "over") leaveMatch();
    else setLeaveAsk(true);
  };

  const baseFlipped =
    gameMode === "ai" ? playerColor === "b" : turn === "b";
  const flipped = baseFlipped !== manualFlip;

  const moveRows = history;

  const moveCount = history.filter((item) => item.type === "move").length;
  const glitchCount = history.filter((item) => item.type === "glitch").length;
  const captureCount = history.filter(
    (item) => item.type === "move" && item.captured
  ).length;

  const leftColor = gameMode === "ai" ? playerColor : "w";
  const rightColor = opposite(leftColor);

  const scoreOf = (color) =>
    winner === "draw" ? "½" : winner === color ? "1" : "0";

  const resultTone =
    winner === "draw"
      ? "draw"
      : gameMode === "ai"
        ? winner === playerColor
          ? "win"
          : "loss"
        : "win";

  const resultTitle =
    winner === "draw"
      ? "DRAW"
      : gameMode === "ai"
        ? winner === playerColor
          ? "YOU WON"
          : "YOU LOST"
        : `${(playerNames[winner] || "").toUpperCase()} WINS`;

  const copyLog = async () => {
    const result =
      winner === "draw"
        ? "1/2-1/2"
        : winner === "w"
          ? "1-0"
          : winner === "b"
            ? "0-1"
            : "*";

    const head = [
      `[Event "Qelvaris BitFlip Chess"]`,
      `[White "${playerNames.w}"]`,
      `[Black "${playerNames.b}"]`,
      `[Result "${result}"]`,
      `[Note "Grid shift every ${GLITCH_EVERY} plies. Not standard PGN."]`,
    ].join("\n");

    const body = history
      .map((item) =>
        item.type === "glitch"
          ? `{${item.text}}`
          : item.color === "w"
            ? `${Math.ceil(item.ply / 2)}. ${moveLabel(item)}`
            : moveLabel(item)
      )
      .join(" ");

    try {
      await navigator.clipboard.writeText(`${head}\n\n${body} ${result}`);
      setCopyState("MOVE LOG COPIED");
    } catch {
      setCopyState("COULD NOT COPY");
    }
  };

  if (phase === "setup") {
    return (
      <ModeSetup
        title="BitFlip"
        icon={<BitIcon name="chip" />}
        background={setupBackground}
        accent="#5fe08a"
        base="#08180f"
        calm={!effectsOn}
        objective="Make your moves and survive the glitch."
        rules={[
          `The grid shifts every ${GLITCH_EVERY} plies (${GLITCH_EVERY / 2} moves each).`,
          "A shift can change where pieces stand.",
          "Watch the Grid Stability bar and plan ahead.",
          "Checkmate wins the game.",
        ]}
        modes={[
          { id: "ai", label: "vs AI" },
          { id: "friend", label: "Friend" },
        ]}
        mode={gameMode}
        onModeChange={setGameMode}
        aiName="BitFlip AI"
        side={selectedSide}
        onSideChange={setSelectedSide}
        sideInLocal={false}
        times={TIME_OPTIONS}
        timeId={timeId}
        onTimeChange={setTimeId}
        level={aiLevel}
        levelNames={AI_LEVELS}
        levelHint={AI_LEVEL_HINTS[aiLevel - 1]}
        onLevelChange={setAiLevel}
        menu={
          <button type="button" onClick={toggleEffects}>
            Animations: {effectsOn ? "On" : "Off"}
          </button>
        }
        startLabel="Start BitFlip"
        onStart={() => startGame()}
        onBack={onBack}
      />
    );
  }

  const isAi = gameMode === "ai";
  const colorName = (color) => (color === "w" ? "White" : "Black");
  const pliesLeft = GLITCH_EVERY - (plies % GLITCH_EVERY);
  const active = (color) => turn === color && phase === "playing";

  const turnText =
    phase === "over"
      ? winner === "draw"
        ? "Game drawn"
        : `${playerNames[winner]} won`
      : pendingGlitch
        ? "Grid shifting…"
        : positionStatus.check
          ? `Check: ${colorName(turn)} king must escape`
          : isAi
            ? turn === playerColor
              ? `Your turn: ${colorName(turn)}`
              : "BitFlip AI is thinking"
            : `${playerNames[turn]}'s turn: ${colorName(turn)}`;

  const renderDuelSide = (color, position) => (
    <div
      className={`bfm-duel-side bfm-duel-side--${position} ${
        active(color) ? "is-active" : ""
      }`}
    >
      <span className={`bfm-token bfm-token--${color}`}>
        <BitIcon name="king" />
      </span>

      <span className="bfm-duel-name">
        {playerNames[color]} <small>({colorName(color)})</small>
      </span>

      <span className="bfm-clock">
        <BitIcon name="clock" />
        {formatTime(time[color])}
      </span>
    </div>
  );

  return (
    <div
      ref={rootRef}
      className={`bf-page bfm-root ${effectsOn ? "" : "bfm-calm"}`}
    >
      <div className="bfm-game">
        <header className="bfm-header">
          <div className="bfm-crumbs">
            <BitIcon name="gamepad" />
            <span>PLAY</span>
            <span>/</span>
            <strong>BITFLIP</strong>
          </div>

          <span className="bfm-pill">
            <BitIcon name="chip" />
            <span>Glitch Protocol</span>
            <i />
          </span>

          <div className="bfm-menu-wrap">
            <button
              type="button"
              className="bfm-gear"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-label="Match settings"
            >
              <BitIcon name="gear" />
            </button>

            {menuOpen && (
              <div className="bfm-menu">
                <button type="button" onClick={restart}>
                  Restart match
                </button>
                <button type="button" onClick={toggleEffects}>
                  Animations: {effectsOn ? "On" : "Off"}
                </button>
              </div>
            )}
          </div>

          <button type="button" className="bfm-exit" onClick={requestExit}>
            <BitIcon name="exit" />
            Exit
          </button>
        </header>

        <div className="bfm-duel">
          {renderDuelSide(leftColor, "left")}

          <span className="bfm-emblem" aria-hidden="true">
            <BitIcon name="chip" />
          </span>

          {renderDuelSide(rightColor, "right")}
        </div>

        <div className="bfm-layout">
          <aside className="bfm-side bfm-left">
            {[leftColor, rightColor].map((color, index) => (
              <PlayerCard
                key={color}
                color={color}
                name={
                  isAi && color === playerColor
                    ? `You (${colorName(color)})`
                    : playerNames[color]
                }
                active={active(color)}
                time={time[color]}
                isAi={isAi && color !== playerColor}
                label={isAi && index === 0 ? "Player" : colorName(color)}
                leading={
                  lost[opposite(color)].length > lost[color].length
                }
              />
            ))}

            <div
              className={`bfm-card bfm-grid ${
                pendingGlitch ? "is-warning" : ""
              }`}
            >
              <h3>Grid Stability</h3>
              <b key={glitchCount} className="bfm-count">
                {glitchCount}
              </b>
              <span>Glitch events triggered</span>

              <div
                className="bfm-progress"
                role="progressbar"
                aria-label="Progress to next grid shift"
                aria-valuemin="0"
                aria-valuemax={GLITCH_EVERY}
                aria-valuenow={plies % GLITCH_EVERY}
              >
                <i
                  style={{
                    width: `${
                      pendingGlitch
                        ? 100
                        : ((plies % GLITCH_EVERY) / GLITCH_EVERY) * 100
                    }%`,
                  }}
                />
              </div>

              <small>
                <BitIcon name="hourglass" />
                {pendingGlitch
                  ? "Grid shift in progress"
                  : `${pliesLeft} plies until next shift`}
              </small>
            </div>

            <div className="bfm-actions">
              <button type="button" onClick={() => setManualFlip((v) => !v)}>
                <BitIcon name="flip" />
                Flip Board
              </button>

              <button
                type="button"
                onClick={offerDraw}
                disabled={phase !== "playing"}
              >
                <BitIcon name="handshake" />
                Offer Draw
              </button>

              <button type="button" onClick={undoMove} disabled={!canUndo}>
                <BitIcon name="undo" />
                Undo Move
              </button>

              <button type="button" onClick={() => setChatOpen((v) => !v)}>
                <BitIcon name="chat" />
                {chatOpen ? "Close Chat" : "Chat"}
              </button>

              <button
                type="button"
                onClick={resign}
                disabled={phase !== "playing"}
              >
                <BitIcon name="flag" />
                Resign
              </button>
            </div>
          </aside>

          <main className="bfm-center">
            {notice && (
              <div className="bfm-notice" role="status">
                {notice}
              </div>
            )}

            <div className={`bf-stage-fx ${glitching ? "is-glitching" : ""}`}>
              <div className="bfm-board">
                <BitBoard
                  fen={fen}
                  flipped={flipped}
                  selected={selected}
                  targets={legalTargets}
                  lastMove={lastMove}
                  glitch={glitchSquares}
                  arrows={[]}
                  ghosts={ghosts}
                  unstable={effectsOn && pendingGlitch}
                  charge={
                    effectsOn ? (plies % GLITCH_EVERY) / GLITCH_EVERY : 0
                  }
                  showCoords={false}
                  onSquareClick={handleSquareClick}
                />

                {pendingGlitch && (
                  <div className="bf-board-overlay">
                    <div className="bf-overlay-box">
                      <span className="bf-overlay-icon">⌁</span>
                      <strong>GRID DESTABILIZING</strong>
                      <small>Piece positions may change</small>
                    </div>
                  </div>
                )}

                {promotion && (
                  <div className="bf-promotion-overlay">
                    <div className="bf-promotion-box">
                      <strong>SELECT PROMOTION</strong>

                      <div className="bf-promotion-options">
                        {["q", "r", "b", "n"].map((piece) => (
                          <button
                            type="button"
                            key={piece}
                            onClick={() =>
                              makeTurn(promotion.from, promotion.to, piece)
                            }
                          >
                            {piece.toUpperCase()}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </main>

          <aside className="bfm-side bfm-right">
            <div className="bfm-card bfm-protocol">
              <h3>Match Protocol</h3>
              <b>GLITCH-08</b>
              <span>Interval: {GLITCH_EVERY / 2} moves per player</span>
            </div>

            <div className="bfm-card bfm-history">
              <h3>
                <BitIcon name="file" />
                Move History
                {moveCount > 0 && <em>{moveCount}</em>}
              </h3>

              <div className="bfm-log" ref={logRef}>
                {history.length === 0 && <p>Awaiting first move...</p>}

                {history.map((item, index) =>
                  item.type === "glitch" ? (
                    <div key={index} className="bfm-log-row is-glitch">
                      ⌁ {item.text}
                    </div>
                  ) : (
                    <div key={index} className="bfm-log-row">
                      <span>
                        {Math.ceil(item.ply / 2)}
                        {item.color === "w" ? "." : "…"}
                      </span>
                      <span>{colorName(item.color)}</span>
                      <strong>{moveLabel(item)}</strong>
                    </div>
                  )
                )}
              </div>
            </div>

            <div className="bfm-card bfm-captured">
              <h3>
                <BitIcon name="trophy" />
                Captured Pieces
              </h3>

              {["w", "b"].map((color) => (
                <div className="bfm-row" key={color}>
                  <span>{colorName(color)} Lost</span>
                  <span className="bfm-glyphs">
                    {lost[color].map((piece, index) => (
                      <i key={index}>{GLYPH[piece]}</i>
                    ))}
                  </span>
                  <strong>{lost[color].length}</strong>
                </div>
              ))}
            </div>

            <div className="bfm-card bfm-system">
              <h3>
                <BitIcon name="pulse" />
                System Status
              </h3>

              {[
                ["Engine", "ACTIVE"],
                ["Chess Rules", "ENFORCED"],
                ["Glitch Core", phase === "over" ? "STOPPED" : "ARMED"],
                ["Connection", "LOCAL"],
              ].map(([label, value]) => (
                <div className="bfm-row" key={label}>
                  <span>{label}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
          </aside>
        </div>

        <footer className="bfm-footer">
          <span role="status">
            <i className="bfm-dot" />
            {turnText}
          </span>

          <span className="bfm-footer-next">
            <BitIcon name="chip" />
            {phase === "over"
              ? winReason
              : pendingGlitch
                ? "Grid shift in progress"
                : `Next glitch shift in ${pliesLeft} plies`}
          </span>

          {phase === "over" && resultHidden && (
            <span>
              <button type="button" onClick={() => setResultHidden(false)}>
                Result
              </button>
              <button type="button" onClick={rematch}>
                Rematch
              </button>
            </span>
          )}
        </footer>
      </div>

      {leaveAsk && (
        <div className="bf-modal-backdrop">
          <div className="bf-modal" role="dialog" aria-label="Leave match">
            <h2>LEAVE MATCH?</h2>
            <p>This match will be lost.</p>

            <div className="bf-modal-actions">
              <button type="button" onClick={leaveMatch}>
                LEAVE
              </button>
              <button type="button" onClick={() => setLeaveAsk(false)}>
                KEEP PLAYING
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === "over" && !resultHidden && (
        <div className="bf-modal-backdrop">
          <section
            className="bf-post-card"
            data-tone={resultTone}
            role="dialog"
            aria-label="Match result"
          >
            <div className="bf-post-top">
              <span>
                {gameMode === "ai"
                  ? `VS BITFLIP AI · LV ${aiLevel}`
                  : "LOCAL MATCH"}{" "}
                · {timeControl.base ? timeControl.label.toUpperCase() : "NO LIMIT"}
              </span>

              <button
                type="button"
                className="bf-post-close"
                onClick={() => setResultHidden(true)}
                aria-label="Close and view board"
              >
                ×
              </button>
            </div>

            <div className="bf-post-res">
              <h2>{resultTitle}</h2>
              <p>{winReason}</p>
            </div>

            <div className="bf-post-players">
              <div className="bf-post-pl">
                <span className={`bf-post-tile ${leftColor === "w" ? "white-piece" : "black-piece"}`}>
                  {leftColor === "w" ? "♔" : "♚"}
                </span>
                <div>
                  <b>{playerNames[leftColor]}</b>
                  <small>{leftColor === "w" ? "WHITE" : "BLACK"}</small>
                </div>
              </div>

              <span className="bf-post-score">
                {scoreOf(leftColor)} – {scoreOf(rightColor)}
              </span>

              <div className="bf-post-pl bf-post-pl--r">
                <span className={`bf-post-tile ${rightColor === "w" ? "white-piece" : "black-piece"}`}>
                  {rightColor === "w" ? "♔" : "♚"}
                </span>
                <div>
                  <b>{playerNames[rightColor]}</b>
                  <small>{rightColor === "w" ? "WHITE" : "BLACK"}</small>
                </div>
              </div>
            </div>

            <div className="bf-post-stats">
              <div>
                <b>{moveCount}</b>
                <small>MOVES</small>
              </div>
              <div>
                <b>{formatTime(elapsed)}</b>
                <small>TIME</small>
              </div>
              <div>
                <b>{captureCount}</b>
                <small>CAPTURES</small>
              </div>
              <div>
                <b>{glitchCount}</b>
                <small>GLITCHES</small>
              </div>
            </div>

            <button
              type="button"
              className="bf-start-button bf-post-rematch"
              onClick={rematch}
            >
              REMATCH <span>→</span>
            </button>

            {gameMode === "ai" && (
              <label className="bf-swap">
                <input
                  type="checkbox"
                  checked={swapColors}
                  onChange={(event) => setSwapColors(event.target.checked)}
                />
                SWAP COLORS
              </label>
            )}

            <div className="bf-post-grid">
              <button type="button" onClick={newGame}>
                NEW GAME
              </button>

              <button type="button" onClick={copyLog}>
                COPY LOG
              </button>

              <button type="button" onClick={() => setResultHidden(true)}>
                VIEW BOARD
              </button>

              <button type="button" onClick={onBack || newGame}>
                HOME
              </button>
            </div>

            <p className="bf-post-status" role="status">
              {copyState}
            </p>
          </section>
        </div>
      )}

      {drawOffer && phase === "playing" && (
        <div className="bf-modal-backdrop">
          <div className="bf-modal">
            <div className="bf-modal-symbol">◇</div>
            <h2>DRAW OFFER</h2>

            <p>{playerNames[drawOffer]} offered a draw.</p>

            <div className="bf-modal-actions">
              <button
                type="button"
                onClick={() => answerDraw(true)}
              >
                ACCEPT DRAW
              </button>

              <button
                type="button"
                onClick={() => answerDraw(false)}
              >
                DECLINE
              </button>
            </div>
          </div>
        </div>
      )}

      {chatOpen && (
        <div className="bf-chat-panel">
          <div className="bf-chat-header">
            <strong>LOCAL CHAT</strong>

            <button
              type="button"
              onClick={() => setChatOpen(false)}
            >
              ×
            </button>
          </div>

          <div className="bf-chat-messages">
            {chatMessages.length === 0 && (
              <div className="bf-chat-empty">
                No messages yet. Start the conversation.
              </div>
            )}

            {chatMessages.map((message) => (
              <div className="bf-chat-message" key={message.id}>
                <strong>{message.sender}</strong>
                <span>{message.message}</span>
              </div>
            ))}
          </div>

          <form className="bf-chat-form" onSubmit={sendChat}>
            <input
              value={chatInput}
              onChange={(event) => setChatInput(event.target.value)}
              placeholder="Type a message..."
              maxLength={180}
            />

            <button type="submit">SEND</button>
          </form>

          <div className="bf-chat-footnote">
            Messages are visible on this device only.
          </div>
        </div>
      )}
    </div>
  );
}