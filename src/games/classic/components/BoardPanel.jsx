import Board from "../../../Board";
import { tx } from "../../../i18n/pages/play"; // QV-I18N
import { lit } from "../../../i18n/pages/today"; // QV-I18N
import Bar from "./PlayerBar";

/* Beech ka card: bot ki patti, board, tumhari patti, notes */
export default function BoardPanel({ g }) {
  const {
    botLabel,
    cfg,
    level,
    shownClocks,
    botColor,
    playing,
    turn,
    thinking,
    fen,
    userColor,
    lastMove,
    selected,
    boardTargets,
    myTurn,
    onSquare,
    startNote,
    botError,
  } = g;

  return (
    <section className="q-card pl-boardcard">
      <Bar
        name={tx("Bot · {name}", { name: lit(botLabel) })}
        sub={tx("Level {n}", { n: cfg?.level ?? level })}
        letter="B"
        tone="bot"
        clock={shownClocks[botColor]}
        active={playing && turn === botColor}
        thinking={thinking}
      />

      <div className="pl-board">
        <Board
          fen={fen}
          flipped={userColor === "b"}
          lastMove={lastMove}
          selected={selected}
          targets={boardTargets}
          onSquareClick={myTurn ? onSquare : null}
        />
      </div>

      <Bar
        name={tx("You")}
        sub={userColor === "w" ? tx("White") : tx("Black")}
        letter="Y"
        tone="you"
        clock={shownClocks[userColor]}
        active={playing && turn === userColor}
      />

      {startNote && <p className="pl-note">{startNote}</p>}

      {botError && (
        <p className="pl-note pl-note--warn" role="status">
          {botError}
        </p>
      )}
    </section>
  );
}
