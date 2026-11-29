import { useCallback, useEffect, useRef } from "react";
import { tx } from "../../i18n/pages/modes"; // QV-I18N

/* MODE CARD */

export default function ModeCard({ mode, index, onEnter }) {
  const imgRef = useRef(null);

  const soon = mode.tone === "soon";
  const baseTilt = index % 2 ? 9 : -9;

  const tilt = useCallback((ry, rx, scale) => {
    const el = imgRef.current;
    if (!el) return;

    el.style.setProperty("--ry", `${ry}deg`);
    el.style.setProperty("--rx", `${rx}deg`);
    el.style.setProperty("--s", scale);
  }, []);

  useEffect(() => {
    tilt(baseTilt, 5, 1);
  }, [baseTilt, tilt]);

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();

    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);

    tilt(x * 18, -y * 14, 1.1);
  };

  return (
    <article
      className={`gm-card${soon ? " is-soon" : ""}`}
      style={{ "--c": mode.color, "--i": index }}
      data-section={mode.section}
      onMouseMove={onMove}
      onMouseLeave={() => tilt(baseTilt, 5, 1)}
    >
      <span className="gm-badge">{tx(mode.status)}</span>

      <div className="gm-art" aria-hidden="true">
        <img
          ref={imgRef}
          src={mode.img}
          alt=""
          draggable="false"
          loading="lazy"
        />
      </div>

      <h3>{mode.label}</h3>

      <div className="gm-sep" aria-hidden="true" />

      <p>{tx(mode.description)}</p>

      <button
        type="button"
        className="gm-btn"
        disabled={soon}
        onClick={() => onEnter(mode)}
      >
        {soon ? tx("Coming soon") : tx("Enter experience")}
      </button>
    </article>
  );
}