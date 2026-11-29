import { useEffect, useState } from "react";
import { PIECE_GLYPH, PIECE_NAMES } from "./echoConfig";
import { SOUND_IDENTITIES, playEchoSound } from "./echoSound";
import EchoIcon from "./EchoIcons";

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "∞";
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function DuelSide({ name, color, note, time, active, side }) {
  return (
    <div className={`ec-duel-side ec-duel-side--${side}${active ? " is-active" : ""}`}>
      <span className={`ec-token ec-token--${color}`} aria-hidden="true">{color === "w" ? "♔" : "♚"}{"︎"}</span>
      <span className="ec-duel-name">
        <b>{name}</b>
        <small>{note}</small>
      </span>
      <span className={`ec-clock${Number.isFinite(time) && time <= 30 ? " is-low" : ""}`}>
        <EchoIcon name="clock" />
        {formatTime(time)}
      </span>
    </div>
  );
}

export function SoundIndicator({ event, on, onToggle, reveal }) {
  const [live, setLive] = useState(false);
  useEffect(() => {
    if (!event) {
      setLive(false);
      return undefined;
    }
    setLive(true);
    const t = setTimeout(() => setLive(false), 1800);
    return () => clearTimeout(t);
  }, [event?.id]); // eslint-disable-line

  const playing = live && Boolean(event); // the echo is cleared before the timer resets
  const heard = event && (reveal ? `${PIECE_NAMES[event.piece]} sound` : "A move");

  return (
    <section className="ec-card ec-radar-card">
      <div className="ec-card-head">
        <h3>Sound feedback</h3>
        <button type="button" className={`ec-toggle${on ? " on" : ""}`} onClick={onToggle} aria-pressed={on}>
          <EchoIcon name={on ? "sound" : "mute"} />
          {on ? "On" : "Off"}
        </button>
      </div>

      <div className={`ec-radar${playing ? " live" : ""}`}>
        <i /><i /><i />
        <b aria-hidden="true">{playing && reveal ? PIECE_GLYPH[event.piece] : "?"}</b>
      </div>

      <p className="ec-heard" role="status">
        {playing ? `Echo detected: ${heard}` : heard ? `Last echo: ${heard}` : "Listening for opponent moves..."}
      </p>

      <div className="ec-sound-list">
        {Object.keys(SOUND_IDENTITIES).map((t) => (
          <button type="button" key={t} title={`Preview ${PIECE_NAMES[t]} sound`} onClick={() => playEchoSound(t, on)}>
            <span>{PIECE_GLYPH[t]}</span>
            <small>{SOUND_IDENTITIES[t].label}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

function Swatch({ opacity = 1, knight }) {
  return (
    <svg viewBox="0 0 2 1" className={`ec-fp ${knight ? "ec-fp--knight" : "ec-fp--normal"}`} style={{ opacity }} aria-hidden="true">
      {knight ? (
        <>
          <circle className="ec-ring" cx=".4" cy=".65" r=".22" />
          <circle className="ec-ring" cx="1.6" cy=".65" r=".22" />
          <path className="ec-arc" d="M.4 .65Q1 -.25 1.6 .65" />
        </>
      ) : (
        <g className="ec-feet">
          {[[0.4, 0.36], [0.62, 0.62], [1.2, 0.36], [1.42, 0.62]].map(([x, y]) => (
            <ellipse key={x} cx={x} cy={y} rx=".08" ry=".15" />
          ))}
        </g>
      )}
    </svg>
  );
}

export function FootprintLegend({ config }) {
  return (
    <section className="ec-card ec-legend-card">
      <h3>Footprint legend</h3>
      <ul className="ec-legend">
        {config.footprints.stages.map((s) => (
          <li key={s.name}>
            <Swatch opacity={s.opacity} />
            <b>{s.name}</b>
            <span>{s.maxAge === 0 ? "just moved" : `${s.maxAge} ply ago`}</span>
          </li>
        ))}
        <li>
          <Swatch knight />
          <b>knight</b>
          <span>jump arc</span>
        </li>
      </ul>
    </section>
  );
}

/* Shows your own moves in full; the opponent's moves only as sounds. */
export function EchoHistory({ log, viewer, reveal, over }) {
  const [list, setList] = useState(null);
  useEffect(() => {
    if (list) list.scrollTop = list.scrollHeight;
  }, [list, log.length]);

  return (
    <section className="ec-card ec-history-card">
      <h3>Move &amp; echo history</h3>
      <ol className="ec-history" ref={setList}>
        {log.length === 0 && <li className="empty">No moves yet.</li>}
        {log.map((e, i) => {
          const open = over || e.color === viewer;
          return (
            <li key={i} className={e.color === viewer ? "you" : "echo"}>
              <span>{Math.floor(i / 2) + 1}{e.color === "w" ? "." : "…"}</span>
              {open ? (
                <b>{e.san}</b>
              ) : (
                <b>
                  {reveal ? `${PIECE_GLYPH[e.piece]} ${PIECE_NAMES[e.piece]} sound` : "Echo detected"}
                  {e.capture ? " (impact)" : ""}
                </b>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function CapturedTray({ captured, viewer }) {
  const rows = [
    ["You captured", captured[viewer]],
    ["You lost", captured[viewer === "w" ? "b" : "w"]],
  ];
  return (
    <section className="ec-card ec-captured">
      <h3>Captured pieces</h3>
      {rows.map(([label, list]) => (
        <div className="ec-cap" key={label}>
          <small>{label}</small>
          <div>{list.length ? list.map((t, i) => <span key={i}>{PIECE_GLYPH[t]}</span>) : <em>none</em>}</div>
        </div>
      ))}
    </section>
  );
}
