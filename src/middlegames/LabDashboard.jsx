import { useEffect, useMemo, useState } from "react";
import Board from "../Board";
import { getMiddlegames } from "./middlegameBuild";
import { loadProgress, loadSavedLessons, toggleSavedLesson } from "./lessonStorage";
import "./LabDashboard.css";
import "./LabPages.css";

// Middlegame Lab ka dashboard: header + mode toggle, "Continue learning", ek filter row, lesson cards, pagination.
// Sab data asli hai (lessons, progress, saved).

const PAGE_SIZE = 9;
const LEVELS = ["All", "Beginner", "Intermediate", "Expert"];
const STATUS = [
  ["all", "All"],
  ["todo", "Not done"],
  ["done", "Done"],
  ["saved", "Saved"],
];

export function LabHero({ mode, onMode }) {
  return (
    <div className="lx">
      <header className="lx-head">
        <div>
          <h2>
            Middlegame <span>Lab</span>
          </h2>
          <p>Start from a real middlegame, guess the next move and learn why it works.</p>
        </div>
        <div className="lx-seg" role="group" aria-label="Lab mode">
          <button type="button" className={mode === "lessons" ? "is-on" : ""} aria-pressed={mode === "lessons"} onClick={() => onMode("lessons")}>
            Coach lessons
          </button>
          <button type="button" className={mode === "think" ? "is-on" : ""} aria-pressed={mode === "think"} onClick={() => onMode("think")}>
            Think it through
          </button>
        </div>
      </header>
    </div>
  );
}

function Thumb({ fen, flipped }) {
  return (
    <div className="lx-board" aria-hidden="true">
      <Board fen={fen} flipped={flipped} showCoords={false} />
    </div>
  );
}

const sideName = (m) => (m.side === "white" ? "White" : "Black");

const PlayIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="currentColor" /></svg>
);

