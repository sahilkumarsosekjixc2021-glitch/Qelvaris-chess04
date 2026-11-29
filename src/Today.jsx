import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "./i18n/i18n"; // QV-I18N
import { td, lit } from "./i18n/pages/today"; // QV-I18N
import Board from "./Board";
import StreakCard from "./features/streak/StreakCard"; // QV-STREAK
import { loadToday, setStepDone } from "./todayData";
import FocusCard from "./features/blindspot/FocusCard"; // QV-BLINDSPOT
import { useAuth } from "./context/AuthContext";
import Onboarding from "./features/onboarding/Onboarding"; // QV-ONBOARD
import WeeklyReport from "./features/weekly/WeeklyReport"; // QV-WEEKLY
import "./Today.css"; // ek hi CSS file (pehle Today + Layout + Theme + compact alag the)

/* Today khulne par loading screen kam se kam itni der dikhegi (ms),
   taaki data jaldi aa jaye tab bhi king wali screen dikhe. 0 karoge to sirf real loading tak. */
const MIN_LOADER_MS = 0; // QV-PERF (pehle 1200)
/* true = Today par jab bhi jao loader dikhega. false = sirf app khulne ke baad pehli baar. */
const LOADER_EVERY_VISIT = true;
let loaderShownOnce = false;

function go(page) {
  window.dispatchEvent(
    new CustomEvent("qelvaris-navigate", { detail: page })
  );
}

/* ---------- UI helpers (animation) ---------- */

