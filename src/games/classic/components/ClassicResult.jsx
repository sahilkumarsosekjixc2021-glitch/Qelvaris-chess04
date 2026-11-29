import Board from "../../../Board";
import CIcon from "./ClassicIcons";

/* Game ke baad right column ka content: result + engine review + turning point */
export default function ClassicResult({ g, onBack }) {
  const { outcome, review } = g;
  const flipped = g.userColor === "b";
  const tone = !outcome ? "" : outcome.pending ? "wait" : outcome.done ? "good" : "bad";

  return (
    <aside className="cl-col cl-right">
      <section className={"cl-card cl-result " + tone}>
        <h3>RESULT</h3>
        <div className="cl-result-title">{outcome ? outcome.title : "Game over"}</div>
        <p>{outcome ? outcome.text : ""}</p>
      </section>

      <section className="cl-card">
        <h3>GAME REVIEW</h3>
        {review.state === "running" && (
          <>
            <div className="cl-rev-line"><span>Engine check</span><span>{review.done || 0} / {review.total || "…"}</span></div>
            <div className="cl-meter"><i style={{ width: (review.total ? (review.done / review.total) * 100 : 5) + "%" }} /></div>
          </>
        )}
        {review.state === "idle" && <p className="cl-muted">Starting the engine check…</p>}
        {review.state === "skipped" && <p className="cl-muted">This game was too short to be saved or reviewed.</p>}
        {review.state === "error" && <p className="cl-muted">The review could not run. You can still start a new mission.</p>}
        {review.state === "done" && (
          <>
            <div className="cl-rev-line"><span>Engine check</span><span className="cl-good">Done</span></div>
            <div className="cl-meter"><i style={{ width: "100%" }} /></div>
          </>
        )}
      </section>

      {review.state === "done" && (
        <section className="cl-card">
          <h3>TURNING POINT</h3>
          {review.tp ? (
            <div className="cl-tp">
              <div className="cl-tp-board">
                <Board fen={review.tp.fen} flipped={flipped} arrow={review.tp.arrow} showCoords={false} />
              </div>
              <div>
                <b>Move {review.tp.moveNumber} · {review.tp.cat}</b>
                {review.tp.better && <span className="cl-better">{review.tp.better}</span>}
                <p>{review.tp.text}</p>
              </div>
            </div>
          ) : (
            <p className="cl-muted">No big mistake found in this game. Nice and steady.</p>
          )}
          <p className="cl-added"><CIcon n="book" />{review.added ? `${review.added} position${review.added > 1 ? "s" : ""} added to Leak Lab.` : "Nothing new for Leak Lab."}</p>
        </section>
      )}

      <section className="cl-card cl-actions">
        <button type="button" onClick={g.openInReview} disabled={review.state !== "done"}><CIcon n="book" />Open in Review</button>
        <button type="button" onClick={g.reset}><CIcon n="bolt" />New mission</button>
        {onBack && <button type="button" onClick={onBack}><CIcon n="exit" />Game modes</button>}
      </section>
    </aside>
  );
}
