import { useEffect, useMemo, useRef, useState } from "react";
import Board from "../../Board";
import {
  createInitialBoard,
  getMoves,
  applyMove,
  getGameStatus,
} from "./fogEngine";
import { getVisibility, createVisibleFen } from "./fogVisibility";
import "./FogOfWar.css";
import "./FogOfWarArena.css";
import FogIcon from "./FogIcons";
import ModeSetup from "../shared/ModeSetup";
import background from "./assets/fog-bg.webp";
import pawnWhite from "./assets/fog-pawn-w.webp";
import pawnBlack from "./assets/fog-pawn-b.webp";

const TIME_OPTIONS = [
  { id: "1+0", label: "1 min", base: 60, inc: 0 },
  { id: "3+2", label: "3+2", base: 180, inc: 2 },
  { id: "5+0", label: "5 min", base: 300, inc: 0 },
  { id: "10+0", label: "10 min", base: 600, inc: 0 },
  { id: "15+10", label: "15+10", base: 900, inc: 10 },
  { id: "none", label: "No limit", base: null, inc: 0 },
];

// Square colours handed to the board through CSS variables.
const BOARD_THEMES = [
  { id: "midnight", name: "Midnight", light: "#8ea3b9", dark: "#26364f", fogLight: "#2f3f58", fogDark: "#0e1522" },
  { id: "ice", name: "Ice", light: "#cfdde9", dark: "#5f82a5", fogLight: "#4a6179", fogDark: "#182534" },
  { id: "teal", name: "Teal", light: "#98c6c1", dark: "#2b6268", fogLight: "#2c4f55", fogDark: "#0c1f24" },
  { id: "emerald", name: "Emerald", light: "#b4c8ac", dark: "#466b4f", fogLight: "#334b3b", fogDark: "#101c15" },
  { id: "violet", name: "Violet", light: "#b3a9d2", dark: "#4d4076", fogLight: "#39315a", fogDark: "#141025" },
  { id: "slate", name: "Slate", light: "#bcc1ca", dark: "#555e6d", fogLight: "#3d4450", fogDark: "#15181e" },
];

const THEME_KEY = "fog-board-theme";

function ThemePicker({ value, onChange }) {
  return (
    <div className="qa-themes" role="group" aria-label="Board theme">
      {BOARD_THEMES.map((theme) => (
        <button
          key={theme.id}
          type="button"
          className="qa-theme"
          aria-pressed={value === theme.id}
          onClick={() => onChange(theme.id)}
        >
          <span
            className="qa-swatch"
            style={{ "--sw-l": theme.light, "--sw-d": theme.dark }}
            aria-hidden="true"
          />
          {theme.name}
        </button>
      ))}
    </div>
  );
}

const AI_LEVELS = ["Beginner", "Easy", "Medium", "Hard", "Master"];
const PIECE_VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const FILES = "abcdefgh";

const LETTER = {
  n: "N",
  b: "B",
  r: "R",
  q: "Q",
  k: "K",
  p: "",
};

const PROMO_GLYPH = {
  w: { q: "♕", r: "♖", b: "♗", n: "♘" },
  b: { q: "♛", r: "♜", b: "♝", n: "♞" },
};

const initialCastling = () => ({
  wK: true,
  wQ: true,
  bK: true,
  bQ: true,
});

const fmt = (seconds) =>
  seconds === Infinity
    ? "∞"
    : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

