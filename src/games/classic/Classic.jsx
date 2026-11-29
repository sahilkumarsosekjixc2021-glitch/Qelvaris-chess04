import ClassicGame from "./components/ClassicGame";
import ClassicSetup from "./components/ClassicSetup";
import { useBoardTheme } from "./boardThemes";
import useClassicGame from "./useClassicGame";
import "./ClassicNew.css";

/* Classic Missions: Play (Game Room) -> Setup -> Game -> Result.
   Logic useClassicGame.js me hai. Yahan sirf ye tay hota hai ki kaun si screen dikhe.
   onBack = Game Room par wapas (registry me backBy: "prop"). */
export default function Classic({ onBack }) {
  const g = useClassicGame();
  const bt = useBoardTheme();

  return g.phase === "setup" ? (
    <ClassicSetup g={g} bt={bt} onBack={onBack} />
  ) : (
    <ClassicGame g={g} bt={bt} onBack={onBack} />
  );
}
