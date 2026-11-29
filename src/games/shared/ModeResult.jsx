// After-game screen + celebration, shared by every game mode.
// Attach guide: shared/README.md
import { useEffect, useMemo, useRef, useState } from "react";
import pawnWhite from "./assets/pawn-w.webp";
import pawnBlack from "./assets/pawn-b.webp";
import "./ModeResult.css";

const FILES = "abcdefgh";
const GLYPHS = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
const TEXT_STYLE = "︎"; // stops phones drawing the pawn as an emoji
const START_FEN = "8/8/8/8/8/8/8/8";

/**
 * Remembers the board after every step, so the result screen can replay the game.
 * Call it on every render, ABOVE any early return.
 *   fen   - current position
 *   count - number of entries in your move list (undo / restart shrink it)
 */
export function usePositionLog(fen, count) {
  const ref = useRef([]);
  const log = ref.current.slice(0, count + 1);
  log[count] = fen;
  ref.current = log;
  return log;
}

function readFen(fen) {
  const pieces = {};
  String(fen || START_FEN)
    .split(" ")[0]
    .split("/")
    .forEach((row, y) => {
      let x = 0;
      for (const char of row) {
        if (/\d/.test(char)) x += Number(char);
        else {
          pieces[`${FILES[x]}${8 - y}`] = char;
          x += 1;
        }
      }
    });
  return pieces;
}

