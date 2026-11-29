import { useEffect, useState } from "react";
import { loadReviewedGames } from "../../leaks";
import { dbAll, getSetting } from "../../storage";
import { buildWeeklyReport } from "./weeklyCore";
import "./weekly.css";

export default function WeeklyReport() {
  const [r, setR] = useState(undefined); // undefined = loading

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [records, training, days] = await Promise.all([
          loadReviewedGames(),
          dbAll("training"),
          getSetting("streak-days", []),
        ]);
        if (alive) setR(buildWeeklyReport({ records, training, streakDays: Array.isArray(days) ? days : [] }));
      } catch (e) {
        console.error("Weekly report failed:", e);
        if (alive) setR(null);
      }
    })();
    return () => { alive = false; };
  }, []);

  if (r === undefined) return null;
  if (r === null) return null; // never break Today because of this card

  const m = r.mistakes;
  let mistakeLine = "Review a game this week to see your trend.";
  let tone = "";
  if (m.perGame !== null && m.change !== null) {
    if (m.change > 0) { mistakeLine = `${m.change} fewer serious mistakes per game (${m.perGame} vs ${m.prevPerGame} last week)`; tone = "good"; }
    else if (m.change < 0) { mistakeLine = `${Math.abs(m.change)} more serious mistakes per game (${m.perGame} vs ${m.prevPerGame} last week)`; tone = "bad"; }
    else mistakeLine = `Same as last week: ${m.perGame} serious mistakes per game`;
  } else if (m.perGame !== null) {
    mistakeLine = `${m.perGame} serious mistakes per game. Review games next week too and we will compare.`;
  }

  return (
    <section className="qt-card wk-card" aria-label="Weekly improvement report">
      <span className="wk-eyebrow">Weekly improvement</span>
      <p className={`wk-main ${tone ? `is-${tone}` : ""}`}>{mistakeLine}</p>
      <dl className="wk-grid">
        <div>
          <dt>Most improved</dt>
          <dd>{r.improved ? `${r.improved.title} (${r.improved.before} → ${r.improved.now} per game)` : "Not enough games to compare yet"}</dd>
        </div>
        <div>
          <dt>Weakest remaining</dt>
          <dd>{r.weakest ? `${r.weakest.title} (${r.weakest.perGame} per game)` : "Nothing stands out"}</dd>
        </div>
        <div>
          <dt>Positions mastered</dt>
          <dd>{r.mastered}</dd>
        </div>
        <div>
          <dt>Training days</dt>
          <dd>{r.activeDays} of 7</dd>
        </div>
      </dl>
      <p className="wk-fine">Compares the last 7 days with the 7 before. Based on games you reviewed and positions you solved.</p>
    </section>
  );
}
