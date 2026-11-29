import { useEffect, useState } from "react";
import GameModes from "./hub/GameModes";
import ModeShell from "./ModeShell";
import PlayLoading from "./PlayLoading";
import { MODES } from "./registry";
import usePlayRoute from "./usePlayRoute";
import "./PlayShell.css";

/* QV-PERF: loading screen kam se kam itne ms (0 = sirf jab tak sach me load ho raha ho) */
const MIN_LOAD_MS = 0; // pehle 1200

/* Play page = sirf router. Game room (hub) ya koi ek mode dikhata hai.
   Modes ki list: registry.jsx.   Kaun sa screen: usePlayRoute.js.   Common dibba: ModeShell.jsx */
export default function Play() {
  const { selected, open, backToHub } = usePlayRoute();
  const [ready, setReady] = useState(MIN_LOAD_MS <= 0);

  useEffect(() => {
    if (ready) return undefined;
    const t = setTimeout(() => setReady(true), MIN_LOAD_MS);
    return () => clearTimeout(t);
  }, [ready]);

  if (!ready) return <PlayLoading />;

  const active = MODES.find((mode) => mode.Screen && mode.section === selected);

  if (active) {
    const { Screen, screenProps, shellClass } = active;

    return (
      <ModeShell className={shellClass}>
        {/* Har mode ko onBack milta hai, taaki unka Exit button kaam kare */}
        <Screen {...screenProps} onBack={backToHub} />
      </ModeShell>
    );
  }

  return (
    <GameModes
      modes={MODES}
      onEnter={(mode) => {
        if (!mode || mode.tone !== "live") return;
        open(mode.section);
      }}
    />
  );
}