const fmtClock = (seconds) =>
  seconds === Infinity
    ? "∞"
    : `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

function notate(board, from, to, promo = "q") {
  const piece = board[from];

  if (!piece) return to;

  if (
    piece.type === "k" &&
    Math.abs(FILES.indexOf(to[0]) - FILES.indexOf(from[0])) === 2
  ) {
    return to[0] === "g" ? "O-O" : "O-O-O";
  }

  const isCapture =
    Boolean(board[to]) || (piece.type === "p" && from[0] !== to[0]);

  let notation = LETTER[piece.type];

  if (piece.type === "p" && isCapture) notation += from[0];
  if (isCapture) notation += "x";

  notation += to;

  if (piece.type === "p" && (to[1] === "8" || to[1] === "1")) {
    notation += `=${promo.toUpperCase()}`;
  }

  return notation;
}

function Icon({ children, size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function ChatIcon() {
  return (
    <Icon>
      <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z" />
    </Icon>
  );
}

export default function FogOfWar({ onBack }) {
  const [board, setBoard] = useState(createInitialBoard);
  const [turn, setTurn] = useState("w");
  const [selected, setSelected] = useState(null);
  const [lastMove, setLastMove] = useState(null);
  const [enPassant, setEnPassant] = useState(null);
  const [castling, setCastling] = useState(initialCastling);
  const [winner, setWinner] = useState(null);
  const [winReason, setWinReason] = useState("");
  const [promotion, setPromotion] = useState(null);
  const [history, setHistory] = useState([]);
  const [timeId, setTimeId] = useState("5+0");
  const [aiLevel, setAiLevel] = useState(3);
  const timeControl =
    TIME_OPTIONS.find((option) => option.id === timeId) || TIME_OPTIONS[2];
  const startSecs = timeControl.base ?? Infinity;
  const [time, setTime] = useState({ w: 300, b: 300 });
  const [elapsed, setElapsed] = useState(0);
  const [resultHidden, setResultHidden] = useState(false);
  const [swapColors, setSwapColors] = useState(true);
  const [copyState, setCopyState] = useState("");

  const [gameStarted, setGameStarted] = useState(false);
  const [gameMode, setGameMode] = useState("ai");
  const [selectedSide, setSelectedSide] = useState("w");
  const [humanColor, setHumanColor] = useState("w");

  const [autoFlip, setAutoFlip] = useState(true);
  const [themeId, setThemeId] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) || "midnight";
    } catch {
      return "midnight";
    }
  });
  const boardTheme =
    BOARD_THEMES.find((theme) => theme.id === themeId) || BOARD_THEMES[0];
  const themeVars = {
    "--board-light": boardTheme.light,
    "--board-dark": boardTheme.dark,
    "--fog-light": boardTheme.fogLight,
    "--fog-dark": boardTheme.fogDark,
  };

  const chooseTheme = (id) => {
    setThemeId(id);
    try {
      localStorage.setItem(THEME_KEY, id);
    } catch {
      // storage blocked: the choice lasts for this visit only
    }
  };

  const [activeTab, setActiveTab] = useState("moves");
  const [chatMessages, setChatMessages] = useState([
    {
      id: 1,
      player: "System",
      text: "Welcome to Fog of War. Good luck!",
      system: true,
    },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [drawOffer, setDrawOffer] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [undoStack, setUndoStack] = useState([]);
  const [panelOpen, setPanelOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const movesRef = useRef(null);
  const chatRef = useRef(null);
  const rootRef = useRef(null);

  // Fit the match screen into the space left under the app's top bar.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const fit = () => {
      if (!root.clientWidth) return; // page is hidden
      const top = root.getBoundingClientRect().top + window.scrollY;
      const height = Math.max(420, window.innerHeight - top);
      root.style.setProperty("--fw-h", `${height}px`);
      root.style.setProperty("--fw-w", `${root.clientWidth}px`);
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
  }, [gameStarted]);

  const PLAYERS = {
    w:
      gameMode === "local"
        ? "Player 1"
        : humanColor === "w"
          ? "You"
          : "VectorCheck",

    b:
      gameMode === "local"
        ? "Player 2"
        : humanColor === "b"
          ? "You"
          : "VectorCheck",
  };

  const visibilityTurn = gameMode === "ai" ? humanColor : turn;

  const visible = useMemo(
    () => getVisibility(board, visibilityTurn, enPassant, castling),
    [board, visibilityTurn, enPassant, castling]
  );

  const fen = useMemo(
    () => createVisibleFen(board, visible),
    [board, visible]
  );

  const targets = useMemo(
    () => (selected ? getMoves(board, selected, enPassant, castling) : []),
    [board, selected, enPassant, castling]
  );

  const aiThinking =
    gameStarted &&
    gameMode === "ai" &&
    turn !== humanColor &&
    !winner;

  // Clock
  useEffect(() => {
    if (!gameStarted || winner || aiThinking || dialog === "leave") return undefined;

    const id = setInterval(() => {
      setElapsed((value) => value + 1);
      setTime((current) => ({
        ...current,
        [turn]: Math.max(0, current[turn] - 1),
      }));
    }, 1000);

    return () => clearInterval(id);
  }, [turn, winner, gameStarted, aiThinking, dialog]);

  useEffect(() => {
    if (gameStarted && !winner && time[turn] === 0) {
      setWinner(turn === "w" ? "b" : "w");
      setWinReason("Won on time");
      setDrawOffer(null);
    }
  }, [time, turn, winner, gameStarted]);

  useEffect(() => {
    if (movesRef.current) {
      movesRef.current.scrollTop = movesRef.current.scrollHeight;
    }
  }, [history]);

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [chatMessages]);

  useEffect(() => {
    if (!panelOpen && !settingsOpen) return undefined;

    const onKey = (event) => {
      if (event.key === "Escape") {
        setPanelOpen(false);
        setSettingsOpen(false);
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panelOpen, settingsOpen]);

  const addSystemMessage = (text) => {
    setChatMessages((old) => [
      ...old,
      {
        id: Date.now() + Math.random(),
        player: "System",
        text,
        system: true,
      },
    ]);
  };

  const startGame = (forcedSide) => {
    const pick = typeof forcedSide === "string" ? forcedSide : selectedSide;

    const finalSide =
      pick === "random" ? (Math.random() < 0.5 ? "w" : "b") : pick;

    setHumanColor(finalSide);
    setBoard(createInitialBoard());
    setTurn("w");
    setSelected(null);
    setLastMove(null);
    setEnPassant(null);
    setCastling(initialCastling());
    setWinner(null);
    setWinReason("");
    setPromotion(null);
    setHistory([]);
    setTime({ w: startSecs, b: startSecs });
    setElapsed(0);
    setResultHidden(false);
    setCopyState("");
    setDrawOffer(null);
    setDialog(null);
    setChatInput("");
    setActiveTab("moves");
    setUndoStack([]);
    setPanelOpen(false);
    setGameStarted(true);

    setChatMessages([
      {
        id: Date.now(),
        player: "System",
        text:
          gameMode === "ai"
            ? `Game started. You are ${finalSide === "w" ? "White" : "Black"}. Your opponent is VectorCheck.`
            : `Pass & Play started. Player 1 is ${finalSide === "w" ? "White" : "Black"}.`,
        system: true,
      },
    ]);
  };

  const makeTurn = (from, to, promotionPiece = "q") => {
    const label = notate(board, from, to, promotionPiece);

    setUndoStack((old) => [
      ...old,
      { board, turn, lastMove, enPassant, castling, history },
    ]);

    const result = applyMove(
      board,
      from,
      to,
      enPassant,
      castling,
      promotionPiece
    );

    if (!result) return;

    setBoard(result.board);
    setCastling(result.castling);
    setEnPassant(result.enPassant);
    setLastMove({ from, to });
    setHistory((old) => [...old, label]);
    setTime((current) => ({
      ...current,
      [turn]: current[turn] + timeControl.inc,
    }));
    setSelected(null);
    setPromotion(null);

    const nextTurn = turn === "w" ? "b" : "w";
const status = getGameStatus(
  result.board,
  nextTurn,
  result.enPassant,
  result.castling
);

if (status.state === "checkmate" || status.state === "stalemate") {
  setWinner(status.winner);
  setWinReason(status.reason);
  setDrawOffer(null);
} else {
  setTurn(nextTurn);
}
  };

  // VectorCheck: level 1 random, higher levels prefer captures and avoid hanging pieces
  const chooseAiMove = (moves) => {
    if (aiLevel <= 1) {
      return moves[Math.floor(Math.random() * moves.length)];
    }

    const noise = [0, 4, 2, 0.8, 0.2][aiLevel - 1];
    const riskWeight = aiLevel >= 4 ? 1 : aiLevel === 3 ? 0.5 : 0;

    let best = null;

    moves.forEach((move) => {
      const target = board[move.to];
      const gain = target ? PIECE_VALUE[target.type] || 0 : 0;
      let risk = 0;

      if (riskWeight) {
        const after = applyMove(board, move.from, move.to, enPassant, castling, "q");

        if (after) {
          Object.entries(after.board).forEach(([square, piece]) => {
            if (!piece || piece.color === turn) return;

            getMoves(after.board, square, after.enPassant, after.castling).forEach(
              (to) => {
                const victim = after.board[to];
                if (victim) risk = Math.max(risk, PIECE_VALUE[victim.type] || 0);
              }
            );
          });
        }
      }

      const score = gain - risk * riskWeight + Math.random() * noise;
      if (!best || score > best.score) best = { move, score };
    });

    return best.move;
  };

  // VectorCheck legal-move opponent
  useEffect(() => {
    if (
      !gameStarted ||
      gameMode !== "ai" ||
      turn === humanColor ||
      winner ||
      promotion ||
      drawOffer ||
      dialog
    ) {
      return undefined;
    }

    const timer = setTimeout(() => {
      const possibleMoves = [];

      Object.entries(board).forEach(([square, piece]) => {
        if (!piece || piece.color !== turn) return;

        const moves = getMoves(
          board,
          square,
          enPassant,
          castling
        );

        moves.forEach((target) => {
          possibleMoves.push({
            from: square,
            to: target,
          });
        });
      });

      if (possibleMoves.length === 0) {
        setWinner(humanColor);
        setWinReason("VectorCheck has no available moves");
        return;
      }

      const chosen = chooseAiMove(possibleMoves);

      const movingPiece = board[chosen.from];

      const isPromotion =
        movingPiece?.type === "p" &&
        (chosen.to[1] === "8" || chosen.to[1] === "1");

      const promotionPiece = isPromotion ? "q" : "q";

      const label = notate(
        board,
        chosen.from,
        chosen.to,
        promotionPiece
      );

      const result = applyMove(
        board,
        chosen.from,
        chosen.to,
        enPassant,
        castling,
        promotionPiece
      );

      if (!result) return;

      setBoard(result.board);
      setCastling(result.castling);
      setEnPassant(result.enPassant);
      setLastMove({
        from: chosen.from,
        to: chosen.to,
      });
      setHistory((old) => [...old, label]);
      setTime((current) => ({
        ...current,
        [turn]: current[turn] + timeControl.inc,
      }));

      const nextTurn = turn === "w" ? "b" : "w";
const status = getGameStatus(
  result.board,
  nextTurn,
  result.enPassant,
  result.castling
);

if (status.state === "checkmate" || status.state === "stalemate") {
  setWinner(status.winner);
  setWinReason(status.reason);
  setDrawOffer(null);
} else {
  setTurn(nextTurn);
}
    }, 900);

    return () => clearTimeout(timer);
  }, [
    gameStarted,
    gameMode,
    turn,
    humanColor,
    winner,
    promotion,
    drawOffer,
    dialog,
    board,
    enPassant,
    castling,
    aiLevel,
  ]);

  const handleSquareClick = (square) => {
    if (
      !gameStarted ||
      winner ||
      promotion ||
      dialog ||
      drawOffer ||
      aiThinking
    ) {
      return;
    }

    if (selected && targets.includes(square)) {
      const piece = board[selected];

      if (
        piece.type === "p" &&
        (square[1] === "8" || square[1] === "1")
      ) {
        setPromotion({ from: selected, to: square });
      } else {
        makeTurn(selected, square);
      }

      return;
    }

    setSelected(
      board[square]?.color === turn ? square : null
    );
  };

  const restart = () => {
    setUndoStack([]);
    setBoard(createInitialBoard());
    setTurn("w");
    setSelected(null);
    setLastMove(null);
    setEnPassant(null);
    setCastling(initialCastling());
    setWinner(null);
    setWinReason("");
    setPromotion(null);
    setHistory([]);
    setTime({ w: startSecs, b: startSecs });
    setElapsed(0);
    setResultHidden(false);
    setCopyState("");
    setDrawOffer(null);
    setDialog(null);
    setChatMessages([
      {
        id: Date.now(),
        player: "System",
        text: "New game started. Good luck!",
        system: true,
      },
    ]);
    setChatInput("");
    setActiveTab("moves");
  };

  const undoMove = () => {
    if (!undoStack.length || winner || aiThinking || promotion) return;

    const last = undoStack[undoStack.length - 1];

    setBoard(last.board);
    setTurn(last.turn);
    setLastMove(last.lastMove);
    setEnPassant(last.enPassant);
    setCastling(last.castling);
    setHistory(last.history);
    setUndoStack((old) => old.slice(0, -1));
    setSelected(null);
    setPromotion(null);
    setDrawOffer(null);
    addSystemMessage(`${PLAYERS[last.turn]} took back a move.`);
  };

  const confirmResign = () => {
    setWinner(turn === "w" ? "b" : "w");
    setWinReason(`${PLAYERS[turn]} resigned`);
    setDrawOffer(null);
    setDialog(null);
    addSystemMessage(`${PLAYERS[turn]} resigned.`);
  };

  const offerDraw = () => {
    if (winner || drawOffer || !gameStarted) return;

    setDrawOffer({ by: turn });
    setSelected(null);
    addSystemMessage(`${PLAYERS[turn]} offered a draw.`);
  };

  const respondToDraw = (accepted) => {
    if (!drawOffer) return;

    if (accepted) {
      setWinner("draw");
      setWinReason("Draw agreed");
      addSystemMessage("The game ended in a draw.");
    } else {
      addSystemMessage(`${PLAYERS[turn]} declined the draw offer.`);
    }

    setDrawOffer(null);
  };

  const sendMessage = (event) => {
    event.preventDefault();

    const message = chatInput.trim();
    if (!message || winner || !gameStarted) return;

    setChatMessages((old) => [
      ...old,
      {
        id: Date.now(),
        player: PLAYERS[turn],
        color: turn,
        text: message,
      },
    ]);

    setChatInput("");
  };

  const rows = [];

  for (let i = 0; i < history.length; i += 2) {
    rows.push({
      n: i / 2 + 1,
      w: history[i],
      b: history[i + 1],
    });
  }

  const flipped = autoFlip && humanColor === "b";
  const low = time[turn] <= 30;
  const gameOver = Boolean(winner);

  // SETUP SCREEN
  if (!gameStarted) {
    return (
      <ModeSetup
        title="Fog of War"
        icon={<FogIcon name="eye" />}
        background={background}
        accent="#6fe3d8"
        base="#0b1726"
        objective="Discover and outplay your opponent!"
        rules={[
          "Only the squares your pieces can see are revealed.",
          "Pieces outside visibility are hidden.",
          "Pawns see ahead, and diagonally only when they can capture.",
          "Checkmate wins the game.",
        ]}
        modes={[
          { id: "ai", label: "vs AI" },
          { id: "local", label: "Friend" },
        ]}
        mode={gameMode}
        onModeChange={setGameMode}
        aiName="VectorCheck"
        side={selectedSide}
        onSideChange={setSelectedSide}
        times={TIME_OPTIONS}
        timeId={timeId}
        onTimeChange={setTimeId}
        level={aiLevel}
        levelNames={AI_LEVELS}
        levelHint="Level 1 plays random moves. Level 5 grabs material and avoids hanging pieces."
        onLevelChange={setAiLevel}
        themes={BOARD_THEMES}
        themeId={boardTheme.id}
        onThemeChange={chooseTheme}
        onStart={() => startGame()}
        onBack={onBack}
      />
    );
  }

  // GAME SCREEN
  const leftColor = gameMode === "ai" ? humanColor : "w";
  const rightColor = leftColor === "w" ? "b" : "w";

  const resultTone =
    winner === "draw"
      ? "draw"
      : gameMode === "ai"
        ? winner === humanColor
          ? "win"
          : "loss"
        : "win";

  const resultTitle =
    winner === "draw"
      ? "Draw"
      : gameMode === "ai"
        ? winner === humanColor
          ? "You won"
          : "You lost"
        : `${PLAYERS[winner] || ""} wins`;

  const leftScore =
    winner === "draw" ? "½" : winner === leftColor ? "1" : "0";
  const rightScore =
    winner === "draw" ? "½" : winner === rightColor ? "1" : "0";

  const captureCount = history.filter((move) => move.includes("x")).length;

  const buildPgn = () => {
    const result =
      winner === "draw" ? "1/2-1/2" : winner === "w" ? "1-0" : winner === "b" ? "0-1" : "*";

    const head = [
      `[Event "Qelvaris Fog of War"]`,
      `[Date "${new Date().toISOString().slice(0, 10).replace(/-/g, ".")}"]`,
      `[White "${PLAYERS.w}"]`,
      `[Black "${PLAYERS.b}"]`,
      `[Result "${result}"]`,
      `[TimeControl "${timeControl.base ? `${timeControl.base}+${timeControl.inc}` : "-"}"]`,
    ].join("\n");

    const body = rows
      .map((row) => `${row.n}. ${row.w}${row.b ? ` ${row.b}` : ""}`)
      .join(" ");

    return `${head}\n\n${body} ${result}`;
  };

  const copyPgn = async () => {
    try {
      await navigator.clipboard.writeText(buildPgn());
      setCopyState("PGN copied");
    } catch {
      setCopyState("Could not copy");
    }
  };

  const rematch = () => {
    const nextSide = swapColors
      ? humanColor === "w"
        ? "b"
        : "w"
      : humanColor;

    startGame(nextSide);
  };

  const newGame = () => {
    setGameStarted(false);
    setWinner(null);
    setWinReason("");
    setDrawOffer(null);
    setDialog(null);
    setResultHidden(false);
    setSelectedSide("w");
  };

  const bottomColor = flipped ? "b" : "w";
  const colorName = (color) => (color === "w" ? "White" : "Black");

  const leaveMatch = () => {
    newGame();
    if (onBack) onBack();
  };

  const requestExit = () => {
    setSettingsOpen(false);
    if (gameOver) leaveMatch();
    else setDialog("leave");
  };

  const canUndo =
    undoStack.length > 0 && !gameOver && !aiThinking && !promotion;

  const openPanel = (tab) => {
    setActiveTab(tab);
    setPanelOpen(true);
    setSettingsOpen(false);
  };

  const renderPlayerCard = (color) => {
    const onMove = turn === color && !gameOver;
    const isAi = gameMode === "ai" && color !== humanColor;

    const name = isAi
      ? PLAYERS[color]
      : `${PLAYERS[color]} (${colorName(color)})`;

    const role = isAi
      ? `AI Level ${aiLevel}${aiThinking ? " · thinking…" : ""}`
      : gameMode === "ai"
        ? "Player"
        : "Pass & Play";

    return (
      <div className={`qa-player ${onMove ? "on-move" : ""}`}>
        <img
          className="qa-avatar"
          src={color === "w" ? pawnWhite : pawnBlack}
          alt=""
          draggable="false"
        />

        <div className="qa-player-meta">
          <strong>{name}</strong>
          <span>
            <i className="qa-dot" />
            {role}
          </span>
        </div>

        {onMove && (
          <span className="qa-crown">
            <FogIcon name="crown" />
          </span>
        )}

        <span className={`qa-clock ${time[color] <= 30 ? "low" : ""}`}>
          {fmtClock(time[color])}
        </span>
      </div>
    );
  };

  const renderBottomBar = (color) => {
    const onMove = turn === color && !gameOver;

    return (
      <div className={`qa-bottom-bar ${onMove ? "on-move" : ""}`}>
        <span className="qa-bottom-crest">
          <FogIcon name="crown" />
        </span>

        <div className="qa-player-meta">
          <strong>{PLAYERS[color]}</strong>
          <span>
            {colorName(color)}
            {aiThinking && turn === color ? " · thinking…" : ""}
          </span>
        </div>

        <span className={`qa-bottom-clock ${time[color] <= 30 ? "low" : ""}`}>
          <FogIcon name="timer" />
          {fmtClock(time[color])}
        </span>
      </div>
    );
  };

  const infoRows = [
    {
      key: "moves",
      icon: <FogIcon name="move" />,
      label: "Move Count",
      value: String(history.length),
      onClick: () => openPanel("moves"),
    },
    {
      key: "cycle",
      icon: <FogIcon name="cycle" />,
      label: "Cycle",
      value: String(Math.floor(history.length / 2) + 1),
    },
    {
      key: "ai",
      icon: <FogIcon name="bars" />,
      label: "AI Level",
      value: gameMode === "ai" ? `${aiLevel} • ${AI_LEVELS[aiLevel - 1]}` : "—",
    },
    {
      key: "time",
      icon: <FogIcon name="timer" />,
      label: "Time Control",
      value: timeControl.base ? timeControl.label : "No limit",
    },
  ];

  return (
    <main
      ref={rootRef}
      className="fog-page qa-page"
      style={themeVars}
    >
      <div className="qa-game">
      <header className="qa-header">
        <nav className="qa-crumbs" aria-label="Breadcrumb">
          <FogIcon name="gamepad" />
          <button type="button" onClick={requestExit}>
            PLAY
          </button>
          <span className="qa-slash">/</span>
          <strong>FOG OF WAR</strong>
        </nav>

        <div className="qa-mode-pill">
          <FogIcon name="eye" />
          Fog of War
        </div>

        <div className="qa-settings-wrap">
          <button
            type="button"
            className="qa-icon-btn"
            onClick={() => setSettingsOpen((value) => !value)}
            aria-label="Game settings"
            aria-expanded={settingsOpen}
          >
            <FogIcon name="gear" />
          </button>

          {settingsOpen && (
            <div className="qa-popover" role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={() => setAutoFlip((value) => !value)}
              >
                Auto flip board
                <span className={`state ${autoFlip ? "on" : ""}`}>
                  {autoFlip ? "On" : "Off"}
                </span>
              </button>

              <p className="qa-popover-title">Board theme</p>
              <ThemePicker value={boardTheme.id} onChange={chooseTheme} />


              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setSettingsOpen(false);
                  if (gameOver) restart();
                  else setDialog("restart");
                }}
              >
                Restart game
              </button>
            </div>
          )}
        </div>

        <button type="button" className="qa-exit" onClick={requestExit}>
          <FogIcon name="exit" />
          Exit
        </button>
      </header>

      <section className="qa-layout">
        <aside className="qa-left">
          {renderPlayerCard(leftColor)}
          {renderPlayerCard(rightColor)}

          <section className="qa-panel qa-visibility">
            <h3>Visibility Status</h3>

            <div className="qa-vis-body">
              <FogIcon name="eye" />
              <div>
                <strong>Hidden Pieces</strong>
                <span>( Fog Active)</span>
              </div>
            </div>

            <div className="qa-meter">
              <div style={{ width: `${(visible.size / 64) * 100}%` }} />
            </div>
            <p className="qa-vis-note">{visible.size} of 64 squares visible</p>
          </section>

          <div className="qa-actions">
            <button
              type="button"
              className="qa-action"
              onClick={() => setDialog("resign")}
              disabled={gameOver || aiThinking}
            >
              <FogIcon name="flag" />
              Resign
            </button>

            <button
              type="button"
              className="qa-action"
              onClick={offerDraw}
              disabled={gameOver || Boolean(drawOffer) || aiThinking}
            >
              <FogIcon name="handshake" />
              {drawOffer ? "Draw offered" : "Offer Draw"}
            </button>

            <button
              type="button"
              className="qa-action"
              onClick={undoMove}
              disabled={!canUndo}
            >
              <FogIcon name="undo" />
              Undo Move
            </button>

            <button
              type="button"
              className="qa-action"
              onClick={() => openPanel("chat")}
            >
              <FogIcon name="chat" />
              Chat
              {chatMessages.length > 1 && (
                <span className="qa-badge">{chatMessages.length - 1}</span>
              )}
            </button>

            {gameOver && resultHidden && (
              <button
                type="button"
                className="qa-action qa-action--result"
                onClick={() => setResultHidden(false)}
              >
                Show result
              </button>
            )}
          </div>

          {drawOffer && !gameOver && (
            <div className="qa-pending">
              Draw offer pending
              <button type="button" onClick={() => respondToDraw(false)}>
                Cancel offer
              </button>
            </div>
          )}
        </aside>

        <div className="qa-center">
              <div className="fog-board-wrapper qa-board">
                <Board
                  fen={fen}
                  flipped={flipped}
                  selected={selected}
                  targets={targets}
                  lastMove={lastMove}
                  onSquareClick={handleSquareClick}
                  fog
                  glow
                  visibleSquares={[...visible]}
                />

                {promotion && (
                  <div className="promo-overlay">
                    <div className="promo-box">
                      <span>Choose promotion piece</span>
                      <div className="promo-row">
                        {["q", "r", "b", "n"].map((piece) => (
                          <button
                            key={piece}
                            onClick={() =>
                              makeTurn(promotion.from, promotion.to, piece)
                            }
                          >
                            {PROMO_GLYPH[turn][piece]}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {drawOffer && !gameOver && (
                  <div className="fog-dialog-overlay">
                    <div className="fog-dialog-card">
                      <div className="fog-dialog-symbol">🤝</div>
                      <span className="fog-result-eyebrow">DRAW OFFER</span>
                      <h3>{PLAYERS[drawOffer.by]} offers a draw</h3>
                      <p>Do you want to end this match as a draw?</p>

                      <div className="fog-dialog-actions">
                        <button
                          className="fog-primary-button"
                          onClick={() => respondToDraw(true)}
                        >
                          Accept Draw
                        </button>
                        <button
                          className="fog-secondary-button"
                          onClick={() => respondToDraw(false)}
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {dialog === "resign" && !gameOver && (
                  <div className="fog-dialog-overlay">
                    <div className="fog-dialog-card">
                      <div className="fog-dialog-symbol">⚑</div>
                      <span className="fog-result-eyebrow">RESIGN GAME</span>
                      <h3>Are you sure?</h3>
                      <p>
                        {PLAYERS[turn]} will resign and the opponent will win.
                      </p>

                      <div className="fog-dialog-actions">
                        <button
                          className="fog-danger-button"
                          onClick={confirmResign}
                        >
                          Confirm Resign
                        </button>
                        <button
                          className="fog-secondary-button"
                          onClick={() => setDialog(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

          {renderBottomBar(bottomColor)}
        </div>

        <aside className="qa-right">
          <section className="qa-panel qa-objective">
            <h3>GAME OBJECTIVE</h3>
            <div className="qa-objective-body">
              <FogIcon name="eye" />
              <p>Discover and outplay your opponent!</p>
            </div>
          </section>

          <section className="qa-panel qa-info">
            <h3>GAME INFO</h3>
            {infoRows.map((row) =>
              row.onClick ? (
                <button
                  key={row.key}
                  type="button"
                  className="qa-info-row"
                  onClick={row.onClick}
                  title="Open move history"
                >
                  {row.icon}
                  <span>
                    <small>{row.label}</small>
                    <b>{row.value}</b>
                  </span>
                </button>
              ) : (
                <div key={row.key} className="qa-info-row">
                  {row.icon}
                  <div>
                    <small>{row.label}</small>
                    <b>{row.value}</b>
                  </div>
                </div>
              )
            )}
          </section>

          <section className="qa-panel qa-mode-card">
            <h3>GAME MODE</h3>
            <b>
              <FogIcon name="mask" />
              {gameMode === "ai" ? "Play vs AI" : "Pass & Play"}
            </b>
          </section>

          <section className="qa-panel">
            <h3>FOG RULES</h3>
            <div className="qa-rules-body">
              <FogIcon name="info" />
              <p>Pieces outside visibility are hidden.</p>
            </div>
          </section>
        </aside>
      </section>
      </div>

      {dialog === "leave" && !gameOver && (
        <div className="fog-dialog-overlay fog-dialog-overlay--page">
          <div className="fog-dialog-card">
            <div className="fog-dialog-symbol">⎋</div>
            <span className="fog-result-eyebrow">LEAVE MATCH</span>
            <h3>Leave this game?</h3>
            <p>Your current match will be lost.</p>

            <div className="fog-dialog-actions">
              <button className="fog-danger-button" onClick={leaveMatch}>
                Leave
              </button>

              <button
                className="fog-secondary-button"
                onClick={() => setDialog(null)}
              >
                Keep playing
              </button>
            </div>
          </div>
        </div>
      )}

      {panelOpen && (
        <>
          <div className="qa-scrim" onClick={() => setPanelOpen(false)} />

          <aside
            className="qa-drawer"
            role="dialog"
            aria-label="Moves and chat"
          >
            <div className="qa-drawer-head">
              <span>{activeTab === "moves" ? "Move history" : "Match chat"}</span>
              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                aria-label="Close panel"
              >
                ✕
              </button>
            </div>

            <div className="fog-panel-tabs">
              <button
                className={activeTab === "moves" ? "active" : ""}
                onClick={() => setActiveTab("moves")}
              >
                <Icon>
                  <path d="M8 6h13M8 12h13M8 18h13" />
                  <path d="M3 6h.01M3 12h.01M3 18h.01" />
                </Icon>
                Moves
              </button>

              <button
                className={activeTab === "chat" ? "active" : ""}
                onClick={() => setActiveTab("chat")}
              >
                <ChatIcon />
                Chat
                {chatMessages.length > 1 && (
                  <span className="fog-chat-count">
                    {chatMessages.length - 1}
                  </span>
                )}
              </button>
            </div>

            <div className="qa-drawer-body">
              {activeTab === "moves" ? (
                <>
                  <div className="fog-move-summary">
                    <span>MOVE HISTORY</span>
                    <span>{history.length} total</span>
                  </div>

                  <div className="moves-box" ref={movesRef}>
                    {rows.length === 0 && (
                      <div className="moves-empty">
                        <span>♟</span>
                        <strong>No moves yet</strong>
                        <small>Your moves will appear here.</small>
                      </div>
                    )}

                    {rows.map((row) => (
                      <div key={row.n} className="move-row">
                        <span className="move-no">{row.n}.</span>
                        <span className="move-w">{row.w}</span>
                        <span className="move-b">{row.b || "—"}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div className="fog-move-summary">
                    <span>MATCH CHAT</span>
                    <span>LOCAL</span>
                  </div>

                  <div className="fog-chat-messages" ref={chatRef}>
                    {chatMessages.map((message) => (
                      <div
                        key={message.id}
                        className={`fog-chat-message ${
                          message.system ? "system" : ""
                        }`}
                      >
                        {!message.system && (
                          <strong className={message.color}>
                            {message.player}
                          </strong>
                        )}
                        <p>{message.text}</p>
                      </div>
                    ))}
                  </div>

                  <form className="fog-chat-form" onSubmit={sendMessage}>
                    <input
                      value={chatInput}
                      onChange={(event) => setChatInput(event.target.value)}
                      placeholder={
                        gameOver ? "Game has ended" : "Write a message..."
                      }
                      maxLength={180}
                      disabled={gameOver}
                    />
                    <button
                      type="submit"
                      disabled={gameOver || !chatInput.trim()}
                      aria-label="Send message"
                    >
                      <Icon>
                        <path d="m22 2-7 20-4-9-9-4Z" />
                        <path d="M22 2 11 13" />
                      </Icon>
                    </button>
                  </form>
                </>
              )}
            </div>
          </aside>
        </>
      )}

      {gameOver && !resultHidden && (
        <div className="fog-dialog-overlay fog-dialog-overlay--page">
          <section className="fog-post-card" data-tone={resultTone} role="dialog" aria-label="Match result">
            <div className="fog-post-top">
              <span>
                {gameMode === "ai" ? `vs VectorCheck · Lv ${aiLevel}` : "Local match"} ·{" "}
                {timeControl.base ? timeControl.label : "No limit"}
              </span>

              <button
                type="button"
                className="fog-tool fog-tool--icon"
                onClick={() => setResultHidden(true)}
                aria-label="Close and view board"
                title="View board"
              >
                ✕
              </button>
            </div>

            <div className="fog-post-res">
              <h2>{resultTitle}</h2>
              <p>{winReason}</p>
            </div>

            <div className="fog-post-players">
              <div className="fog-post-pl">
                <span className={`fog-tile fog-tile--${leftColor}`}>♚</span>
                <div>
                  <b>{PLAYERS[leftColor]}</b>
                  <small>{leftColor === "w" ? "White" : "Black"}</small>
                </div>
              </div>

              <span className="fog-post-score">
                {leftScore} – {rightScore}
              </span>

              <div className="fog-post-pl fog-post-pl--r">
                <span className={`fog-tile fog-tile--${rightColor}`}>♚</span>
                <div>
                  <b>{PLAYERS[rightColor]}</b>
                  <small>{rightColor === "w" ? "White" : "Black"}</small>
                </div>
              </div>
            </div>

            <div className="fog-post-stats">
              <div>
                <b>{history.length}</b>
                <small>Moves</small>
              </div>
              <div>
                <b>{fmt(elapsed)}</b>
                <small>Time</small>
              </div>
              <div>
                <b>{captureCount}</b>
                <small>Captures</small>
              </div>
            </div>

            <div className="fog-post-actions">
              <button type="button" className="fog-primary-button" onClick={rematch}>
                Rematch
              </button>

              <label className="fog-swap">
                <input
                  type="checkbox"
                  checked={swapColors}
                  onChange={(event) => setSwapColors(event.target.checked)}
                />
                Swap colors
              </label>

              <div className="fog-post-grid">
                <button type="button" className="fog-secondary-button" onClick={newGame}>
                  New game
                </button>
                <button type="button" className="fog-secondary-button" onClick={copyPgn}>
                  Copy PGN
                </button>
                <button type="button" className="fog-secondary-button" onClick={() => setResultHidden(true)}>
                  View board
                </button>
                <button type="button" className="fog-secondary-button" onClick={onBack}>
                  Home
                </button>
              </div>
            </div>

            <p className="fog-status-text" role="status">{copyState}</p>
          </section>
        </div>
      )}

      {dialog === "restart" && !gameOver && (
        <div className="fog-dialog-overlay fog-dialog-overlay--page">
          <div className="fog-dialog-card">
            <div className="fog-dialog-symbol">↻</div>
            <span className="fog-result-eyebrow">RESTART MATCH</span>
            <h3>Start a new game?</h3>
            <p>Your current match and move history will be cleared.</p>

            <div className="fog-dialog-actions">
              <button className="fog-primary-button" onClick={restart}>
                Restart Game
              </button>

              <button
                className="fog-secondary-button"
                onClick={() => setDialog(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}