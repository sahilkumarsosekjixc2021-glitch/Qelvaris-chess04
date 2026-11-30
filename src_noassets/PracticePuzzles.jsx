import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import Board from "./Board";
import PageLoader, { usePageLoaderDelay } from "./PageLoader";
import "./PracticePuzzles.css";

// Build the puzzle's starting position from the supplied PGN.
function createPosition(game, initialPly, firstSolutionMove) {
  const chess = new Chess();

  chess.loadPgn(game.pgn);

  const headers = chess.header();
  const startingFen = headers.FEN || new Chess().fen();
  const moves = chess.history({ verbose: true });

  const offsets = [0, 1, -1];

  for (const offset of offsets) {
    const targetPly = initialPly + offset;

    if (targetPly < 0 || targetPly > moves.length) continue;

    try {
      const position = new Chess(startingFen);

      moves.slice(0, targetPly).forEach((move) => {
        position.move({
          from: move.from,
          to: move.to,
          promotion: move.promotion,
        });
      });

      const firstMove = position.moves({ verbose: true }).find(
        (move) => moveToUci(move) === firstSolutionMove
      );

      if (firstMove) return position;
    } catch (error) {
      console.warn("Ply position check failed:", offset, error);
    }
  }

  throw new Error(
    `Could not align puzzle position with first solution move: ${firstSolutionMove}`
  );
}

// Convert a chess move into UCI notation.
function moveToUci(move) {
  return `${move.from}${move.to}${move.promotion || ""}`;
}

// Apply a UCI move to a Chess instance.
function applyUci(chess, uci) {
  if (!uci || uci.length < 4) {
    throw new Error("Invalid puzzle move.");
  }

  const move = chess.move({
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    ...(uci[4] ? { promotion: uci[4] } : {}),
  });

  if (!move) {
    throw new Error(`Could not apply move: ${uci}`);
  }

  return move;
}

// Reconstruct a position for solution review.
function getSolutionPosition(startFen, solution, ply) {
  const chess = new Chess(startFen);

  for (let i = 0; i < ply; i += 1) {
    applyUci(chess, solution[i]);
  }

  return chess.fen();
}

const PROMOTION_PIECES = [
  { value: "q", label: "Queen", symbol: "♛" },
  { value: "r", label: "Rook", symbol: "♜" },
  { value: "b", label: "Bishop", symbol: "♝" },
  { value: "n", label: "Knight", symbol: "♞" },
];

/* Practice page pehli baar khulne par loader kam se kam itni der (ms) dikhega.
   Ye sirf pehle puzzle ke liye hai. "Next puzzle" par chhota board wala spinner hi chalega. */
const MIN_LOADER_MS = 1200;