export default function LabDashboard({ mode, onMode, onLearn, onPlay, refreshKey = 0 }) {
  const all = getMiddlegames().list;
  const [progress, setProgress] = useState({});
  const [saved, setSaved] = useState([]);
  const [opening, setOpening] = useState("All");
  const [level, setLevel] = useState("All");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(0);

  useEffect(() => {
    let alive = true;
    Promise.all([loadProgress(), loadSavedLessons()]).then(([p, s]) => {
      if (!alive) return;
      setProgress(p);
      setSaved(s);
    });
    return () => {
      alive = false;
    };
  }, [refreshKey]);

  const openings = useMemo(() => {
    const counts = new Map();
    for (const m of all) counts.set(m.opening, (counts.get(m.opening) || 0) + 1);
    return [...counts.entries()].map(([name, count]) => ({ name, count }));
  }, [all]);

  const shown = useMemo(
    () =>
      all.filter((m) => {
        if (opening !== "All" && m.opening !== opening) return false;
        if (level !== "All" && m.level !== level) return false;
        if (status === "done" && !progress[m.id]) return false;
        if (status === "todo" && progress[m.id]) return false;
        if (status === "saved" && !saved.includes(m.id)) return false;
        return true;
      }),
    [all, opening, level, status, progress, saved]
  );

  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const safePage = Math.min(page, pages - 1);
  const slice = shown.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);
  const minutes = Math.max(1, Math.round(shown.reduce((sum, m) => sum + m.steps.length * 0.7, 0)));

  // "Continue learning": chune hue opening/level ka pehla adhoora lesson
  const pool = all.filter((m) => (opening === "All" || m.opening === opening) && (level === "All" || m.level === level));
  const next = pool.find((m) => !progress[m.id]) || pool[0] || all.find((m) => !progress[m.id]) || all[0];
  const doneCount = all.filter((m) => progress[m.id]).length;
  const percent = all.length ? Math.round((doneCount / all.length) * 100) : 0;

  function pick(setter) {
    return (value) => {
      setter(value);
      setPage(0);
    };
  }

  async function onSave(id) {
    try {
      setSaved(await toggleSavedLesson(id));
    } catch (err) {
      console.error("Could not save lesson:", err);
    }
  }

  return (
    <div className="lx">
      <LabHero mode={mode} onMode={onMode} />

      {next && (
        <section className="lx-hero" aria-label="Continue learning">
          <div className="lx-hero-board" key={next.id}>
            <Thumb fen={next.startFen} flipped={next.side === "black"} />
          </div>
          <div className="lx-hero-copy">
            <span className="lx-kicker">{progress[next.id] ? "Review a lesson" : "Continue learning"}</span>
            <h3>{next.title}</h3>
            <span className="lx-mut">{next.opening} · {next.level} · {sideName(next)} · {next.steps.length} moves</span>
            <div className="lx-meter">
              <span className="lx-bar"><span style={{ width: `${percent}%` }} /></span>
              <span className="lx-mut">{doneCount} of {all.length} · {percent}%</span>
            </div>
          </div>
          <button type="button" className="lx-gold lx-gold--big" onClick={() => onLearn?.(next.id)}>
            <PlayIcon />
            {progress[next.id] ? "Replay lesson" : "Start lesson"}
          </button>
        </section>
      )}

      <div className="lx-filters">
        <select className="lx-select" aria-label="Opening" value={opening} onChange={(e) => pick(setOpening)(e.target.value)}>
          <option value="All">All openings ({all.length})</option>
          {openings.map((o) => (
            <option key={o.name} value={o.name}>{o.name} ({o.count})</option>
          ))}
        </select>
        <div className="lx-seg" role="group" aria-label="Level">
          {LEVELS.map((l) => (
            <button key={l} type="button" className={level === l ? "is-on" : ""} aria-pressed={level === l} onClick={() => pick(setLevel)(l)}>
              {l === "All" ? "All levels" : l}
            </button>
          ))}
        </div>
        <div className="lx-seg" role="group" aria-label="Status">
          {STATUS.map(([id, label]) => (
            <button key={id} type="button" className={status === id ? "is-on" : ""} aria-pressed={status === id} onClick={() => pick(setStatus)(id)}>
              {label}
            </button>
          ))}
        </div>
        <span className="lx-count" aria-live="polite">
          {shown.length} {shown.length === 1 ? "lesson" : "lessons"}
          {shown.length > 0 && ` · about ${minutes} min`}
        </span>
      </div>

      {shown.length === 0 ? (
        <div className="lx-empty">
          <h3>No lessons match these filters</h3>
          <p>{status === "saved" ? "Tap the bookmark on a lesson to save it for later." : "Try another opening, level or status."}</p>
        </div>
      ) : (
        <div className="lx-grid lx-grid--lab" key={`${opening}-${level}-${status}-${safePage}`}>
          {slice.map((m, i) => {
            const p = progress[m.id];
            const isSaved = saved.includes(m.id);
            return (
              <article className={`lx-card ${p ? "is-done" : ""}`} style={{ "--i": i }} key={m.id}>
                <div className="lx-card-top">
                  <span className="lx-pill">{m.plan}</span>
                  <span className="lx-mut">{m.level} · {sideName(m)}</span>
                </div>
                <div className="lx-card-body">
                  <Thumb fen={m.startFen} flipped={m.side === "black"} />
                  <div className="lx-card-text">
                    <span className="lx-mut">{m.opening}</span>
                    <h4>{m.title}</h4>
                    <p>{m.learn}</p>
                    <span className="lx-mut">{m.steps.length} moves</span>
                    {p && <span className="lx-done">✓ Done{typeof p.best === "number" && p.best > 0 ? ` · best ${p.best}/${p.total}` : ""}</span>}
                  </div>
                </div>
                <div className="lx-actions">
                  <button type="button" className="lx-gold" onClick={() => onLearn?.(m.id)}>
                    <PlayIcon />
                    {p ? "Replay" : "Learn"}
                  </button>
                  <button type="button" className="lx-line" onClick={() => onPlay?.(m.id)}>
                    Play position
                  </button>
                  <button type="button" className={`lx-line lx-save ${isSaved ? "is-on" : ""}`} aria-pressed={isSaved} aria-label={isSaved ? "Remove from saved" : "Save lesson"} title={isSaved ? "Saved" : "Save for later"} onClick={() => onSave(m.id)}>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 4h10v16l-5-3.5L7 20z" fill={isSaved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {pages > 1 && (
        <div className="lx-pager" role="navigation" aria-label="Pages">
          <button type="button" aria-label="Previous page" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>‹</button>
          {Array.from({ length: pages }, (_, i) => (
            <button key={i} type="button" className={i === safePage ? "is-on" : ""} aria-current={i === safePage ? "page" : undefined} onClick={() => setPage(i)}>
              {i + 1}
            </button>
          ))}
          <button type="button" aria-label="Next page" disabled={safePage >= pages - 1} onClick={() => setPage(safePage + 1)}>›</button>
        </div>
      )}
    </div>
  );
}
