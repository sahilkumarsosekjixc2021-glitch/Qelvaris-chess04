import { PERSONALITIES, LEVELS } from "../bot";
import { MISSIONS, TIME_CHOICES } from "../missions";
import { ThemePicker } from "../boardThemes";
import CIcon from "./ClassicIcons";
import ClassicHeader from "./ClassicHeader";

export const ACCENT = { solid: "#7fb59a", attacker: "#e5484d", trickster: "#8e6bd8" };
const BOT_GLYPH = { solid: "♜", attacker: "♞", trickster: "♝" };
const LEVEL_NAMES = ["Beginner", "Easy", "Casual", "Medium", "Strong", "Hard", "Expert", "Master"];

/* Setup screen: Fog of War jaisa 3 column (left info, beech mein choices, right summary + start) */
export default function ClassicSetup({ g, bt, onBack }) {
  const mission = g.mission;
  const bot = PERSONALITIES.find((p) => p.id === g.personality);
  const acc = ACCENT[g.personality] || ACCENT.solid;

  return (
    <main className="cl-page cl-setup" style={{ ...bt.vars, "--acc": acc }}>
      <div className="cl-wrap">
        <ClassicHeader pill="Missions" onCrumb={onBack} onExit={onBack} bt={bt} />

        <div className="cl-grid">
          <aside className="cl-col">
            <section className="cl-card cl-focus">
              <h3>YOUR MISSION</h3>
              <div className="cl-opp-card">
                <span className="cl-big"><CIcon n="target" /></span>
                <div>
                  <b>{mission ? mission.title : "Open play"}</b>
                  <small>{mission ? mission.tag : "No goal. A normal game."}</small>
                </div>
              </div>
              {mission && mission.pauses > 0 && <p className="cl-quote">Safety pause: {mission.pauses} per game</p>}
            </section>
            <section className="cl-card cl-focus">
              <h3>YOUR OPPONENT</h3>
              <div className="cl-opp-card">
                <span className="cl-av cl-av--acc">{BOT_GLYPH[g.personality]}&#xFE0E;</span>
                <div>
                  <b>{bot ? bot.label : ""} bot</b>
                  <small>Level {g.level} {"\u2022"} {LEVEL_NAMES[g.level - 1]}</small>
                </div>
              </div>
              <p className="cl-quote">{bot ? bot.text : ""}</p>
            </section>
          </aside>

          <section className="cl-card cl-main">
            <h1>New game</h1>

            <div className="cl-field">
              <p className="cl-lbl">Mission</p>
              <div className="cl-missions">
                {MISSIONS.map((m) => (
                  <button key={m.id} type="button" className="cl-mission" aria-pressed={g.missionId === m.id} onClick={() => g.setMissionId(m.id)}>
                    <span className="cl-mission-top">
                      <b>{m.title}</b>
                      {g.recommended && g.recommended.id === m.id && <span className="cl-rec">Recommended</span>}
                    </span>
                    <small>{m.goal}</small>
                  </button>
                ))}
                <button type="button" className="cl-mission cl-mission--open" aria-pressed={g.missionId === "open"} onClick={() => g.setMissionId("open")}>
                  <span className="cl-mission-top"><b>Open play</b></span>
                  <small>No mission. Just play.</small>
                </button>
              </div>
            </div>

            <div className="cl-field">
              <p className="cl-lbl">Bot style</p>
              <div className="cl-bots">
                {PERSONALITIES.map((p) => (
                  <button key={p.id} type="button" className="cl-bot" style={{ "--c": ACCENT[p.id] }} aria-pressed={g.personality === p.id} onClick={() => g.setPersonality(p.id)}>
                    <span className="cl-bot-av">{BOT_GLYPH[p.id]}&#xFE0E;</span>
                    <b>{p.label}</b>
                    <small>{p.text}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="cl-pair">
            <div className="cl-field">
              <p className="cl-lbl">Level <em>{LEVEL_NAMES[g.level - 1]}</em></p>
              <div className="cl-levels">
                {LEVELS.map((_, i) => (
                  <button key={i} type="button" className="cl-chip" title={LEVEL_NAMES[i]} aria-pressed={g.level === i + 1} onClick={() => g.setLevel(i + 1)}>{i + 1}</button>
                ))}
              </div>
            </div>

            <div className="cl-field">
              <p className="cl-lbl">Time</p>
              <div className="cl-chips">
                {TIME_CHOICES.map((t) => (
                  <button key={t} type="button" className="cl-chip" aria-pressed={g.minutes === t} onClick={() => g.setMinutes(t)}>{t} min</button>
                ))}
              </div>
            </div>
            </div>
          </section>

          <aside className="cl-col">
            <section className="cl-card cl-summary">
              <h3>YOUR MATCH</h3>
              <dl>
                <div><dt>Mission</dt><dd>{mission ? mission.title : "Open play"}</dd></div>
                <div><dt>Opponent</dt><dd>{bot ? bot.label : ""} bot</dd></div>
                <div><dt>Level</dt><dd>{g.level} • {LEVEL_NAMES[g.level - 1]}</dd></div>
                <div><dt>Time</dt><dd>{g.minutes} min</dd></div>
              </dl>
            </section>

            {g.botError && <p className="cl-error" role="alert">{g.botError}</p>}

            <button type="button" className="cl-start" onClick={g.start} disabled={g.starting}>
              {g.starting ? "Starting…" : "Start mission →"}
            </button>
          </aside>
        </div>
      </div>
    </main>
  );
}
