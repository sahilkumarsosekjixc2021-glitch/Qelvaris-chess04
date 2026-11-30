import { useCallback, useEffect, useId, useState } from "react";
import Board from "./Board";
import { loadToday, setStepDone } from "./todayData";
import glassKing from "./assets/glass-king.jpg";
import "./Today.css";

/* Today khulne par loading screen kam se kam itni der dikhegi (ms),
   taaki data jaldi aa jaye tab bhi king wali screen dikhe. 0 karoge to sirf real loading tak. */
const MIN_LOADER_MS = 1200;
/* true = Today par jab bhi jao loader dikhega. false = sirf app khulne ke baad pehli baar. */
const LOADER_EVERY_VISIT = true;
let loaderShownOnce = false;

function go(page) {
  window.dispatchEvent(
    new CustomEvent("qelvaris-navigate", { detail: page })
  );
}

const minus = (n) => String(n).replace("-", "−");

function Sample() {
  return <span className="qt-sample">Sample data</span>;
}

/* Loading page (DNA loader jaisa): framed panel, stars, orbits, king screen-blend hokar */
function LoadingScreen() {
  const [broken, setBroken] = useState(false);

  return (
    <div className="qt-page">
      <div className="qt-loading" role="status" aria-live="polite">
        <div className="qt-load-stage" aria-hidden="true">
          <i className="qt-orbit o1" />
          <i className="qt-orbit o2" />
          <i className="qt-orbit o3" />
          {broken ? (
            /* Image load na ho to bhi kuch dikhe: glowing king symbol */
            <div className="qt-load-fallback">♚</div>
          ) : (
            <img
              src={glassKing}
              alt=""
              draggable="false"
              onError={() => {
                console.warn("glass-king image load nahi hui: src/assets/glass-king.jpg check karo");
                setBroken(true);
              }}
            />
          )}
        </div>
        <p className="qt-load-title">Preparing your chess journey...</p>
        <p className="qt-load-sub" aria-hidden="true">
          <span>Loading your daily plan</span>
          <span>Reading your last game</span>
          <span>Finding your leaks</span>
        </p>
        <div className="qt-load-bar" aria-hidden="true">
          <i />
        </div>
      </div>
    </div>
  );
}

function Ring({ done, total }) {
  const gid = `qt-ring-${useId().replace(/:/g, "")}`;
  const r = 26;
  const c = 2 * Math.PI * r;
  const pct = total ? done / total : 0;

  return (
    <div
      className="qt-ring"
      role="img"
      aria-label={`${done} of ${total} daily tasks completed`}
    >
      <svg viewBox="0 0 64 64" width="64" height="64">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#4fd1c5" />
            <stop offset="1" stopColor="#f7b538" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r={r} className="qt-ring-bg" />
        <circle
          cx="32"
          cy="32"
          r={r}
          className="qt-ring-fg"
          stroke={`url(#${gid})`}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          transform="rotate(-90 32 32)"
        />
      </svg>
      <span className="qt-ring-text">
        {done}/{total}
      </span>
    </div>
  );
}

