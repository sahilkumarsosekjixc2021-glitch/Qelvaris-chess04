import { tx } from "../../../i18n/pages/play"; // QV-I18N
import { lit } from "../../../i18n/pages/today"; // QV-I18N
import MissionLive from "./MissionLive";
import ResultPanel from "./ResultPanel";

/* Right card: upar mission ka naam + halat. Neeche game ke dauran MissionLive, game ke baad ResultPanel */
export default function MissionPanel({ g }) {
  const { activeMission, phase, outcome } = g;

  return (
    <aside className="q-card pl-info">
      <div className="pl-info-head">
        <span className="pl-label">
          {activeMission
            ? tx("Mission · {title}", { title: lit(activeMission.title) })
            : tx("Open play")}
        </span>

        <span className={`pl-state pl-state--${phase}`}>
          {phase === "setup"
            ? tx("Ready")
            : phase === "playing"
            ? tx("In progress")
            : tx("Finished")}
        </span>
      </div>

      {phase !== "over" && <MissionLive g={g} />}

      {phase === "over" && outcome && <ResultPanel g={g} />}
    </aside>
  );
}
