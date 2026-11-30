import { useEffect, useMemo, useState } from "react";
import { Chess } from "chess.js";
import Board from "../Board";
import { CATALOG, LEVELS } from "../library/openingCatalog";
import { READY_NAMES } from "../explorer/openingRegistry";
import { getMiddlegames } from "../middlegames/middlegameBuild";
import { loadProgress } from "../middlegames/lessonStorage";
import "../middlegames/LabPages.css";
import "./Repertoire.css";

// My Repertoire: White aur Black ke khaane (slots). Har khaane mein library se opening jodo / hatao.
// Save wahi purani list hai (opening ke naam), isliye pehle se saved openings bani rehti hain.

const SHELVES = [
  {
    side: "White",
    title: "As White",
    slots: [
      { fam: "1.e4", title: "Starting with 1.e4" },
      { fam: "1.d4", title: "Starting with 1.d4" },
      { fam: "Flank", title: "Flank openings" },
    ],
  },
  {
    side: "Black",
    title: "As Black",
    slots: [
      { fam: "1.e4", title: "Against 1.e4" },
      { fam: "1.d4", title: "Against 1.d4" },
      { fam: "Flank", title: "Against flank openings" },
    ],
  },
]
  .map((shelf) => ({
    ...shelf,
    slots: shelf.slots
      .map((slot) => ({
        ...slot,
        id: `${shelf.side}-${slot.fam}`,
        options: CATALOG.filter((o) => o.side === shelf.side && o.fam === slot.fam).sort(
          (a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level)
        ),
      }))
      // Jis khaane ke liye library mein koi opening hi nahi, wo nahi dikhta
      .filter((slot) => slot.options.length > 0),
  }));

const ALL_SLOTS = SHELVES.flatMap((shelf) => shelf.slots);

const FEN_CACHE = new Map();
function fenFor(moves) {
  if (!FEN_CACHE.has(moves)) {
    const chess = new Chess();
    for (const san of moves.replace(/\d+\./g, " ").trim().split(/\s+/)) {
      try {
        if (!chess.move(san)) break;
      } catch {
        break;
      }
    }
    FEN_CACHE.set(moves, chess.fen());
  }
  return FEN_CACHE.get(moves);
}

function Preview({ opening }) {
  return (
    <div className="lx-board rp-board" aria-hidden="true">
      <Board fen={fenFor(opening.moves)} flipped={opening.side === "Black"} showCoords={false} />
    </div>
  );
}

function SavedOpening({ opening, lessons, progress, onOpen, onLesson, onRemove }) {
  const done = lessons.filter((m) => progress[m.id]).length;
  const nextLesson = lessons.find((m) => !progress[m.id]) || lessons[0];
  const ready = READY_NAMES.includes(opening.name);

  return (
    <article className="rp-item">
      <Preview opening={opening} />
      <div className="rp-item-text">
        <span className="lx-mut">{opening.eco} · {opening.level} · {opening.style}</span>
        <h4>{opening.name}</h4>
        <span className="rp-moves">{opening.moves}</span>
        {lessons.length > 0 && (
          <div className="rp-meter">
            <span className="lx-bar"><span style={{ width: `${(done / lessons.length) * 100}%` }} /></span>
            <span className="lx-mut">{done}/{lessons.length} {lessons.length === 1 ? "lesson" : "lessons"}</span>
          </div>
        )}
        <div className="rp-actions">
          <button type="button" className="lx-gold" disabled={!ready} onClick={() => onOpen(opening.name)}>
            {ready ? "Study →" : "Coming soon"}
          </button>
          {nextLesson && (
            <button type="button" className="lx-line" onClick={() => onLesson(nextLesson.id)}>
              Middlegame lesson
            </button>
          )}
          <button type="button" className="lx-line rp-remove" aria-label={`Remove ${opening.name}`} onClick={() => onRemove(opening.name)}>
            Remove
          </button>
        </div>
      </div>
    </article>
  );
}

