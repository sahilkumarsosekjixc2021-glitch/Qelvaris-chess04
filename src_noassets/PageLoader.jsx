import { useEffect, useState } from "react";
import { LOADER_IMAGES } from "./Loaderimages";
import "./PageLoader.css";

/* ------------------------------------------------------------------
   PageLoader = Today wali exact loading screen, har page ke liye.

   Props:
   - page:     page ka naam ("dna", "review", ...). Image loaderImages.js se aati hai.
   - image:    (optional) seedha koi image dena ho to; ye page se upar chalta hai.
   - title:    bada text.
   - messages: neeche ki chhoti lines (har tickMs par badalti hain).
------------------------------------------------------------------ */
export default function PageLoader({
  page,
  image,
  title = "Preparing your chess journey...",
  messages = ["Loading your page"],
  tickMs = 800,
}) {
  const src = image || LOADER_IMAGES[page] || LOADER_IMAGES.default;

  const [broken, setBroken] = useState(false);
  const [ratio, setRatio] = useState(null);
  const [i, setI] = useState(0);

  /* neeche ki line har tickMs par badalti rahegi */
  useEffect(() => {
    if (messages.length < 2) return undefined;
    const t = setInterval(() => setI((n) => (n + 1) % messages.length), tickMs);
    return () => clearInterval(t);
  }, [messages.length, tickMs]);

  return (
    <div className="ql-page">
      <div className="ql-loading" role="status" aria-live="polite">
        <div
          className="ql-stage"
          aria-hidden="true"
          style={ratio ? { aspectRatio: ratio } : undefined}
        >
          <i className="ql-orbit o1" />
          <i className="ql-orbit o2" />
          <i className="ql-orbit o3" />
          {broken ? (
            <div className="ql-fallback">♚</div>
          ) : (
            <img
              src={src}
              alt=""
              draggable="false"
              onLoad={(e) => {
                const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
                if (w && h) setRatio(`${w} / ${h}`);
              }}
              onError={() => {
                console.warn("Loader image load nahi hui: src/assets/ mein file check karo");
                setBroken(true);
              }}
            />
          )}
        </div>

        <p className="ql-title">{title}</p>

        <p className="ql-sub" aria-hidden="true">
          <span key={i}>{messages[i]}</span>
        </p>

        <div className="ql-bar" aria-hidden="true">
          <i />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   usePageLoaderDelay = loader kam se kam itni der (ms) dikhega,
   data jaldi aa jaye tab bhi. 0 doge to sirf real loading tak.
------------------------------------------------------------------ */
export function usePageLoaderDelay(ms = 1200) {
  const [done, setDone] = useState(ms <= 0);

  useEffect(() => {
    if (done) return undefined;
    const t = setTimeout(() => setDone(true), ms);
    return () => clearTimeout(t);
  }, [done, ms]);

  return done;
}