export default function PracticePuzzles() {
  const minDone = usePageLoaderDelay(MIN_LOADER_MS);
  const [everLoaded, setEverLoaded] = useState(false);
  const [wrongMove, setWrongMove] = useState(false);

  const [fen, setFen] = useState("");
  const [initialFen, setInitialFen] = useState("");

  const [puzzle, setPuzzle] = useState(null);
  const [solution, setSolution] = useState([]);
  const [step, setStep] = useState(0);

  const [selected, setSelected] = useState(null);
  const [targets, setTargets] = useState([]);
  const [lastMove, setLastMove] = useState(null);

  const [message, setMessage] = useState("Loading puzzle...");
  const [status, setStatus] = useState("loading");

  const [hint, setHint] = useState(false);

  const [solutionMode, setSolutionMode] = useState(false);
  const [solutionIndex, setSolutionIndex] = useState(0);
  const [previewFen, setPreviewFen] = useState("");

  const [solved, setSolved] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [streak, setStreak] = useState(0);

  // Promotion selection state.
  const [pendingPromotion, setPendingPromotion] = useState(null);

  const wrongMoveTimer = useRef(null);

  function clearWrongMoveTimer() {
    if (wrongMoveTimer.current) {
      clearTimeout(wrongMoveTimer.current);
      wrongMoveTimer.current = null;
    }
  }

  function clearSelection() {
    setSelected(null);
    setTargets([]);
  }

  async function loadPuzzle() {
    clearWrongMoveTimer();
    setWrongMove(false);
    setPendingPromotion(null);

    setStatus("loading");
    setMessage("Finding your next challenge...");

    clearSelection();

    setFen("");
    setInitialFen("");
    setPuzzle(null);
    setSolution([]);
    setStep(0);
    setLastMove(null);

    setHint(false);
    setSolutionMode(false);
    setSolutionIndex(0);
    setPreviewFen("");

    try {
      const response = await fetch(
        "https://lichess.org/api/puzzle/next",
        {
          headers: {
            Accept: "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error(
          response.status === 429
            ? "Puzzle service is busy. Please try again shortly."
            : "Could not load the puzzle. Please try again."
        );
      }

      const data = await response.json();

      if (!data?.game?.pgn || !data?.puzzle?.solution?.length) {
        throw new Error("The puzzle data is incomplete. Try another puzzle.");
      }

      const position = createPosition(
        data.game,
        data.puzzle.initialPly,
        data.puzzle.solution[0]
      );

      const startingFen = position.fen();

      setPuzzle(data.puzzle);
      setFen(startingFen);
      setInitialFen(startingFen);
      setSolution(data.puzzle.solution);

      setStatus("playing");
      setMessage("Find the best move.");
      setEverLoaded(true);
    } catch (error) {
      setStatus("error");
      setMessage(error.message || "Something went wrong.");
      setEverLoaded(true);
    }
  }

  useEffect(() => {
    loadPuzzle();

    return () => {
      clearWrongMoveTimer();
    };
  }, []);

  function retryPuzzle() {
    if (!initialFen) return;

    clearWrongMoveTimer();
    setWrongMove(false);
    setPendingPromotion(null);

    setFen(initialFen);
    setStep(0);
    setLastMove(null);

    setHint(false);
    setSolutionMode(false);
    setSolutionIndex(0);
    setPreviewFen("");

    clearSelection();

    setStatus("playing");
    setMessage("Try again. Find the correct continuation.");
  }

  function showHint() {
    if (
      status !== "playing" ||
      !fen ||
      solutionMode ||
      wrongMove ||
      pendingPromotion
    ) return;

    const expectedMove = solution[step];

    if (!expectedMove) {
      setMessage("No further hint is available.");
      return;
    }

    setSelected(expectedMove.slice(0, 2));
    setTargets([expectedMove.slice(2, 4)]);

    setHint(true);
    setMessage("Hint: Check the highlighted piece and destination.");
  }

  function showSolution() {
    if (!initialFen || !solution.length || wrongMove) return;

    clearWrongMoveTimer();
    setWrongMove(false);
    setPendingPromotion(null);

    setSolutionMode(true);
    setHint(false);

    setSolutionIndex(0);
    setPreviewFen(initialFen);

    clearSelection();

    setStatus("revealed");
    setMessage("Explore the complete solution using the arrows.");
  }

  function navigateSolution(direction) {
    const nextIndex = Math.max(
      0,
      Math.min(solution.length, solutionIndex + direction)
    );

    try {
      const nextFen = getSolutionPosition(
        initialFen,
        solution,
        nextIndex
      );

      setSolutionIndex(nextIndex);
      setPreviewFen(nextFen);
    } catch (error) {
      console.error("Solution navigation error:", error);

      setMessage(
        `Solution error: ${error.message || "Unknown error"}`
      );
    }
  }

  // Execute a legal move after promotion has been selected if needed.
  function executeLegalMove(legalMove) {
    const originalFen = fen;
    const originalLastMove = lastMove;

    const attemptedUci = moveToUci(legalMove);
    const expectedUci = solution[step];

    try {
      const chess = new Chess(originalFen);

      const playedMove = chess.move({
        from: legalMove.from,
        to: legalMove.to,
        ...(legalMove.promotion
          ? { promotion: legalMove.promotion }
          : {}),
      });

      if (!playedMove) {
        throw new Error("This move could not be played.");
      }

      const movedFen = chess.fen();

      const attemptedLastMove = {
        from: playedMove.from,
        to: playedMove.to,
      };

      setFen(movedFen);
      setLastMove(attemptedLastMove);

      clearSelection();
      setHint(false);
      setPendingPromotion(null);

      // Check the selected move against the puzzle solution.
      if (attemptedUci !== expectedUci) {
        setWrong((value) => value + 1);
        setStreak(0);
        setWrongMove(true);
        setMessage("Not quite right! Your move will return.");

        clearWrongMoveTimer();

        wrongMoveTimer.current = setTimeout(() => {
          setFen(originalFen);
          setLastMove(originalLastMove);
          setWrongMove(false);
          setMessage("Try again. Find the correct move.");
          wrongMoveTimer.current = null;
        }, 700);

        return;
      }

      // Correct move: play the opponent's reply.
      let nextStep = step + 1;
      let finalMove = attemptedLastMove;

      if (nextStep < solution.length) {
        const reply = applyUci(chess, solution[nextStep]);

        finalMove = {
          from: reply.from,
          to: reply.to,
        };

        nextStep += 1;
      }

      setFen(chess.fen());
      setStep(nextStep);
      setLastMove(finalMove);

      if (nextStep >= solution.length) {
        setStatus("solved");
        setSolved((value) => value + 1);
        setStreak((value) => value + 1);
        setMessage("Excellent! Puzzle solved.");
      } else {
        setMessage("Correct move! Find the next move.");
      }
    } catch (error) {
      console.error("Puzzle move error:", error);

      setFen(originalFen);
      setLastMove(originalLastMove);
      setPendingPromotion(null);
      clearSelection();

      setMessage("Move could not be processed. Please retry.");
    }
  }

  // Called when the player chooses Queen, Rook, Bishop or Knight.
  function handlePromotionChoice(piece) {
    if (!pendingPromotion || !fen) return;

    const chess = new Chess(fen);

    const promotionMove = chess
      .moves({
        square: pendingPromotion.from,
        verbose: true,
      })
      .find(
        (move) =>
          move.to === pendingPromotion.to &&
          move.promotion === piece
      );

    if (!promotionMove) {
      setPendingPromotion(null);
      setMessage("That promotion is not legal. Try again.");
      return;
    }

    executeLegalMove(promotionMove);
  }

  function handleSquare(square) {
    if (
      status !== "playing" ||
      !fen ||
      solutionMode ||
      wrongMove ||
      pendingPromotion
    ) return;

    const chess = new Chess(fen);
    const clickedPiece = chess.get(square);

    if (selected) {
      const matchingMoves = chess
        .moves({
          square: selected,
          verbose: true,
        })
        .filter((move) => move.to === square);

      if (matchingMoves.length > 0) {
        // A pawn reaching the last rank has four promotion choices.
        const promotionMoves = matchingMoves.filter(
          (move) => move.promotion
        );

        if (promotionMoves.length > 0) {
          setPendingPromotion({
            from: selected,
            to: square,
            options: promotionMoves.map((move) => move.promotion),
          });

          setMessage("Choose the piece for promotion.");
          return;
        }

        executeLegalMove(matchingMoves[0]);
        return;
      }
    }

    // Select or switch to another piece of the side to move.
    if (clickedPiece && clickedPiece.color === chess.turn()) {
      const legalMoves = chess.moves({
        square,
        verbose: true,
      });

      setSelected(square);
      setTargets(legalMoves.map((move) => move.to));
      setHint(false);

      if (legalMoves.length === 0) {
        setMessage("This piece has no legal moves.");
      }

      return;
    }

    clearSelection();
  }

  const themes = puzzle?.themes || [];

  const toMove = initialFen.split(" ")[1] === "b" ? "b" : "w";
  const totalUser = Math.max(1, Math.ceil(solution.length / 2));
  const stepPct =
    status === "solved"
      ? 100
      : Math.min(100, Math.round((Math.ceil(step / 2) / totalUser) * 100));

  const displayFen = solutionMode ? previewFen : fen;

  const accuracy =
    solved + wrong > 0
      ? Math.round((solved / (solved + wrong)) * 100)
      : 0;

  const reviewMove =
    solutionMode && solutionIndex > 0
      ? solution[solutionIndex - 1]
      : null;

  const hintMove =
    hint && solution[step] ? solution[step] : null;

  const boardArrow = reviewMove || hintMove
    ? {
        from: (reviewMove || hintMove).slice(0, 2),
        to: (reviewMove || hintMove).slice(2, 4),
      }
    : null;

  if (!everLoaded || !minDone) {
    return (
      <PageLoader
        page="practice"
        title="Preparing your puzzles..."
        messages={[
          "Finding your next challenge",
          "Setting up the board",
          "Loading tactical themes",
        ]}
      />
    );
  }

  return (
    <section className="pp-page">
      <header className="pp-hero">
        <span className="pp-eyebrow">PRACTICE</span>
        <h1>Sharpen your tactics</h1>
        <p>One puzzle at a time. Find the best move, build a streak, and review the full line whenever you get stuck.</p>
      </header>

      <div className="pp-layout">
        <main className="pp-main-card">
          <div className="pp-board-header">
            <div>
              <span className="pp-label">
                CURRENT CHALLENGE
              </span>

              <h2>
                {puzzle
                  ? `Puzzle #${puzzle.id}`
                  : "Preparing puzzle"}
              </h2>
            </div>

            {puzzle && (
              <div className="pp-rating">
                ★ {puzzle.rating}
              </div>
            )}
          </div>

          {puzzle && (
            <div className="pp-strip">
              <span className={`pp-turn pp-turn--${toMove}`}>
                <i /> {toMove === "w" ? "White" : "Black"} to move
              </span>

              <div className="pp-steps" aria-label="Puzzle progress">
                <div className="pp-steps-bar">
                  <div style={{ width: `${stepPct}%` }} />
                </div>
                <small>{Math.min(Math.ceil(step / 2), totalUser)} / {totalUser} moves</small>
              </div>
            </div>
          )}

          <div className="pp-board-wrapper">
            {displayFen && (
              <Board
                fen={displayFen}
                flipped={initialFen.split(" ")[1] === "b"}
                selected={solutionMode ? null : selected}
                targets={
                  solutionMode || wrongMove || pendingPromotion
                    ? []
                    : targets
                }
                lastMove={solutionMode ? null : lastMove}
                arrow={boardArrow}
                onSquareClick={handleSquare}
              />
            )}

            {status === "loading" && (
              <div className="pp-overlay">
                <div className="pp-loader" />
                <span>Preparing your puzzle...</span>
              </div>
            )}

            {pendingPromotion && (
              <div className="pp-promo">
                <div className="pp-promo-box">
                  <div className="pp-promo-title">Promote your pawn</div>
                  <div className="pp-promo-sub">Choose your promotion piece</div>

                  <div className="pp-promo-grid">
                    {PROMOTION_PIECES.filter((piece) =>
                      pendingPromotion.options.includes(piece.value)
                    ).map((piece) => (
                      <button
                        key={piece.value}
                        type="button"
                        className="pp-promo-btn"
                        onClick={() => handlePromotionChoice(piece.value)}
                        aria-label={`Promote to ${piece.label}`}
                      >
                        <span>{piece.symbol}</span>
                        <small>{piece.label}</small>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {solutionMode && (
            <div className="pp-solution-navigation">
              <div className="pp-solution-heading">
                <div>
                  <span className="pp-label">
                    SOLUTION REVIEW
                  </span>

                  <strong>
                    {solutionIndex === 0
                      ? "Starting position"
                      : `Move ${solutionIndex} of ${solution.length}`}
                  </strong>
                </div>

                <span className="pp-move-counter">
                  {solutionIndex}/{solution.length}
                </span>
              </div>

              <div className="pp-solution-move">
                {reviewMove
                  ? `${reviewMove.slice(0, 2)} → ${reviewMove.slice(2, 4)}`
                  : "Review the starting position"}
              </div>

              <div className="pp-navigation-buttons">
                <button
                  className="pp-nav-arrow"
                  disabled={solutionIndex === 0}
                  onClick={() => navigateSolution(-1)}
                  aria-label="Previous solution move"
                >
                  ← Previous
                </button>

                <button
                  className="pp-nav-arrow"
                  disabled={solutionIndex === solution.length}
                  onClick={() => navigateSolution(1)}
                  aria-label="Next solution move"
                >
                  Next →
                </button>
              </div>
            </div>
          )}

          <div
            className={`pp-status pp-status-${status}`}
            role="status"
          >
            <span className="pp-status-dot" />
            <span>{message}</span>
          </div>

          <div className="pp-controls">
            {status === "playing" && (
              <>
                <button
                  className="pp-btn pp-btn-secondary"
                  onClick={showHint}
                  disabled={wrongMove || !!pendingPromotion}
                >
                  ✦ Hint
                </button>

                <button
                  className="pp-btn pp-btn-secondary"
                  onClick={retryPuzzle}
                  disabled={wrongMove}
                >
                  ↺ Retry
                </button>

                <button
                  className="pp-btn pp-btn-gold"
                  onClick={showSolution}
                  disabled={wrongMove}
                >
                  Show Solution
                </button>
              </>
            )}

            {status === "solved" && (
              <>
                <button
                  className="pp-btn pp-btn-secondary"
                  onClick={retryPuzzle}
                >
                  ↺ Play Again
                </button>

                <button
                  className="pp-btn pp-btn-gold"
                  onClick={loadPuzzle}
                >
                  Next Puzzle →
                </button>
              </>
            )}

            {status === "revealed" && (
              <>
                <button
                  className="pp-btn pp-btn-secondary"
                  onClick={retryPuzzle}
                >
                  ↺ Try Again
                </button>

                <button
                  className="pp-btn pp-btn-gold"
                  onClick={loadPuzzle}
                >
                  Next Puzzle →
                </button>
              </>
            )}

            {status === "error" && (
              <button
                className="pp-btn pp-btn-gold"
                onClick={loadPuzzle}
              >
                Try Again →
              </button>
            )}

            {status === "loading" && (
              <button
                className="pp-btn pp-btn-secondary"
                disabled
              >
                Loading...
              </button>
            )}
          </div>
        </main>

        <aside className="pp-sidebar">
          <section className="pp-panel">
            <span className="pp-label">
              TACTICAL THEMES
            </span>

            {themes.length > 0 ? (
              <div className="pp-tags">
                {themes.map((theme) => (
                  <span key={theme}>
                    {theme.replaceAll("-", " ")}
                  </span>
                ))}
              </div>
            ) : (
              <p className="pp-description">
                {status === "loading"
                  ? "Loading themes..."
                  : "No themes available."}
              </p>
            )}
          </section>

          <section className="pp-panel pp-performance">
            <span className="pp-label">
              SESSION PERFORMANCE
            </span>

            <div className="pp-performance-value">
              <div>
                <strong>{accuracy}%</strong>
                <span>Session success rate</span>
              </div>

              <span className="pp-performance-icon">◈</span>
            </div>

            <div className="pp-progress-track">
              <div style={{ width: `${accuracy}%` }} />
            </div>

            <div className="pp-performance-footer">
              <span>{solved} solved</span>
              <span>{wrong} wrong moves</span>
            </div>
          </section>

          <section className="pp-panel pp-session-stats">
            <div className="pp-stat">
              <span className="pp-stat-icon">♟</span>
              <div>
                <strong>{solved}</strong>
                <span>Solved</span>
              </div>
            </div>

            <div className="pp-stat">
              <span className="pp-stat-icon">↗</span>
              <div>
                <strong>{wrong}</strong>
                <span>Wrong moves</span>
              </div>
            </div>

            <div className="pp-stat">
              <span className="pp-stat-icon">⚡</span>
              <div>
                <strong>{streak}</strong>
                <span>Streak</span>
              </div>
            </div>

            <div className="pp-stat">
              <span className="pp-stat-icon">%</span>
              <div>
                <strong>{accuracy}%</strong>
                <span>Accuracy</span>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </section>
  );
}