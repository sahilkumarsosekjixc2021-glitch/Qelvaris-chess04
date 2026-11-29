import Board from "../../../Board";
import { go } from "../../../lib/navigate";
import { tx } from "../../../i18n/pages/play"; // QV-I18N
import { lit } from "../../../i18n/pages/today"; // QV-I18N

/* Game ke baad: mission result, engine review ki progress, ek turning point, buttons */
export default function ResultPanel({ g }) {
  const {
    outcome,
    activeMission,
    userColor,
    stats,
    review,
    openInReview,
  } = g;

  return (
    <div className="pl-result">
      <h2
        className={`pl-result-title ${
          outcome.done
            ? "is-good"
            : outcome.pending
            ? ""
            : "is-bad"
        }`}
      >
        {lit(outcome.title)}
      </h2>

      <p className="pl-result-text">{lit(outcome.text)}</p>

      <div className="pl-rows">
        <div className="pl-row">
          <span>{tx("Result")}</span>
          <strong>
            {outcome.result === "1/2-1/2"
              ? tx("Draw")
              : (outcome.result === "1-0") ===
                (userColor === "w")
              ? tx("You won")
              : tx("You lost")}{" "}
            · {lit(outcome.reason)}
          </strong>
        </div>

        {activeMission && activeMission.id === "safe-hands" && (
          <div className="pl-row">
            <span>{tx("Free pieces lost")}</span>
            <strong
              className={stats.freeLost > 0 ? "is-bad" : ""}
            >
              {stats.freeLost}
            </strong>
          </div>
        )}
      </div>

      {review.state === "running" && (
        <div className="pl-progress" role="status">
          <span>
            {tx("Checking your game · {a} of {b}", { a: review.done, b: review.total })}
          </span>

          <div className="pl-progress-bar">
            <div
              style={{
                width: `${
                  review.total
                    ? (review.done / review.total) * 100
                    : 0
                }%`,
              }}
            />
          </div>
        </div>
      )}

      {review.state === "skipped" && (
        <p className="pl-hint">
          {tx("Games shorter than 5 moves each are not saved or reviewed.")}</p>
      )}

      {review.state === "error" && (
        <p className="pl-pause-msg is-warn">
          {tx("The engine could not review this game. It was not saved.")}</p>
      )}

      {review.state === "done" && (
        <>
          <span className="pl-label pl-label--gap">
            {tx("One turning point")}</span>

          {review.tp ? (
            <div className="pl-tp">
              <div className="pl-tp-board">
                <Board
                  fen={review.tp.fen}
                  flipped={userColor === "b"}
                  arrow={review.tp.arrow}
                  showCoords={false}
                />
              </div>

              <div>
                <strong>
                  {tx("Move {n} · You played {san}", { n: review.tp.moveNumber, san: review.tp.san })}
                </strong>

                {review.tp.better && (
                  <span className="pl-better">
                    {tx("Better: {m}", { m: review.tp.better })}
                  </span>
                )}

                <p>{review.tp.text}</p>
              </div>
            </div>
          ) : (
            <p className="pl-hint pl-hint--flush">
              {tx("No big mistake in this game. Nothing to fix here.")}</p>
          )}

          <p className="pl-added">
            {review.added > 0
              ? review.added === 1
                ? tx("1 position was added to Leak Lab.")
                : tx("{n} positions were added to Leak Lab.", { n: review.added })
              : tx("Nothing new for Leak Lab from this game.")}
          </p>

          <div className="pl-actions">
            <button
              className="pl-btn pl-btn--primary"
              onClick={openInReview}
            >
              {tx("Open in Review")}</button>

            <button
              className="pl-btn"
              onClick={() => go("Leak Lab")}
            >
              {tx("Leak Lab")}</button>
          </div>
        </>
      )}
    </div>
  );
}
