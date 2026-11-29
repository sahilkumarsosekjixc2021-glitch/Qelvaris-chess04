import CoachWhisper from "../../../features/whisper/CoachWhisper"; // QV-WHISPER
import { tx } from "../../../i18n/pages/play"; // QV-I18N
import { lit } from "../../../i18n/pages/today"; // QV-I18N
import { LEVELS, PERSONALITIES } from "../bot";
import { MISSIONS, TIME_CHOICES } from "../missions";

/* Left card: mission, bot ka swabhaav, strength, time, Start / Resign / New game */
export default function ChoosePanel({ g }) {
  const {
    locked,
    missionId,
    setMissionId,
    recommended,
    personality,
    setPersonality,
    personalityInfo,
    level,
    setLevel,
    minutes,
    setMinutes,
    phase,
    start,
    starting,
    mission,
    playing,
    resign,
    fen,
    myTurn,
    reset,
  } = g;

  return (
    <section className="q-card pl-choose">
      <span className="pl-label">{tx("Choose a mission")}</span>

      <div className={`pl-missions ${locked ? "is-locked" : ""}`}>
        {MISSIONS.map((m) => (
          <button
            key={m.id}
            className={`pl-mission ${
              missionId === m.id ? "is-on" : ""
            }`}
            onClick={() => setMissionId(m.id)}
            disabled={locked}
            aria-pressed={missionId === m.id}
          >
            <div className="pl-mission-top">
              <strong>{m.title}</strong>

              {recommended && recommended.id === m.id && (
                <span className="pl-rec">{tx("For your top leak")}</span>
              )}
            </div>

            <span className="pl-goal">{lit(m.goal)}</span>
            <span className="pl-tag">{lit(m.tag)}</span>
          </button>
        ))}

        <button
          className={`pl-mission pl-mission--open ${
            missionId === "open" ? "is-on" : ""
          }`}
          onClick={() => setMissionId("open")}
          disabled={locked}
          aria-pressed={missionId === "open"}
        >
          <div className="pl-mission-top">
            <strong>{tx("Open play")}</strong>
          </div>

          <span className="pl-goal">
            {tx("An ordinary game. No goal, no safety pause.")}</span>
        </button>
      </div>

      <span className="pl-label">{tx("Bot personality")}</span>

      <div className="pl-chips" role="radiogroup" aria-label={tx("Bot personality")}>
        {PERSONALITIES.map((p) => (
          <button
            key={p.id}
            role="radio"
            aria-checked={personality === p.id}
            className={`pl-chip ${
              personality === p.id ? "is-on" : ""
            }`}
            onClick={() => setPersonality(p.id)}
            disabled={locked}
          >
            {lit(p.label)}
          </button>
        ))}
      </div>

      <p className="pl-hint">{lit(personalityInfo.text)}</p>

      <span className="pl-label">{tx("Strength")}</span>

      <div className="pl-levels" role="radiogroup" aria-label={tx("Strength")}>
        {LEVELS.map((_, i) => (
          <button
            key={i}
            role="radio"
            aria-checked={level === i + 1}
            className={`pl-level ${
              level === i + 1 ? "is-on" : ""
            }`}
            onClick={() => setLevel(i + 1)}
            disabled={locked}
          >
            {i + 1}
          </button>
        ))}
      </div>

      <span className="pl-label">{tx("Time each")}</span>

      <div className="pl-chips" role="radiogroup" aria-label={tx("Time each")}>
        {TIME_CHOICES.map((m) => (
          <button
            key={m}
            role="radio"
            aria-checked={minutes === m}
            className={`pl-chip ${
              minutes === m ? "is-on" : ""
            }`}
            onClick={() => setMinutes(m)}
            disabled={locked}
          >
            {tx("{m} min", { m })}
          </button>
        ))}
      </div>

      {phase === "setup" && (
        <button
          className="pl-start"
          onClick={start}
          disabled={starting}
        >
          {mission ? tx("Start mission") : tx("Start game")}
        </button>
      )}

      {playing && (
        <button
          className="pl-start pl-start--resign"
          onClick={resign}
        >
          {tx("Resign")}</button>
      )}

      {playing && <CoachWhisper fen={fen} myTurn={myTurn} />}

      {phase === "over" && (
        <button className="pl-start" onClick={reset}>
          {tx("New game")}</button>
      )}
    </section>
  );
}