function PlanCard({ data, onToggle }) {
  const { steps } = data.plan;
  const doneCount = steps.filter((s) =>
    data.doneIds.includes(s.id)
  ).length;

  const firstOpen = steps.find(
    (s) => !data.doneIds.includes(s.id)
  );

  const pct = steps.length
    ? (doneCount / steps.length) * 100
    : 0;

  return (
    <section className="qt-card qt-plan-card">
      <div className="qt-card-kicker">
        <span className="qt-card-icon">✦</span>
        YOUR DAILY JOURNEY
        <span className="qt-card-label">15 MINUTES</span>
      </div>

      <div className="qt-plan-head">
        <div>
          <h2 className="qt-h2">A little focus. A stronger game.</h2>
          <div className="qt-sub">
            Your daily improvement plan, built from your games.
          </div>
        </div>
        <Ring done={doneCount} total={steps.length} />
      </div>

      <div
        className="qt-progress"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
      >
        <div
          className="qt-progress-fill"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="qt-progress-caption">
        <span>{doneCount} of {steps.length} completed</span>
        <span>{Math.round(pct)}% complete</span>
      </div>

      <ol className="qt-steps">
        {steps.map((step, i) => {
          const done = data.doneIds.includes(step.id);
          const isCurrent = !done && firstOpen?.id === step.id;

          if (isCurrent) {
            return (
              <li key={step.id} className="qt-step qt-step--current">
                <div className="qt-current-top">
                  <span className="qt-upnext">
                    <span className="qt-live-dot" />
                    UP NEXT FOR YOU
                  </span>
                  <span className="qt-min">{step.minutes} min</span>
                </div>

                <div className="qt-current-body">
                  <div className="qt-current-board">
                    <Board
                      fen={step.fen || data.lastGame.fen}
                      showCoords={false}
                    />
                  </div>

                  <div className="qt-current-info">
                    <div className="qt-current-title">
                      {step.title}
                    </div>
                    <div className="qt-step-kind">{step.kind}</div>
                    <div className="qt-step-from">{step.from}</div>
                    <button
                      className="qt-cta"
                      onClick={() => go(step.goTo)}
                    >
                      Continue {step.kind.toLowerCase()}
                      <span>→</span>
                    </button>
                  </div>
                </div>
              </li>
            );
          }

          return (
            <li
              key={step.id}
              className={`qt-step qt-step--row ${
                done ? "qt-step--done" : ""
              }`}
            >
              <button
                className="qt-check"
                onClick={() => onToggle(step.id, !done)}
                aria-label={
                  done
                    ? `Mark ${step.kind} as not done`
                    : `Mark ${step.kind} as done`
                }
                aria-pressed={done}
              >
                {done ? "✓" : i + 1}
              </button>

              <div className="qt-step-body">
                <div className="qt-step-title">{step.title}</div>
                <div className="qt-step-from">
                  {step.kind} · {step.from}
                </div>
              </div>

              <span className="qt-min">{step.minutes} min</span>

              {done ? (
                <span className="qt-chip qt-chip--good">✓ Done</span>
              ) : (
                <span className="qt-chip">Next</span>
              )}
            </li>
          );
        })}
      </ol>

      {data.plan.isSample && (
        <p className="qt-note">
          This is a sample plan. Review and add your games to build a
          training plan around your actual playing patterns.
        </p>
      )}
    </section>
  );
}

function LastGameCard({ game }) {
  const won = game.result && game.result.startsWith("1-0");

  return (
    <section className="qt-card qt-last">
      <div className="qt-card-head">
        <div>
          <div className="qt-eyebrow">RECENT ACTIVITY</div>
          <h2 className="qt-section-title">Your last game</h2>
        </div>

        {game.isSample && <Sample />}
        {game.result && (
          <span className={`qt-chip ${won ? "qt-chip--good" : ""}`}>
            {won ? "✓ Win" : "Result"} · {game.result}
          </span>
        )}
      </div>

      <div className="qt-last-row">
        <div className="qt-last-symbol">♟</div>

        <div className="qt-last-info">
          <div className="qt-last-title">{game.title}</div>
          <div className="qt-last-meta">
            {game.turningPoints
              ? `${game.turningPoints} turning points`
              : "Not reviewed yet"}
            {game.source ? ` · ${game.source}` : ""}
          </div>
        </div>

        {game.accuracy !== null && game.accuracy !== undefined && (
          <div className="qt-acc-box">
            <strong className="qt-acc">{game.accuracy}</strong>
            <span>ACCURACY</span>
          </div>
        )}

        <button className="qt-btn" onClick={() => go("Review")}>
          Open story →
        </button>
      </div>
    </section>
  );
}