/* Cursor ke saath gold spotlight: har .tc-card ke andar (rAF se smooth, har mousemove par layout nahi padhta) */
let spotRaf = 0;
function spotlight(e) {
  const card = e.target.closest ? e.target.closest(".tc-card") : null;
  if (!card) return;
  const x = e.clientX;
  const y = e.clientY;
  cancelAnimationFrame(spotRaf);
  spotRaf = requestAnimationFrame(() => {
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${x - r.left}px`);
    card.style.setProperty("--my", `${y - r.top}px`);
  });
}

/* Hero board ka halka 3D tilt */
function tiltMove(e) {
  const box = e.currentTarget.querySelector(".tc-up-board");
  if (!box) return;
  const r = e.currentTarget.getBoundingClientRect();
  const px = (e.clientX - r.left) / r.width - 0.5;
  const py = (e.clientY - r.top) / r.height - 0.5;
  box.style.setProperty("--rx", `${(-py * 8).toFixed(2)}deg`);
  box.style.setProperty("--ry", `${(px * 10).toFixed(2)}deg`);
}
function tiltLeave(e) {
  const box = e.currentTarget.querySelector(".tc-up-board");
  if (!box) return;
  box.style.setProperty("--rx", "0deg");
  box.style.setProperty("--ry", "0deg");
}

/* Number ginti: 0 se asli value tak smooth count-up (reduced-motion me seedha value) */
function CountUp({ to, prefix = "", suffix = "", duration = 900, delay = 450 }) {
  const target = Number(to);
  const [val, setVal] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    if (!Number.isFinite(target)) return undefined;
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      from.current = target;
      setVal(target);
      return undefined;
    }

    let raf = 0;
    let t0 = null;
    const start = from.current;
    const timer = setTimeout(
      () => {
        const tick = (t) => {
          if (t0 === null) t0 = t;
          const p = Math.min(1, (t - t0) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          const v = start + (target - start) * eased;
          from.current = v;
          setVal(v);
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      start === 0 ? delay : 0
    );

    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [target, duration, delay]);

  if (!Number.isFinite(target)) return <>{to}</>;
  const decimals = (String(to).split(".")[1] || "").length;
  return <>{prefix}{val.toFixed(decimals)}{suffix}</>;
}

/* Streak ki aag (emoji nahi, SVG: har device par ek jaisi dikhti hai) */
function FlameIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 2c.9 3.4 4.6 5.4 4.6 10a4.6 4.6 0 0 1-9.2 0c0-2 .9-3.3 2-4.3.2 1.3.9 2.1 1.9 2.5C10.9 7.6 10.4 4.8 12 2z"
      />
    </svg>
  );
}

/* Sab tasks poore hone par: ring + tick draw hota hai */
function DoneMark() {
  return (
    <div className="tc-done-mark" aria-hidden="true">
      <svg viewBox="0 0 64 64">
        <circle className="ring" cx="32" cy="32" r="28" pathLength="1" />
        <path className="tick" d="M20 33.5l8.5 8.5L45 24" pathLength="1" />
      </svg>
    </div>
  );
}

/* Aaj ke tasks: "Tasks 1 / 3 · 10 min" + segments (done = gold, abhi wala = halka gold) */
function StepBar({ steps, doneIds }) {
  const done = steps.filter((s) => doneIds.includes(s.id)).length;
  const left = steps
    .filter((s) => !doneIds.includes(s.id))
    .reduce((sum, s) => sum + (Number(s.minutes) || 0), 0);
  const cur = steps.findIndex((s) => !doneIds.includes(s.id));
  const full = steps.length > 0 && done >= steps.length;

  return (
    <div className={`tc-steps ${full ? "is-full" : ""}`}>
      <div className="tc-steps-text">
        {td("statTasks")} {done} / {steps.length}
        {left > 0 ? ` · ${td("min", { n: left })}` : ""}
      </div>
      <div
        className="tc-segs"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={done}
      >
        {steps.map((s, i) => (
          <i key={s.id} className={doneIds.includes(s.id) ? "is-done" : i === cur ? "is-now" : ""} />
        ))}
      </div>
    </div>
  );
}

/* Aaj ka raasta: steps ek curved road par (data.plan.steps se) */
function Roadmap({ data }) {
  const { steps } = data.plan;
  const doneCount = steps.filter((s) => data.doneIds.includes(s.id)).length;
  const curIndex = steps.findIndex((s) => !data.doneIds.includes(s.id));
  const W = 640;
  const H = 140;
  const pts = steps.map((_, i) => ({
    x: 60 + (i * (W - 120)) / Math.max(1, steps.length - 1),
    y: i % 2 ? 40 : 78,
  }));
  let path = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i += 1) {
    const mx = (pts[i - 1].x + pts[i].x) / 2;
    path += ` C ${mx} ${pts[i - 1].y}, ${mx} ${pts[i].y}, ${pts[i].x} ${pts[i].y}`;
  }
  const kingAt = curIndex === -1 ? steps.length - 1 : curIndex;
  const prog = steps.length > 1 ? (Math.min(doneCount, steps.length - 1) / (steps.length - 1)) * 100 : 100;

  return (
    <div className="tc-road">
      <svg viewBox={`0 0 ${W} ${H}`} role="list">
        <path d={path} className="track" pathLength="100" />
        <path d={path} className="prog" pathLength="100" strokeDasharray={`${prog} 100`} />
        {steps.map((s, i) => {
          const done = data.doneIds.includes(s.id);
          const state = done ? "done" : i === curIndex ? "now" : "next";
          return (
            <g
              key={s.id}
              className={`node node--${state}`}
              transform={`translate(${pts[i].x} ${pts[i].y})`}
              role="listitem"
              tabIndex={0}
              onClick={() => !done && go(s.goTo)}
              onKeyDown={(e) => e.key === "Enter" && !done && go(s.goTo)}
            >
              {state === "now" && <circle r="16" className="pulse" />}
              <circle r="15" className="dot" />
              <text className="ic" textAnchor="middle" dy="5">{done ? "✓" : i + 1}</text>
              <text className="lb" textAnchor="middle" y="34">{lit(s.kind)}</text>
              <text className="ht" textAnchor="middle" y="49">{td("min", { n: s.minutes })}</text>
            </g>
          );
        })}
        <text className="king" textAnchor="middle" style={{ transform: `translate(${pts[kingAt].x}px, ${pts[kingAt].y - 24}px)` }}>♚</text>
      </svg>
    </div>
  );
}

/* Loading page hata diya: data aane tak khali page */
function LoadingScreen() {
  return <div className="qt-page" role="status" aria-busy="true" aria-label="Loading" />;
}

function greetingWord() {
  const h = new Date().getHours();
  if (h < 12) return td("greetMorning");
  if (h < 18) return td("greetAfternoon");
  return td("greetEvening");
}

function firstName(user) {
  const meta = user?.user_metadata || {};
  const full = meta.display_name || meta.full_name || user?.email?.split("@")[0] || "";
  const first = String(full).trim().split(/[\s._-]+/)[0] || "";
  return first ? first.charAt(0).toUpperCase() + first.slice(1) : "";
}

function TodayHead({ steps, doneIds, streak }) {
  useT(); // QV-I18N
  const { user } = useAuth();
  const name = firstName(user);
  const dateText = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const greet = greetingWord();

  return (
    <header className="tc-head">
      <div className="tc-head-text">
        <div className="tc-date">{dateText}</div>
        <h1 className="tc-title">
          {name ? td("heroGreet", { greet, name }) : td("heroGreetNoName", { greet })}
        </h1>
      </div>

      <div className="tc-head-side">
        <span className="tc-flame" title={td("streakTitle")}>
          <FlameIcon /> {td("statDays", { n: streak })}
        </span>
        <StepBar steps={steps} doneIds={doneIds} />
      </div>
    </header>
  );
}

function StatsCard({ data, doneCount }) {
  useT(); // QV-I18N
  const acc = data.lastGame.accuracy;
  const win = Math.abs(Number(data.leaks.total) || 0);
  const items = [
    { v: `${doneCount} / ${data.plan.steps.length}`, l: td("statTasks") },
    { v: td("statDays", { n: data.streak.count }), l: td("statBest", { n: data.streak.best }) },
    { v: acc === null || acc === undefined ? "—" : <CountUp to={acc} />, l: td("statAcc"), tone: "good" },
    { v: <CountUp to={win} prefix="+" />, l: td("statWin"), tone: "gold" },
  ];

  return (
    <dl className="tc-card tc-stats">
      {items.map((s) => (
        <div key={s.l} className="tc-stat">
          <dt data-tone={s.tone || ""}>{s.v}</dt>
          <dd>{s.l}</dd>
        </div>
      ))}
    </dl>
  );
}

function PlanCard({ data, onToggle }) {
  useT(); // QV-I18N
  const { steps } = data.plan;
  const current = steps.find((s) => !data.doneIds.includes(s.id));
  const currentIndex = current ? steps.indexOf(current) : -1;
  const reward = current ? current.qc ?? current.reward : null;

  /* Task poora karne par "+N QC" ek pal ke liye upar uthta hai */
  const [pops, setPops] = useState({});
  function toggle(step, done) {
    onToggle(step.id, !done);
    if (done) return;
    const q = step.qc ?? step.reward;
    if (typeof q !== "number") return;
    setPops((p) => ({ ...p, [step.id]: q }));
    setTimeout(() => {
      setPops((p) => {
        const next = { ...p };
        delete next[step.id];
        return next;
      });
    }, 1400);
  }

  return (
    <div className="tc-plan">
      {current ? (
        <section key={current.id} className="tc-card tc-up" onMouseMove={tiltMove} onMouseLeave={tiltLeave}>
          <div className="tc-up-board">
            <Board fen={current.fen || data.lastGame.fen} showCoords={false} />
          </div>

          <div className="tc-up-info">
            <span className="tc-kicker">
              {td("upNextN", { i: currentIndex + 1, n: steps.length })}
            </span>
            <h2 className="tc-up-title">
              {lit(current.kind)}: {lit(current.title)}
            </h2>
            <p className="tc-up-text">{lit(current.from)}</p>

            <div className="tc-chips">
              <span className="tc-chip">{td("min", { n: current.minutes })}</span>
              {typeof reward === "number" && (
                <span className="tc-chip">{td("qcReward", { n: reward })}</span>
              )}
            </div>

            <div className="tc-up-actions">
              <button className="tc-cta" onClick={() => go(current.goTo)}>
                {td("continue", { kind: lit(current.kind).toLowerCase() })} →
              </button>
              {lit(current.kind).toLowerCase() === "fix" && (
                <button className="tc-link" onClick={() => go("Leak Lab")}>
                  {td("lessonInstead")}
                </button>
              )}
            </div>

            <p className="tc-perfect">{td("perfectNote", { n: steps.length })}</p>
          </div>
        </section>
      ) : (
        <section className="tc-card tc-up tc-up--done">
          <DoneMark />
          <div className="tc-up-info">
            <span className="tc-kicker">{td("allDoneKicker")}</span>
            <h2 className="tc-up-title">{td("allDone", { n: steps.length })}</h2>
          </div>
        </section>
      )}

      <section className="tc-card tc-path">
        <div className="tc-block-head">
          <h2 className="tc-h2">{td("statTasks")}</h2>
          <span className="tc-aside">
            {steps.filter((s) => data.doneIds.includes(s.id)).length} / {steps.length}
          </span>
        </div>
        <Roadmap data={data} />
      </section>

      <ol className="tc-rows">
        {steps.map((step, i) => {
          if (step === current) return null;
          const done = data.doneIds.includes(step.id);
          return (
            <li key={step.id} className={`tc-card tc-row ${done ? "is-done" : ""}`}>
              <button
                className="tc-num"
                onClick={() => toggle(step, done)}
                aria-label={
                  done
                    ? td("markUndone", { kind: lit(step.kind) })
                    : td("markDone", { kind: lit(step.kind) })
                }
                aria-pressed={done}
              >
                {done ? "✓" : i + 1}
              </button>
              {pops[step.id] !== undefined && (
                <span className="tc-float" aria-hidden="true">
                  {td("qcReward", { n: pops[step.id] })}
                </span>
              )}

              <div className="tc-row-body">
                <div className="tc-row-title">{lit(step.title)}</div>
                <div className="tc-row-sub">
                  {lit(step.kind)} · {lit(step.from)}
                </div>
              </div>

              <span className="tc-min">{td("min", { n: step.minutes })}</span>

              {done ? (
                <span className="tc-doneTag">{td("done")}</span>
              ) : (
                <button className="tc-start" onClick={() => go(step.goTo)}>
                  {td("start")}
                </button>
              )}
            </li>
          );
        })}
      </ol>

      {data.plan.isSample && <p className="tc-note">{td("samplePlan")}</p>}
    </div>
  );
}

function TodayFoot() {
  useT(); // QV-I18N
  return (
    <div className="tc-foot">
      <div className="tc-src">
        <span>{td("gamesFrom")}</span>
        <span className="tc-ok">{td("lichessOk")}</span>
        <button className="tc-link" onClick={() => go("Games")}>{td("connectChess")}</button>
        <button className="tc-link" onClick={() => go("Games")}>{td("importPgn")}</button>
      </div>
      <button className="tc-quick" onClick={() => go("Play")}>
        <span aria-hidden="true">⚡</span> {td("quickPlay")}
      </button>
    </div>
  );
}

function LeakCard({ leaks }) {
  useT(); // QV-I18N
  const shown = leaks.leaks.slice(0, 3);
  const max = Math.max(...shown.map((l) => Math.abs(l.points)), 1);
  const s = leaks.status;

  return (
    <section className="tc-card tc-block">
      <div className="tc-block-head">
        <h2 className="tc-h2">{td("biggestLeaks", { n: shown.length || 3 })}</h2>
        <span className="tc-aside" title={td("leaksInfo")}>
          {td("statusLine", { f: s.fixed, i: s.improving, o: s.open })}
        </span>
      </div>

      {shown.length === 0 && <p className="tc-note">{td("noLeaks")}</p>}

      <ul className="tc-leaks">
        {shown.map((leak) => (
          <li key={leak.name} className="tc-leak">
            <span className="tc-leak-name">{lit(leak.name)}</span>
            <div className="tc-bar">
              <div className="tc-bar-fill" style={{ width: `${(Math.abs(leak.points) / max) * 100}%` }} />
            </div>
            <span className="tc-leak-pts"><CountUp to={Math.abs(leak.points)} delay={550} /></span>
          </li>
        ))}
      </ul>

      <div className="tc-right">
        <button className="tc-link" onClick={() => go("DNA")}>
          {td("exploreDna")} →
        </button>
      </div>
    </section>
  );
}

function StreakBlock({ streak }) {
  useT(); // QV-I18N
  return (
    <section className="tc-card tc-block tc-streak">
      <div className="tc-block-head">
        <h2 className="tc-h2">{td("streakTitle")}</h2>
        <span className="tc-aside">{td("streakAside")}</span>
      </div>
      <StreakCard streak={streak} />
    </section>
  );
}

function LastGameCard({ game }) {
  useT(); // QV-I18N
  const won = game.result && game.result.startsWith("1-0");
  const status = game.turningPoints
    ? td("turningPoints", { n: game.turningPoints })
    : td("notReviewed");
  const hasAcc = game.accuracy !== null && game.accuracy !== undefined;

  return (
    <section className="tc-card tc-block tc-last">
      <div className="tc-block-head">
        <h2 className="tc-h2">{td("lastGameShort")}</h2>
        <span className="tc-aside">{game.source || ""}</span>
      </div>

      <div className="tc-last-row">
        {game.result && (
          <span className={`tc-result ${won ? "is-win" : "is-loss"}`}>
            {game.result.replace("-", "–")}
          </span>
        )}
        <div className="tc-last-info">
          <div className="tc-last-title">{game.title}</div>
          <div className="tc-last-meta">
            {status}
            {hasAcc ? ` · ${td("accuracy").toLowerCase()} ${game.accuracy}` : ""}
          </div>
        </div>
        <button className="tc-link" onClick={() => go("Review")}>
          {td("openStory")}
        </button>
      </div>
    </section>
  );
}

export default function Today() {
  useT(); // QV-I18N: re-render when the language changes
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [minDone, setMinDone] = useState(
    MIN_LOADER_MS <= 0 || (!LOADER_EVERY_VISIT && loaderShownOnce)
  );

  /* Pehli baar loader ko minimum time dikhao */
  useEffect(() => {
    if (minDone) return undefined;
    const t = setTimeout(() => {
      loaderShownOnce = true;
      setMinDone(true);
    }, MIN_LOADER_MS);
    return () => clearTimeout(t);
  }, [minDone]);

  useEffect(() => {
    let alive = true;

    loadToday()
      .then((result) => {
        if (alive) setData(result);
      })
      .catch((err) => {
        console.error("Today load failed:", err);
        if (alive) {
          setError(
            td("loadError")
          );
        }
      });

    return () => {
      alive = false;
    };
  }, []);

  const onToggle = useCallback(async (id, done) => {
    try {
      const next = await setStepDone(id, done);
      setData((prev) => (prev ? { ...prev, ...next } : prev));
    } catch (err) {
      console.error("Could not save step:", err);
    }
  }, []);

  if (error) {
    return (
      <div className="qt-page qt-state">
        <p className="qt-note">{error}</p>
      </div>
    );
  }

  if (!data || !minDone) {
    return <LoadingScreen />;
  }

  const doneCount = data.plan.steps.filter((s) => data.doneIds.includes(s.id)).length;

  return (
    <div className="qt-page qtc" onMouseMove={spotlight}>
      <Onboarding />

      <TodayHead steps={data.plan.steps} doneIds={data.doneIds} streak={data.streak.count} />

      <div className="tc-grid">
        <div className="tc-col">
          <PlanCard data={data} onToggle={onToggle} />
          <TodayFoot />
          <FocusCard />
        </div>

        <div className="tc-col tc-side">
          <StatsCard data={data} doneCount={doneCount} />
          <LeakCard leaks={data.leaks} />
          <StreakBlock streak={data.streak} />
          <LastGameCard game={data.lastGame} />
          <WeeklyReport />
        </div>
      </div>

      {(data.plan.isSample || data.lastGame.isSample || data.leaks.isSample) && (
        <p className="tc-sample">{td("sampleFoot")}</p>
      )}
    </div>
  );
}