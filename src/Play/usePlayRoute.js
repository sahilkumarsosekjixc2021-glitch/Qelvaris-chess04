import { useEffect, useState } from "react";
import { MODES } from "./registry";

/* Play page abhi kaun si screen par hai ("hub" ya kisi mode ka section).
   Mode ki list registry.jsx se aati hai, yahan koi mode ka naam likha nahi hai. */

const PLAYABLE = MODES.filter((mode) => mode.Screen);

/* "fog-of-war", "Echo-Trace", "echotrace", "all"... kisi bhi naam se asli section (ya "hub") */
export function resolveSection(name) {
  const key = String(name || "all").toLowerCase().trim();
  const hit = PLAYABLE.find(
    (mode) => mode.section === key || (mode.aliases || []).includes(key)
  );

  return hit ? hit.section : "hub";
}

/* QV-RESUME: adhoora game bacha ho to refresh ke baad seedha usi mode me khule */
function firstScreen() {
  const resume = PLAYABLE.find((mode) => mode.canResume && mode.canResume());
  return resume ? resume.section : "hub";
}

export default function usePlayRoute() {
  const [selected, setSelected] = useState(firstScreen);

  useEffect(() => {
    const onSubnavigate = (event) => {
      const detail = event.detail || {};

      if (detail.page !== "Play") return;

      setSelected(resolveSection(detail.section));
    };

    window.addEventListener("qelvaris-subnavigate", onSubnavigate);

    return () => {
      window.removeEventListener("qelvaris-subnavigate", onSubnavigate);
    };
  }, []);

  return {
    selected,
    open: (name) => setSelected(resolveSection(name)),
    backToHub: () => setSelected("hub"),
  };
}
