import { useEffect, useMemo, useState } from "react";
import { getMiddlegames } from "./middlegameBuild";
import { loadProgress } from "./lessonStorage";
import "./LabDashboard.css";
import "./LabPages.css";

// Progress page: sirf asli lesson data se (completion ring, first-try score, next up, recent lessons, opening-wise cards).

const ROW_LIMIT = 12;
const ROW_FILTERS = [
  ["all", "All"],
  ["started", "Started"],
  ["new", "Not started"],
];

export default function LabProgress({ repertoireCount = 0, onLearn, onOpenLab }) {
  const all = getMiddlegames().list;
  const [progress, setProgress] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let alive = true;
    loadProgress().then((p) => alive && setProgress(p));
    return () => {
      alive = false;
    };
  }, []);

  const view = useMemo(() => {
    if (!progress) return null;
    const done = all.filter((m) => progress[m.id]);
    const plays = done.reduce((sum, m) => sum + (progress[m.id].plays || 0), 0);
    const scored = done.filter((m) => typeof progress[m.id].best === "number" && progress[m.id].total > 0);
    const ratio = scored.length
      ? Math.round((scored.reduce((sum, m) => sum + progress[m.id].best / progress[m.id].total, 0) / scored.length) * 100)
      : null;

    const byOpening = new Map();
    for (const m of all) {
      const row = byOpening.get(m.opening) || { name: m.opening, done: 0, total: 0, first: m.id, next: null };
      row.total += 1;
      if (progress[m.id]) row.done += 1;
      else if (!row.next) row.next = m.id;
      byOpening.set(m.opening, row);
    }

    const recent = [...done]
      .sort((a, b) => String(progress[b.id].completedAt).localeCompare(String(progress[a.id].completedAt)))
      .slice(0, 5);

    const next = all.find((m) => !progress[m.id]) || null;

    return { done, plays, ratio, next, rows: [...byOpening.values()].sort((a, b) => b.done - a.done || b.done / b.total - a.done / a.total), recent };
  }, [all, progress]);

  if (!view) return <p className="qo-note">Loading your progress...</p>;

  const percent = all.length ? Math.round((view.done.length / all.length) * 100) : 0;
  const next = view.next || all[0];
  const rows = view.rows.filter((r) => filter === "all" || (filter === "started" ? r.done > 0 : r.done === 0));
  const visibleRows = showAll ? rows : rows.slice(0, ROW_LIMIT);

  return (
    <div className="lx">
      <header className="lx-head">
        <div>
          <h2>
            Opening <span>Progress</span>
          </h2>
          <p>Everything here comes from the lessons you have actually completed on this device.</p>
        </div>
      </header>

      <div className="lx-top">
        <section className="lx-summary" aria-label="Summary">
          <div className="lx-ring" role="img" aria-label={`${view.done.length} of ${all.length} lessons completed`} style={{ "--lx-p": `${percent}%` }}>
            <div>
              <strong>
                {view.done.length}
                <small>/{all.length}</small>
              </strong>
              <span>{percent}% complete</span>
            </div>
          </div>
          <div className="lx-summary-side">
            <div className="lx-stats">
              <div><strong className="is-gold">{view.ratio === null ? "–" : `${view.ratio}%`}</strong><span>Average first-try score</span></div>
              <div><strong>{view.plays}</strong><span>Lesson sessions played</span></div>
              <div><strong>{repertoireCount}</strong><span>Openings in repertoire</span></div>
            </div>
            {next && (
              <div className="lx-next">
                <div>
                  <span className="lx-kicker">{view.next ? "Next up" : "All lessons completed"}</span>
                  <b>{next.title}</b>
                </div>
                <button type="button" className="lx-gold lx-gold--big" onClick={() => onLearn?.(next.id)}>
                  {view.next ? "Continue →" : "Review →"}
                </button>
              </div>
            )}
          </div>
        </section>

        <section className="lx-panel lx-recent">
          <h3>Recently completed</h3>
          {view.recent.length === 0 ? (
            <div className="lx-recent-empty">
              <p className="lx-mut">You have not finished a lesson yet. Start with a short one.</p>
              <button type="button" className="lx-gold" onClick={onOpenLab}>Open Middlegame Lab</button>
            </div>
          ) : (
            <ul>
              {view.recent.map((m, i) => {
                const p = progress[m.id];
                const scored = p.best > 0 && p.total > 0;
                return (
                  <li key={m.id} style={{ "--i": i }}>
                    <b>{m.title}</b>
                    <span className="lx-mut">{m.opening} · {scored ? `best ${p.best}/${p.total}` : "watched"}</span>
                    {scored && (
                      <div className="lx-segments" aria-hidden="true">
                        {Array.from({ length: p.total }, (_, n) => (
                          <i key={n} className={n < p.best ? "is-on" : ""} />
                        ))}
                      </div>
                    )}
                    <button type="button" className="lx-line lx-line--gold" onClick={() => onLearn?.(m.id)}>Learn again</button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <section className="lx-panel">
        <div className="lx-panel-head">
          <h3>By opening</h3>
          <div className="lx-seg" role="group" aria-label="Show openings">
            {ROW_FILTERS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={filter === id ? "is-on" : ""}
                aria-pressed={filter === id}
                onClick={() => {
                  setFilter(id);
                  setShowAll(false);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {rows.length === 0 ? (
          <p className="lx-mut">{filter === "started" ? "You have not started any opening yet." : "You have started every opening."}</p>
        ) : (
          <div className="lx-openings" key={filter}>
            {visibleRows.map((row, i) => (
              <button
                key={row.name}
                type="button"
                className={`lx-opening ${row.done > 0 ? "is-started" : ""}`}
                style={{ "--i": Math.min(i, ROW_LIMIT) }}
                title={row.next ? "Open the next lesson" : "Review this opening"}
                onClick={() => onLearn?.(row.next || row.first)}
              >
                <span className="lx-opening-top">
                  <span>{row.name}</span>
                  <b>{row.done}/{row.total}</b>
                </span>
                <span className="lx-bar"><span style={{ width: `${(row.done / row.total) * 100}%` }} /></span>
              </button>
            ))}
          </div>
        )}
        {rows.length > ROW_LIMIT && (
          <button type="button" className="lx-line lx-line--gold lx-showall" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)}>
            {showAll ? "Show fewer" : `Show all (${rows.length})`}
          </button>
        )}
      </section>
    </div>
  );
}
