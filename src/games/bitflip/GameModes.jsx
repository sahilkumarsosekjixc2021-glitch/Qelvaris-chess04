import { useCallback, useEffect, useRef, useState } from "react";
import queenArt from "../../assets/queen-clear.webp";
import { tx } from "../../i18n/pages/modes"; // QV-I18N
import ModeCard from "./ModeCard";
import MatrixRain from "../MatrixRain";
import "./GameModes.css";

/* Game Room (carousel). Sirf cards dikhata hai aur "Enter" par onEnter(mode) bolta hai.
   Kaun sa mode hai / kya khulega: ye sab Play/registry.jsx me hai, yahan nahi. */

/* MAIN GAME ROOM */

export default function GameModes({ modes, onEnter }) {
  const track = useRef(null);

  const [ui, setUi] = useState({
    active: 0,
    atStart: true,
    atEnd: false,
    left: 0,
    width: 100,
  });

  const live = modes.filter((m) => m.tone === "live").length;

  /* OPEN GAME */

  const handleEnter = (mode) => {
    if (mode.tone === "soon") return;

    onEnter?.(mode);
  };

  /* CAROUSEL */

  const step = () => {
    const el = track.current;
    const first = el?.firstElementChild;

    if (!first) return 1;

    return (
      first.offsetWidth +
      (parseFloat(getComputedStyle(el).columnGap) || 16)
    );
  };

  const sync = useCallback(() => {
    const el = track.current;
    if (!el) return;

    const max = el.scrollWidth - el.clientWidth;
    const p = el.clientWidth / el.scrollWidth;
    const atEnd = el.scrollLeft > max - 4;

    setUi({
      active: atEnd
        ? modes.length - 1
        : Math.round(el.scrollLeft / step()),
      atStart: el.scrollLeft < 4,
      atEnd,
      width: p * 100,
      left:
        max > 0
          ? (el.scrollLeft / max) * (1 - p) * 100
          : 0,
    });
  }, [modes.length]);

  useEffect(() => {
    sync();

    window.addEventListener("resize", sync);

    return () => {
      window.removeEventListener("resize", sync);
    };
  }, [sync]);

  const go = (dir) => {
    track.current?.scrollBy({
      left: dir * step(),
      behavior: "smooth",
    });
  };

  const goTo = (i) => {
    track.current?.scrollTo({
      left: i * step(),
      behavior: "smooth",
    });
  };

  const onKey = (e) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      go(1);
    }

    if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(-1);
    }
  };

  /* GAME ROOM SCREEN */

  return (
    <section className="gm" aria-label={tx("Qelvaris game room")}>

      <MatrixRain />

      <div className="gm-hero">
        <div>
          <div className="gm-k">
            {tx("Qelvaris · The Game Room")}</div>

          <h1>
            {tx("Beyond the")}<br />
            <span>{tx("ordinary game.")}</span>
          </h1>

          <div className="gm-meta">
            {tx("{n} game experiences · {live} live · {soon} soon", { n: modes.length, live, soon: modes.length - live })}
          </div>
        </div>

        <div className="gm-queen" aria-hidden="true">
          <i className="gm-queen-ring r1" />
          <i className="gm-queen-ring r2" />

          <img
            src={queenArt}
            alt=""
            draggable="false"
          />
        </div>
      </div>

      <div className="gm-sec">
        <div>
          <div className="gm-k gm-k-sm">
            {tx("Select your experience")}</div>

          <h2>{tx("Choose your game mode")}</h2>
        </div>

        <div className="gm-k gm-k-sm">
          {tx("{n} experiences", { n: modes.length })}
        </div>
      </div>

      <div className="gm-car">

        <button
          type="button"
          className={`gm-nav gm-prev${ui.atStart ? " off" : ""}`}
          aria-label={tx("Previous mode")}
          onClick={() => go(-1)}
        >
          &#8249;
        </button>

        <div
          className="gm-track"
          ref={track}
          onScroll={sync}
          onKeyDown={onKey}
          tabIndex={0}
          role="region"
          aria-roledescription="carousel"
          aria-label={tx("Game modes")}
        >
          {modes.map((m, i) => (
            <ModeCard
              key={m.section}
              mode={m}
              index={i}
              onEnter={handleEnter}
            />
          ))}
        </div>

        <button
          type="button"
          className={`gm-nav gm-next${ui.atEnd ? " off" : ""}`}
          aria-label={tx("Next mode")}
          onClick={() => go(1)}
        >
          &#8250;
        </button>

      </div>

      <div className="gm-bar" aria-hidden="true">
        <i
          style={{
            width: `${ui.width}%`,
            left: `${ui.left}%`,
          }}
        />
      </div>

      <div className="gm-pager">
        {modes.map((m, i) => (
          <button
            key={m.section}
            type="button"
            className={`gm-dot${ui.active === i ? " on" : ""}`}
            aria-label={tx("Go to {name}", { name: m.label })}
            aria-current={ui.active === i}
            onClick={() => goTo(i)}
          />
        ))}
      </div>

    </section>
  );
}
