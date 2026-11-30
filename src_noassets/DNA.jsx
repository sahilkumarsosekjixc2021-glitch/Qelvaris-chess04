import { useEffect, useMemo, useState } from "react";
import { computeLeaks, loadReviewedGames } from "./leaks";
import {
  averageAccuracy,
  clockAccuracy,
  computeSkills,
  periodRecords,
  verdict,
} from "./skills";
import { setSetting } from "./storage";
import PageLoader, { usePageLoaderDelay } from "./PageLoader";
import "./DNA.css";
import "./DNAGlow.css";
import "./DNAFx.css";

const HORSE = "/dna/horse.jpg";
const MIN_LOAD_MS = 800; // loader kam se kam itni der (ms) dikhega. 0 = minimum band.

// cursor position -> CSS variables, used for the border glow and the horse parallax
function trackGlow(e) {
  const el = e.target.closest ? e.target.closest(".dn-glow") : null;
  if (!el) return;
  const r = el.getBoundingClientRect();
  const x = e.clientX - r.left;
  const y = e.clientY - r.top;
  el.style.setProperty("--mx", `${x}px`);
  el.style.setProperty("--my", `${y}px`);
  el.style.setProperty("--px", String((x / r.width - 0.5) * 2));
  el.style.setProperty("--py", String((y / r.height - 0.5) * 2));
}

const WINDOWS = [
  { id: "30", label: "30 days" },
  { id: "90", label: "90 days" },
  { id: "all", label: "All time" },
];

function goTo(page) {
  window.dispatchEvent(
    new CustomEvent("qelvaris-navigate", { detail: page })
  );
}

async function trainLeak(id) {
  try {
    await setSetting("labLeak", id);
  } catch (error) {
    console.error("Could not save leak choice:", error);
  }
  goTo("Leak Lab");
}

const tone = (value) =>
  value === null || value === undefined
    ? "none"
    : value >= 70
      ? "good"
      : value >= 55
        ? "warn"
        : "bad";

const show = (value) =>
  value === null || value === undefined ? "—" : value;

