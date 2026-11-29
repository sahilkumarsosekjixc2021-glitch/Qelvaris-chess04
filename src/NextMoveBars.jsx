import { useState } from "react";
import { useNextMoves } from "./useNextMoves";
import { formatGames, playableUci } from "./nextMovesCore";

const MESSAGES = {
  "not-available": "Move stats are not available right now.",
  "not-configured": "Move stats are not set up yet.",
  "rate-limited": "Too many requests. Try again in a minute.",
  offline: "Could not load move stats. Check your connection.",
};

const DBS = [
  { id: "lichess", label: "Players", hint: "Lichess players of all ratings" },
  { id: "masters", label: "Masters", hint: "Over-the-board games of strong players" },
];

/*
  Engine card ke andar: is position me top 3 next moves.
  Har bar = ek move: kitne % players ne khela, aur uske baad win / draw / loss (move karne wale side ke liye).
  Bar dabane par wo move board pe chal jaata hai.
*/
export default function NextMoveBars({ fen, onPlay }) {
  const [db, setDb] = useState("lichess");
  const { status, data, error } = useNextMoves(fen, { db });

  const moves = data?.moves || [];
  const loading = status === "loading";

  return (
    <div className={`an-next ${loading ? "is-loading" : ""}`}>
      <div className="an-next-head">
        <span className="an-next-title">What players played here</span>
        <div className="an-next-db" role="group" aria-label="Which games to use">
          {DBS.map((item) => (
            <button
              key={item.id}
              type="button"
              title={item.hint}
              className={db === item.id ? "is-on" : ""}
              aria-pressed={db === item.id}
              onClick={() => setDb(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {status === "error" && (
        <p className="an-next-msg is-error" role="status">
          {MESSAGES[error] || "Move stats could not be loaded."}
        </p>
      )}

      {status === "empty" && (
        <p className="an-next-msg" role="status">
          No games reached this position yet, so there are no stats for it.
        </p>
      )}

      {status !== "error" && status !== "empty" && !moves.length && (
        <ul className="an-next-list" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="an-nm-skel" />
          ))}
        </ul>
      )}

      {moves.length > 0 && status !== "error" && status !== "empty" && (
        <>
          <ul className="an-next-list" key={`${db}|${fen}`}>
            {moves.map((m) => (
              <li key={m.uci}>
                <button
                  type="button"
                  className="an-nm-btn"
                  onClick={() => onPlay?.(playableUci(m, data.turn))}
                  aria-label={`Play ${m.san}. ${m.share}% of games. Win ${m.win}%, draw ${m.draw}%, loss ${m.loss}%.`}
                >
                  <span className="an-nm-top">
                    <b className="an-nm-san">{m.san}</b>
                    <span className="an-nm-pop">
                      {m.share}% of games
                      <i>{formatGames(m.games)}</i>
                    </span>
                  </span>
                  <span className="an-wdl" aria-hidden="true">
                    {m.win > 0 && (
                      <span className="is-win" style={{ width: `${m.win}%` }} title={`Win ${m.win}%`}>
                        {m.win >= 12 ? `${m.win}%` : ""}
                      </span>
                    )}
                    {m.draw > 0 && (
                      <span className="is-draw" style={{ width: `${m.draw}%` }} title={`Draw ${m.draw}%`}>
                        {m.draw >= 12 ? `${m.draw}%` : ""}
                      </span>
                    )}
                    {m.loss > 0 && (
                      <span className="is-loss" style={{ width: `${m.loss}%` }} title={`Loss ${m.loss}%`}>
                        {m.loss >= 12 ? `${m.loss}%` : ""}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <p className="an-next-foot">
            <span><i className="is-win" />Win</span>
            <span><i className="is-draw" />Draw</span>
            <span><i className="is-loss" />Loss</span>
            <em>for the side that moves, from {formatGames(data.total)} games</em>
          </p>
        </>
      )}
    </div>
  );
}
