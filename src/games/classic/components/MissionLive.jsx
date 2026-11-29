import { tx } from "../../../i18n/pages/play"; // QV-I18N
import { lit } from "../../../i18n/pages/today"; // QV-I18N
import { CALM_SECONDS, MIN_MOVES } from "../missions";
import { mmss } from "../timeFormat";

/* Game chalte hue / shuru hone se pehle: mission ka goal aur uski live ginti */
export default function MissionLive({ g }) {
  const {
    activeMission,
    stats,
    playing,
    pausesLeft,
    safetyPause,
    myTurn,
    pauseView,
    clocks,
    userColor,
    shownClocks,
    phase,
  } = g;

  return (
    <>
      {activeMission ? (
        <p className="pl-goal-big">{lit(activeMission.goal)}</p>
      ) : (
        <p className="pl-goal-big">
          {tx("A normal game against the bot.")}</p>
      )}

      {activeMission && activeMission.id === "safe-hands" && (
        <>
          <div className="pl-rows">
            <div className="pl-row">
              <span>{tx("Free pieces lost")}</span>
              <strong className={stats.freeLost > 0 ? "is-bad" : ""}>
                {stats.freeLost}
              </strong>
            </div>

            <div className="pl-row">
              <span>{tx("Move")}</span>
              <strong>
                {tx("{a} of {b} minimum", { a: stats.userMoves, b: MIN_MOVES })}
              </strong>
            </div>

            <div className="pl-row">
              <span>{tx("Safety pauses left")}</span>
              <strong>
                {playing ? pausesLeft : activeMission.pauses}
              </strong>
            </div>
          </div>

          <button
            className="pl-pause"
            onClick={safetyPause}
            disabled={!playing || pausesLeft <= 0 || !myTurn}
          >
            {tx("Safety pause")}</button>

          {pauseView ? (
            <p
              className={`pl-pause-msg ${
                pauseView.squares.length ? "is-warn" : "is-good"
              }`}
              role="status"
            >
              {pauseView.text}
            </p>
          ) : (
            <p className="pl-hint">
              {tx("Shows whether any of your pieces can be taken for free. Each use costs one pause, so it teaches checking rather than leaning on it.")}</p>
          )}
        </>
      )}

      {activeMission && activeMission.id === "clock-calm" && (
        <div className="pl-rows">
          <div className="pl-row">
            <span>{tx("Your clock")}</span>
            <strong
              className={
                playing && clocks[userColor] < CALM_SECONDS
                  ? "is-bad"
                  : ""
              }
            >
              {mmss(shownClocks[userColor])}
            </strong>
          </div>

          <div className="pl-row">
            <span>{tx("Move")}</span>
            <strong>
              {stats.userMoves} of {MIN_MOVES}
            </strong>
          </div>

          <div className="pl-row">
            <span>
              {stats.clockAt25 === null
                ? tx("Needed at move 25")
                : tx("Clock at move 25")}
            </span>

            <strong
              className={
                stats.clockAt25 !== null &&
                stats.clockAt25 < CALM_SECONDS
                  ? "is-bad"
                  : ""
              }
            >
              {stats.clockAt25 === null
                ? tx("3:00 or more")
                : mmss(stats.clockAt25)}
            </strong>
          </div>
        </div>
      )}

      {activeMission && activeMission.id === "convert-win" && (
        <div className="pl-rows">
          <div className="pl-row">
            <span>{tx("Your side")}</span>
            <strong>
              {playing || phase === "over"
                ? userColor === "w"
                  ? tx("White")
                  : tx("Black")
                : tx("Set at start")}
            </strong>
          </div>

          <div className="pl-row">
            <span>{tx("Move")}</span>
            <strong>{stats.userMoves}</strong>
          </div>

          <div className="pl-row">
            <span>{tx("Needed")}</span>
            <strong>{tx("A win")}</strong>
          </div>
        </div>
      )}

      {activeMission && activeMission.id === "clean-game" && (
        <div className="pl-rows">
          <div className="pl-row">
            <span>{tx("Move")}</span>
            <strong>{stats.userMoves}</strong>
          </div>

          <div className="pl-row">
            <span>{tx("Checked after the game")}</span>
            <strong>{tx("No mistakes or blunders")}</strong>
          </div>
        </div>
      )}

      <span className="pl-label pl-label--gap">
        {tx("When the game ends")}</span>

      <p className="pl-hint pl-hint--flush">
        {tx("You get a mission result, one turning point, and any mistake is added to Leak Lab automatically.")}</p>

      <p className="pl-fine">
        {tx("Safety pause is off in open play, so ordinary games still feel like real games.")}</p>
    </>
  );
}