function LeakCard({ leaks }) {
  const max = Math.max(
    ...leaks.leaks.map((l) => Math.abs(l.points)),
    1
  );

  const s = leaks.status;

  return (
    <section className="qt-card qt-leak-card">
      <div className="qt-card-head">
        <div>
          <div className="qt-eyebrow">PERFORMANCE INSIGHTS</div>
          <h2 className="qt-section-title">Your rating leaks</h2>
        </div>
        {leaks.isSample && <Sample />}
        <span
          className="qt-info"
          title="Estimate of rating points lost to repeating habits"
        >
          i
        </span>
      </div>

      <div className="qt-scorerow">
        <div className="qt-score">{minus(leaks.total)}</div>
        <div className="qt-scoretext">
          <strong>rating points</strong>
          <span>Estimated cost · {leaks.windowLabel}</span>
        </div>
      </div>

      <p className="qt-tagline">
        Small, repeatable habits. Real rating upside.
      </p>

      {leaks.leaks.length === 0 && (
        <p className="qt-note">
          No leaks found yet. Review more games to discover patterns.
        </p>
      )}

      <ul className="qt-leaks">
        {leaks.leaks.map((leak) => (
          <li key={leak.name} className="qt-leak">
            <div className="qt-leak-row">
              <span>{leak.name}</span>
              <span className="qt-leak-pts">
                {minus(leak.points)}
              </span>
            </div>
            <div className="qt-bar">
              <div
                className="qt-bar-fill"
                style={{
                  width: `${(Math.abs(leak.points) / max) * 100}%`,
                }}
              />
            </div>
          </li>
        ))}
      </ul>

      <div className="qt-status">
        <span className="qt-st qt-st--good">✓ {s.fixed} fixed</span>
        <span className="qt-st qt-st--warn">↗ {s.improving} improving</span>
        <span className="qt-st qt-st--bad">○ {s.open} open</span>
      </div>

      <button className="qt-link" onClick={() => go("DNA")}>
        Explore your Chess DNA <span>↗</span>
      </button>
    </section>
  );
}

function QuickPlayCard() {
  return (
    <section className="qt-card qt-quick">
      <div className="qt-quick-head">
        <div className="qt-quick-icon" aria-hidden="true">♞</div>
        <div>
          <div className="qt-eyebrow">TAKE A BREAK</div>
          <div className="qt-quick-title">Just want a game?</div>
          <div className="qt-quick-sub">No mission. No pressure.</div>
        </div>
      </div>

      <button className="qt-quick-btn" onClick={() => go("Play")}>
        <span>▷</span> Quick play · 10 + 0
        <span className="qt-quick-arrow">→</span>
      </button>

      <div className="qt-quick-foot">
        Every game is another chance to learn.
      </div>
    </section>
  );
}

function ConnectBanner() {
  return (
    <section className="qt-banner">
      <div className="qt-banner-icon" aria-hidden="true">♜</div>

      <div className="qt-banner-text">
        <div className="qt-eyebrow">YOUR PERSONAL CHESS COACH</div>
        <strong>The coach that learns from your games.</strong>
        <span>
          Connect → Find your leaks → Train your positions → Prove it in play
        </span>
      </div>

      <div className="qt-banner-actions">
        <span className="qt-chip qt-chip--good">✓ Lichess</span>
        <button className="qt-btn" onClick={() => go("Games")}>
          Connect Chess.com
        </button>
        <button className="qt-btn" onClick={() => go("Games")}>
          ⇧ Import PGN
        </button>
      </div>
    </section>
  );
}

export default function Today() {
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
            "Today ka data load nahi ho paya. Page refresh karke dekho."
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

  const dateLabel = new Date()
    .toLocaleDateString("en-IN", {
      weekday: "long",
      month: "long",
      day: "numeric",
    })
    .toUpperCase();

  const name = data.user?.name;

  return (
    <div className="qt-page">
      <header className="qt-hero">
        <div className="qt-hero-copy">
          <div className="qt-eyebrow qt-eyebrow--accent">
            {dateLabel}
          </div>
          <h1 className="qt-hero-title">
            Your next move is a better you.
          </h1>
          <p className="qt-hero-sub">
            Welcome back{name ? `, ${name}` : ""}. Let’s turn yesterday’s
            games into today’s edge.
          </p>
        </div>

        <span className="qt-streak">
          <span>✦</span> {data.streak.count}-day streak
        </span>
      </header>

      <div className="qt-grid">
        <div className="qt-col">
          <PlanCard data={data} onToggle={onToggle} />
          <LastGameCard game={data.lastGame} />
        </div>

        <div className="qt-col">
          <LeakCard leaks={data.leaks} />
          <QuickPlayCard />
        </div>
      </div>

      <ConnectBanner />

      <footer className="qt-foot">
        <span>Built from your games. Measured in your games.</span>
        {(data.plan.isSample ||
          data.lastGame.isSample ||
          data.leaks.isSample) && (
          <span>Sample player &amp; game data</span>
        )}
      </footer>
    </div>
  );
}