function Picker({ slot, options, onAdd, onClose }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = options.filter((o) => `${o.name} ${o.eco} ${o.moves} ${o.level} ${o.style}`.toLowerCase().includes(q));

  return (
    <div className="rp-picker" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="rp-picker-top">
        <input
          autoFocus
          type="text"
          aria-label={`Search openings: ${slot.title}`}
          placeholder="Search name, ECO or move"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="button" className="lx-line" onClick={onClose}>Close</button>
      </div>
      {shown.length === 0 ? (
        <p className="lx-mut">No opening matches your search.</p>
      ) : (
        <ul>
          {shown.map((o, i) => (
            <li key={o.name} style={{ "--i": Math.min(i, 8) }}>
              <Preview opening={o} />
              <div>
                <b>{o.name}</b>
                <span className="lx-mut">{o.level} · {o.moves}</span>
              </div>
              <button type="button" className="lx-line lx-line--gold" aria-label={`Add ${o.name}`} onClick={() => onAdd(o.name)}>+ Add</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Repertoire({ savedIds, onToggleSave, onOpen, onLesson, onTree }) {
  const [openSlot, setOpenSlot] = useState("");
  const [removed, setRemoved] = useState("");
  const [progress, setProgress] = useState({});

  useEffect(() => {
    let alive = true;
    loadProgress().then((p) => alive && setProgress(p));
    return () => {
      alive = false;
    };
  }, []);

  const lessonsByOpening = useMemo(() => {
    const map = new Map();
    for (const m of getMiddlegames().list) {
      if (!map.has(m.opening)) map.set(m.opening, []);
      map.get(m.opening).push(m);
    }
    return map;
  }, []);

  const covered = ALL_SLOTS.filter((slot) => slot.options.some((o) => savedIds.includes(o.name))).length;
  const percent = ALL_SLOTS.length ? Math.round((covered / ALL_SLOTS.length) * 100) : 0;
  // Purane saved naam jo ab library mein nahi hain, wo bhi dikhte hain taaki hata sako
  const others = savedIds.filter((name) => !CATALOG.some((o) => o.name === name));

  function add(name) {
    setRemoved("");
    setOpenSlot("");
    if (!savedIds.includes(name)) onToggleSave(name);
  }

  function remove(name) {
    setRemoved(name);
    onToggleSave(name);
  }

  return (
    <div className="lx rp">
      <header className="lx-head">
        <div>
          <h2>
            My <span>Repertoire</span>
          </h2>
          <p>Fill each section: what you play as White, and your answers as Black.</p>
        </div>
        <div className="rp-summary">
          <div className="rp-ring" role="img" aria-label={`${covered} of ${ALL_SLOTS.length} sections covered`} style={{ "--lx-p": `${percent}%` }}>
            <b>{covered}/{ALL_SLOTS.length}</b>
          </div>
          <div>
            <b>sections covered</b>
            <span className="lx-mut">{savedIds.length} saved {savedIds.length === 1 ? "opening" : "openings"}</span>
          </div>
        </div>
      </header>

      {removed && !savedIds.includes(removed) && (
        <div className="lx-strip" role="status">
          <div>
            <b>{removed} removed</b>
          </div>
          <div className="lx-strip-actions">
            <button type="button" className="lx-line lx-line--gold" onClick={() => add(removed)}>Undo</button>
          </div>
        </div>
      )}

      <div className="rp-shelves">
        {SHELVES.map((shelf, s) => (
          <section className="lx-panel rp-shelf" key={shelf.side} style={{ "--i": s }}>
            <h3>
              <i className={`rp-dot is-${shelf.side.toLowerCase()}`} aria-hidden="true" />
              {shelf.title}
            </h3>

            {shelf.slots.map((slot) => {
              const mine = slot.options.filter((o) => savedIds.includes(o.name));
              const rest = slot.options.filter((o) => !savedIds.includes(o.name));
              const open = openSlot === slot.id;
              const suggestion = rest[0];

              return (
                <div className={`rp-slot ${mine.length ? "is-filled" : ""}`} key={slot.id}>
                  <div className="rp-slot-head">
                    <span className="lx-kicker">{slot.title}</span>
                    {mine.length > 0 && rest.length > 0 && !open && (
                      <button type="button" className="lx-line lx-line--gold rp-small" onClick={() => setOpenSlot(slot.id)}>+ Add another</button>
                    )}
                  </div>

                  {mine.map((o) => (
                    <SavedOpening
                      key={o.name}
                      opening={o}
                      lessons={lessonsByOpening.get(o.name) || []}
                      progress={progress}
                      onOpen={onOpen}
                      onLesson={onLesson}
                      onRemove={remove}
                    />
                  ))}

                  {!mine.length && !open && suggestion && (
                    <div className="rp-empty">
                      <Preview opening={suggestion} />
                      <div>
                        <span className="lx-mut">Empty · suggested</span>
                        <b>{suggestion.name}</b>
                        <span className="rp-moves">{suggestion.moves}</span>
                        <div className="rp-actions">
                          <button type="button" className="lx-gold" onClick={() => add(suggestion.name)}>+ Add this</button>
                          {rest.length > 1 && (
                            <button type="button" className="lx-line" onClick={() => setOpenSlot(slot.id)}>Choose another</button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {open && <Picker slot={slot} options={rest} onAdd={add} onClose={() => setOpenSlot("")} />}
                </div>
              );
            })}
          </section>
        ))}
      </div>

      {others.length > 0 && (
        <section className="lx-panel lx-history">
          <h3>Other saved</h3>
          <ul>
            {others.map((name) => (
              <li key={name}>
                <b>{name}</b>
                <button type="button" className="lx-line" onClick={() => remove(name)}>Remove</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="lx-strip">
        <div>
          <span>Not sure what to pick? Start from the openings you already play.</span>
        </div>
        <div className="lx-strip-actions">
          <button type="button" className="lx-line lx-line--gold" onClick={onTree}>See your opening tree →</button>
        </div>
      </div>
    </div>
  );
}