function Radar({ skills, previous }) {
  const width = 520;
  const height = 440;
  const center = width / 2;
  const middle = height / 2;
  const radius = 130;

  const point = (index, value, scale = 1) => {
    const angle = -Math.PI / 2 + (index * Math.PI) / 3;
    const r = radius * (value / 100) * scale;

    return [
      center + r * Math.cos(angle),
      middle + r * Math.sin(angle),
    ];
  };

  const shape = (list) =>
    list.map((item, i) => point(i, item.value ?? 0).join(",")).join(" ");

  const ring = (value) =>
    skills.map((_, i) => point(i, value).join(",")).join(" ");

  const hasPrevious =
    previous && previous.some((item) => item.value !== null);

  return (
    <svg
      className="dn-radar"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Six chess skills radar chart"
    >
      {[25, 50, 75, 100].map((value) => (
        <polygon
          key={value}
          points={ring(value)}
          className="dn-ring"
        />
      ))}

      {skills.map((_, i) => {
        const [x, y] = point(i, 100);
        return (
          <line
            key={i}
            x1={center}
            y1={middle}
            x2={x}
            y2={y}
            className="dn-axis"
          />
        );
      })}

      {hasPrevious && (
        <polygon points={shape(previous)} className="dn-prev" />
      )}

      <polygon points={shape(skills)} className="dn-now" />

      {skills.map((item, i) => {
        const [x, y] = point(i, 100, 1.22);
        const [px, py] = point(i, item.value ?? 0);
        const angle = -Math.PI / 2 + i * Math.PI / 3;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        const anchor =
          cos > 0.3 ? "start" : cos < -0.3 ? "end" : "middle";

        const offset = Math.abs(cos) < 0.3 ? (sin > 0 ? 14 : -8) : 0;

        return (
          <g key={item.id}>
            {item.value !== null && (
              <circle
                cx={px}
                cy={py}
                r="4"
                className="dn-dot"
              />
            )}

            <text
              x={x}
              y={y - 4 + offset}
              textAnchor={anchor}
              className="dn-label"
            >
              {item.label}
            </text>

            <text
              x={x}
              y={y + 14 + offset}
              textAnchor={anchor}
              className="dn-value"
            >
              {show(item.value)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function MetricCard({ label, value, detail, icon }) {
  return (
    <article className="dn-glow dn-metric">
      <div className="dn-metric-top">
        <span className="dn-metric-icon">{icon}</span>
        <span className="dn-metric-label">{label}</span>
      </div>
      <strong className="dn-metric-value">{value}</strong>
      <span className="dn-metric-detail">{detail}</span>
    </article>
  );
}

export default function DNA() {
  const [records, setRecords] = useState(null);
  const [days, setDays] = useState("30");
  const [openLeak, setOpenLeak] = useState(null);
  const minDone = usePageLoaderDelay(MIN_LOAD_MS);

  useEffect(() => {
    let alive = true;

    loadReviewedGames()
      .then((loaded) => {
        if (alive) setRecords(loaded);
      })
      .catch((error) => {
        console.error("Could not load games:", error);
        if (alive) setRecords([]);
      });

    return () => {
      alive = false;
    };
  }, []);

  const periods = useMemo(
    () => (records ? periodRecords(records, days) : null),
    [records, days]
  );

  const skills = useMemo(
    () => (periods ? computeSkills(periods.current) : []),
    [periods]
  );

  const previousSkills = useMemo(
    () =>
      periods && periods.previous.length
        ? computeSkills(periods.previous)
        : null,
    [periods]
  );

  const report = useMemo(
    () => (periods ? computeLeaks(periods.current, records) : null),
    [periods, records]
  );

  const previousReport = useMemo(
    () =>
      periods && periods.previous.length
        ? computeLeaks(periods.previous, records)
        : null,
    [periods, records]
  );

  const clocks = useMemo(
    () => (periods ? clockAccuracy(periods.current) : null),
    [periods]
  );

  if (records === null || !minDone) {
    return (
      <PageLoader
        page="dna"
        title="Reading your chess history..."
        messages={[
          "Counting your games",
          "Mapping your six skills",
          "Finding your habits",
        ]}
      />
    );
  }

  if (records.length === 0) {
    return (
      <div className="dn-page" onPointerMove={trackGlow}>
        <header className="dn-hero dn-glow">
          <div>
            <span className="dn-kicker">YOUR PLAYER PROFILE</span>
            <h1>Chess DNA</h1>
            <p>
              Discover your playing style, strengths and the habits
              shaping your games.
            </p>
          </div>
          <div className="dn-hero-art" aria-hidden="true">
          <img src={HORSE} alt="" draggable="false" />
        </div>
        </header>

        <section className="dn-empty-state">
          <div className="dn-empty-icon">♟</div>
          <span className="dn-kicker">YOUR PROFILE STARTS HERE</span>
          <h2>Your chess DNA needs games</h2>
          <p>
            This profile is built from games you have played and had
            checked by the engine. Add your games to explore your six
            skills and the habits that cost you rating points.
          </p>
          <button
            className="dn-primary-btn"
            onClick={() => goTo("Connect")}
          >
            Add your games <span>→</span>
          </button>
        </section>
      </div>
    );
  }

  const current = periods.current;
  const accNow = averageAccuracy(current);
  const accPrev = periods.previous.length
    ? averageAccuracy(periods.previous)
    : null;

  const leakNow = report.total;
  const leakPrev = previousReport ? previousReport.total : null;

  const measured = skills.filter((item) => item.value !== null);

  const weakest = measured.length
    ? measured.reduce((a, b) => (b.value < a.value ? b : a))
    : null;

  const note = verdict({
    leakNow,
    leakPrev,
    accNow,
    accPrev,
    weakest: weakest?.label,
  });

  const maxPoints = Math.max(
    ...report.leaks.map((leak) => leak.points),
    1
  );

  const openId = openLeak === null ? report.leaks[0]?.id : openLeak;
  const windowLabel = WINDOWS.find((item) => item.id === days).label;

  return (
    <div className="dn-page" onPointerMove={trackGlow}>
      <header className="dn-hero dn-glow">
        <div className="dn-hero-copy">
          <span className="dn-kicker">YOUR PLAYER PROFILE</span>
          <span className="dn-hero-chip">
            <i />
            Live from {records.length} reviewed {records.length === 1 ? "game" : "games"}
          </span>
          <h1>Chess <span>DNA</span></h1>
          <p>
            Understand the way you play. Discover your strengths,
            identify recurring habits and see where your next
            improvement can come from.
          </p>
        </div>

        <div className="dn-hero-art" aria-hidden="true">
          <img src={HORSE} alt="" draggable="false" />
        </div>
      </header>

      {current.length === 0 ? (
        <section className="dn-empty-state">
          <div className="dn-empty-icon">◷</div>
          <h2>No reviewed games in the last {windowLabel}</h2>
          <p>
            There are no reviewed games in this time window.
            Choose a longer window to explore your history.
          </p>
          <button
            className="dn-primary-btn"
            onClick={() => setDays("all")}
          >
            Show all time <span>→</span>
          </button>
        </section>
      ) : (
        <>
          <div className="dn-main-grid">
            <div className="dn-col">
              <section className="dn-glow dn-panel dn-skills">
              <div className="dn-panel-heading">
                <div>
                  <span className="dn-kicker">PLAYER ATTRIBUTES</span>
                  <h2>Six skills profile</h2>
                  <p>
                    Your performance across six chess situations.
                  </p>
                </div>

                <div
                  className="dn-windows"
                  role="group"
                  aria-label="Select time window"
                >
                  {WINDOWS.map((item) => (
                    <button
                      key={item.id}
                      className={`dn-win ${days === item.id ? "is-on" : ""}`}
                      onClick={() => {
                        setDays(item.id);
                        setOpenLeak(null);
                      }}
                      aria-pressed={days === item.id}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="dn-chart-wrap">
                <Radar key={days} skills={skills} previous={previousSkills} />
              </div>

              <div className="dn-legend">
                <span>
                  <i className="dn-key dn-key--now" />
                  Current period
                </span>

                {previousSkills && (
                  <span>
                    <i className="dn-key dn-key--prev" />
                    Previous period
                  </span>
                )}
              </div>

              <div className="dn-chart-note">
                <span>ⓘ</span>
                <p>
                  Each skill is the average accuracy of your moves in
                  that situation. A skill needs at least 8 such moves
                  to show a number.
                </p>
              </div>
            </section>
              <section className="dn-overview">
            <div className="dn-section-heading">
              <div>
                <span className="dn-kicker">AT A GLANCE</span>
                <h2>Your performance snapshot</h2>
              </div>

              <span className="dn-period-label">
                {days === "all" ? "All recorded games" : `Last ${windowLabel}`}
              </span>
            </div>

            <div className="dn-metrics">
              <MetricCard
                icon="♟"
                label="Reviewed games"
                value={current.length}
                detail="Games in this period"
              />

              <MetricCard
                icon="◎"
                label="Average accuracy"
                value={accNow !== null ? `${accNow.toFixed(1)}%` : "—"}
                detail="Across reviewed games"
              />

              <MetricCard
                icon="⌁"
                label="Leak score"
                value={`−${leakNow}`}
                detail="Estimated points lost"
              />

              <MetricCard
                icon="◇"
                label="Focus area"
                value={weakest?.label ?? "—"}
                detail="Lowest measured skill"
              />
            </div>
          </section>
            </div>
            <div className="dn-col">
              <section className="dn-glow dn-panel dn-leaks">
              <div className="dn-panel-heading">
                <div>
                  <span className="dn-kicker">IMPROVEMENT PRIORITIES</span>
                  <h2>Where points are slipping</h2>
                  <p>
                    Repeating habits ranked by estimated rating
                    points lost.
                  </p>
                </div>
                <span className="dn-panel-symbol">↘</span>
              </div>

              {report.leaks.length === 0 ? (
                <div className="dn-no-leaks">
                  <span>✧</span>
                  <h3>No repeating habits found</h3>
                  <p>
                    Keep playing and checking your games. New patterns
                    may appear as more games are reviewed.
                  </p>
                </div>
              ) : (
                <div className="dn-acc">
                  {report.leaks.slice(0, 6).map((leak) => {
                    const open = leak.id === openId;
                    return (
                      <div key={leak.id} className={`dn-acc-item${open ? " is-open" : ""}`}>
                        <button
                          className="dn-acc-head"
                          aria-expanded={open}
                          aria-controls={`dn-leak-${leak.id}`}
                          onClick={() => setOpenLeak(open ? "" : leak.id)}
                        >
                          <strong>{leak.title}</strong>
                          {leak.status !== "Open" && (
                            <span className={`dn-status ${leak.status === "Fixed" ? "is-fixed" : "is-working"}`}>
                              {leak.status}
                            </span>
                          )}
                          <span className="dn-points">−{leak.points}</span>
                        </button>
                        {open && (
                          <div className="dn-acc-body" id={`dn-leak-${leak.id}`}>
                            <div className="dn-acc-text">
                              <p className="dn-leak-text">
                                {leak.text} Found in {leak.games} of {report.games}{" "}
                                {report.games === 1 ? "game" : "games"}.
                              </p>
                              <div className="dn-bar" aria-hidden="true">
                                <div style={{ width: `${(leak.points / maxPoints) * 100}%` }} />
                              </div>
                            </div>
                            <button className="dn-train" onClick={() => trainLeak(leak.id)}>
                              Train this <span>→</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <p className="dn-disclaimer">
                Points are an estimate: how much winning chance each
                habit costs per game, converted to rating points.
              </p>
            </section>
              <details className="dn-glow dn-panel dn-clock-panel dn-fold">
              <summary className="dn-fold-sum"><span className="dn-fold-title">Time management<small>Accuracy by clock</small></span></summary>

              {clocks.hasClocks ? (
                <div className="dn-clock">
                  {clocks.buckets.map((bucket) => (
                    <div key={bucket.id} className="dn-clock-col">
                      <strong className="dn-clock-num">
                        {show(bucket.value)}
                        {bucket.value !== null ? "%" : ""}
                      </strong>

                      <div className="dn-clock-bar">
                        <div
                          className={`dn-tone dn-tone--${tone(bucket.value)}`}
                          style={{
                            height: `${bucket.value ?? 0}%`,
                          }}
                        />
                      </div>

                      <span>{bucket.label}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="dn-no-clocks">
                  <span>◷</span>
                  <p>
                    These games have no clock data. Games imported
                    from Lichess or Chess.com usually include it.
                  </p>
                </div>
              )}
            </details>
              <details className="dn-glow dn-panel dn-compare dn-fold">
              <summary className="dn-fold-sum"><span className="dn-fold-title">Progress tracker<small>Period comparison</small></span></summary>

              <div className="dn-compare-content">
                <div className="dn-compare-row">
                  <div>
                    <span>Leak score</span>
                    <small>Estimated points lost</small>
                  </div>

                  <div className="dn-compare-values">
                    <span className="dn-from">
                      {leakPrev !== null ? `−${leakPrev} →` : ""}
                    </span>
                    <strong
                      className={
                        leakPrev !== null && leakNow < leakPrev
                          ? "is-good"
                          : ""
                      }
                    >
                      −{leakNow}
                    </strong>
                  </div>
                </div>

                <div className="dn-compare-row">
                  <div>
                    <span>Average accuracy</span>
                    <small>Reviewed game accuracy</small>
                  </div>

                  <div className="dn-compare-values">
                    <span className="dn-from">
                      {accPrev !== null
                        ? `${accPrev.toFixed(1)} →`
                        : ""}
                    </span>
                    <strong
                      className={
                        accPrev !== null &&
                        accNow !== null &&
                        accNow > accPrev
                          ? "is-good"
                          : ""
                      }
                    >
                      {accNow !== null ? accNow.toFixed(1) : "—"}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="dn-verdict">
                <span>✧</span>
                <p>
                  {note ||
                    (days === "all"
                      ? "Choose 30 or 90 days to compare with the period before."
                      : "Not enough earlier games yet to compare.")}
                </p>
              </div>
            </details>
            </div>
          </div>
          <footer className="dn-footer">
            <span>QELVARIS <i>·</i> PLAYER DNA</span>
            <span>Built from your reviewed games</span>
          </footer>
        </>
      )}
    </div>
  );
}