function FinalBoard({ fen, previousFen, flipped, loser, marked }) {
  const pieces = readFen(fen);
  const before = previousFen ? readFen(previousFen) : null;
  const order = [0, 1, 2, 3, 4, 5, 6, 7];
  const ranks = flipped ? order.map((i) => i + 1) : order.map((i) => 8 - i);
  const files = flipped ? order.map((i) => 7 - i) : order;
  const loserKing = loser === "w" ? "K" : loser === "b" ? "k" : null;

  return (
    <div className="mr-board" role="img" aria-label="Board position">
      {ranks.map((rank) =>
        files.map((file) => {
          const square = `${FILES[file]}${rank}`;
          const piece = pieces[square];
          const changed = before && before[square] !== piece;
          const classes = [
            "mr-sq",
            (file + rank) % 2 ? "is-dark" : "is-light",
            changed ? (piece ? "is-to" : "is-from") : "",
            piece && piece === loserKing ? "is-mated" : "",
            piece && marked.includes(square) ? "is-marked" : "",
          ];

          return (
            <div key={square} className={classes.filter(Boolean).join(" ")}>
              {piece && (
                <span className={piece === piece.toUpperCase() ? "is-white" : "is-black"}>
                  {GLYPHS[piece.toLowerCase()]}
                  {TEXT_STYLE}
                </span>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}

// Small fixed "random" generator so particles don't jump on re-render.
const noise = (i, salt) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function Celebration({ effect, outcome }) {
  const full = effect === "echo" ? 22 : 120;
  const count = outcome === "win" ? full : Math.round(full / 3.5);
  const particles = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        "--x": `${noise(i, 1) * 100}%`,
        "--size": `${6 + noise(i, 2) * 8}px`,
        "--delay": `${noise(i, 3) * (effect === "bubbles" ? 2.2 : 2.6)}s`,
        "--time": `${3 + noise(i, 4) * 2.6}s`,
        "--drift": `${(noise(i, 5) - 0.5) * 180}px`,
        "--spin": `${(noise(i, 6) - 0.5) * 1080}deg`,
        "--y": `${noise(i, 7) * 100}%`,
      })),
    [count, effect]
  );

  return (
    <div className={`mr-fx mr-fx--${effect} mr-fx--${outcome}`} aria-hidden="true">
      {particles.map((style, i) => (
        <i key={i} style={style} />
      ))}
      {outcome === "win" && effect === "confetti" && (
        <>
          <b className="mr-mist mr-mist--left" />
          <b className="mr-mist mr-mist--right" />
        </>
      )}
      {outcome === "win" && effect === "pixels" && <b className="mr-scan" />}
    </div>
  );
}

// Turns the flat move list into numbered rows; events (glitch etc.) get their own row.
function toRows(moves) {
  const rows = [];
  let open = null;
  let number = 0;

  moves.forEach((move, index) => {
    const item = typeof move === "string" ? { text: move } : move;
    const step = index + 1;

    if (item.event) {
      rows.push({ event: { text: item.text, step } });
      return;
    }

    if (open) {
      open.cells.push({ text: item.text, step });
      open = null;
    } else {
      number += 1;
      open = { number, cells: [{ text: item.text, step }] };
      rows.push(open);
    }
  });

  return rows;
}

export default function ModeResult({
  // look
  title,
  accent = "#6fe3d8",
  base = "#0b1726",
  background,
  effect = "confetti", // "confetti" | "bubbles" | "pixels" | "echo" | "none"
  boardColors,
  calm = false,
  // result
  winner, // "w" | "b" | "draw"
  you = null, // your colour against AI, null for two players
  reason,
  tagline,
  players, // { w: "name", b: "name" }
  playerNotes, // { w: "Level 3" }
  stats = [], // [["Moves", 41], ...]
  details,
  // board + replay
  positions = [],
  moves = [],
  flipped = false,
  marked = [],
  markedNote,
  // buttons
  onRematch,
  onNewGame,
  onClose,
  onExit,
  onCopy,
  copyLabel = "Copy PGN",
  copyNote,
  swapColors,
  onSwapColorsChange,
}) {
  const last = Math.max(0, positions.length - 1);
  const [picked, setPicked] = useState(null); // null = final position
  const step = picked === null ? last : Math.min(picked, last);
  const isFinal = step === last;

  const rootRef = useRef(null);
  const rematchRef = useRef(null);

  const goTo = (next) => {
    const clamped = Math.max(0, Math.min(last, next));
    setPicked(clamped === last ? null : clamped);
  };

  useEffect(() => {
    rematchRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      // the page can stay mounted while hidden behind another screen
      if (!rootRef.current?.offsetWidth) return;
      if (event.key === "Escape") onClose?.();
      if (event.key === "ArrowLeft") goTo(step - 1);
      if (event.key === "ArrowRight") goTo(step + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const outcome =
    winner === "draw" ? "draw" : you && winner !== you ? "loss" : "win";
  const heading = { win: "VICTORY", loss: "DEFEAT", draw: "DRAW" }[outcome];
  const subtitle = [
    !you && outcome === "win" ? `${players?.[winner]} wins` : null,
    reason,
    outcome === "win" ? tagline : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const first = you || "w";
  const seats = [first, first === "w" ? "b" : "w"];

  const rows = toRows(moves);
  const current = rows.findIndex(
    (row) =>
      row.event?.step === step || row.cells?.some((cell) => cell.step === step)
  );
  const end = Math.min(rows.length, Math.max(current + 1, 5));
  const shownRows = rows.slice(Math.max(0, end - 5), end);

  const loser = winner === "draw" ? null : winner === "w" ? "b" : "w";
  const showMarks = isFinal && marked.length > 0;

  const style = {
    "--acc": accent,
    "--base": base,
    "--light": boardColors?.light || "#b9c0b4",
    "--dark": boardColors?.dark || "#35453c",
    ...(background ? { "--bg": `url("${background}")` } : null),
  };

  const moveCell = (cell) => (
    <button
      type="button"
      key={cell.step}
      className={cell.step === step ? "is-current" : ""}
      onClick={() => goTo(cell.step)}
      disabled={cell.step > last}
    >
      {cell.text}
    </button>
  );

  return (
    <div
      ref={rootRef}
      className={`mr-root mr-root--${outcome}${calm ? " mr-calm" : ""} mr-root--${effect}`}
      style={style}
      role="dialog"
      aria-modal="true"
      aria-label={`${title} result: ${heading}`}
    >
      {!calm && effect !== "none" && outcome !== "loss" && (
        <Celebration effect={effect} outcome={outcome} />
      )}

      <div className="mr-stage">
        <div className="mr-crumb">
          PLAY <span>/</span> <strong>{title}</strong>
          {details && <small>{details}</small>}
        </div>

        {onExit && (
          <button type="button" className="mr-exit" onClick={onExit}>
            Exit
          </button>
        )}

        <header className="mr-banner">
          <span className="mr-crown" aria-hidden="true">
            {outcome === "win" ? "♛" : outcome === "draw" ? "½" : "♚"}
            {TEXT_STYLE}
          </span>
          <h2>{heading}</h2>
          <p>{subtitle}</p>
        </header>

        <div className="mr-center">
          <div className="mr-board-wrap">
            <FinalBoard
              fen={positions[step]}
              previousFen={positions[step - 1]}
              flipped={flipped}
              loser={isFinal ? loser : null}
              marked={showMarks ? marked : []}
            />
            {!calm && outcome === "win" && (effect === "bubbles" || effect === "echo") && isFinal && (
              <Rings fen={positions[step]} loser={loser} flipped={flipped} />
            )}
          </div>

          <p className="mr-note">{showMarks ? markedNote : ""}</p>

          <nav className="mr-replay" aria-label="Review game">
            <button type="button" onClick={() => goTo(step - 1)} disabled={step === 0}>
              ◀ Review
            </button>
            <span aria-live="polite">
              {isFinal ? "Final position" : step === 0 ? "Start" : `Move ${step} / ${last}`}
            </span>
            <button type="button" onClick={() => goTo(step + 1)} disabled={isFinal}>
              Next ▶
            </button>
          </nav>
        </div>

        <div className="mr-side mr-side--left">
          <section className="mr-panel mr-players">
            <h3>Match Result</h3>
            {seats.map((color) => (
              <div key={color} className={`mr-player${winner === color ? " is-winner" : ""}`}>
                <img src={color === "w" ? pawnWhite : pawnBlack} alt="" />
                <div>
                  <b>{players?.[color]}</b>
                  <small>
                    {[
                      color === "w" ? "White" : "Black",
                      winner === color ? "Winner" : playerNotes?.[color],
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </div>
                <em>{winner === "draw" ? "½" : winner === color ? "1" : "0"}</em>
              </div>
            ))}
          </section>

          {rows.length > 0 && (
            <section className="mr-panel mr-moves">
              <h3>Last Moves</h3>
              {shownRows.map((row) =>
                row.event ? (
                  <div className="mr-row mr-row--event" key={`e${row.event.step}`}>
                    {moveCell(row.event)}
                  </div>
                ) : (
                  <div className="mr-row" key={row.cells[0].step}>
                    <span>{row.number}.</span>
                    {row.cells.map(moveCell)}
                  </div>
                )
              )}
            </section>
          )}
        </div>

        <div className="mr-side mr-side--right">
          {stats.length > 0 && (
            <section className="mr-panel mr-stats">
              <h3>Match Stats</h3>
              <dl>
                {stats.map(([label, value]) => (
                  <div key={label}>
                    <dd>{value}</dd>
                    <dt>{label}</dt>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <div className="mr-actions">
            {onRematch && (
              <button ref={rematchRef} type="button" className="mr-rematch" onClick={onRematch}>
                Rematch ⟳
              </button>
            )}

            {onSwapColorsChange && (
              <label className="mr-swap">
                <input
                  type="checkbox"
                  checked={swapColors}
                  onChange={(event) => onSwapColorsChange(event.target.checked)}
                />
                Swap colors
              </label>
            )}

            {onNewGame && (
              <button type="button" onClick={onNewGame}>
                New game
              </button>
            )}
            {onCopy && (
              <button type="button" onClick={onCopy}>
                {copyNote || copyLabel}
              </button>
            )}
            {onClose && (
              <button type="button" onClick={onClose}>
                View board
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Rings spreading from the losing king.
function Rings({ fen, loser, flipped }) {
  const king = loser === "w" ? "K" : "k";
  const square = Object.entries(readFen(fen)).find(([, piece]) => piece === king)?.[0];
  if (!square) return null;

  const file = FILES.indexOf(square[0]);
  const rank = Number(square[1]);
  const x = ((flipped ? 7 - file : file) + 0.5) * 12.5;
  const y = ((flipped ? rank - 1 : 8 - rank) + 0.5) * 12.5;

  return (
    <div className="mr-rings" style={{ left: `${x}%`, top: `${y}%` }} aria-hidden="true">
      <i />
      <i />
      <i />
    </div>
  );
}
