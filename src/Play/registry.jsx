import {
  BioCorruption,
  BitFlip,
  Chess960,
  Classic,
  DarkForest,
  EchoTrace,
  FogOfWar,
  RogueAI,
  hasResumableGame,
} from "../games/index.js";

/* PLAY KE SAARE MODES YAHAN. Naya mode = yahan ek entry (aur games/index.js me ek export line).

   Card ke liye   : label, description, status, tone ("live" / "soon"), img, color
   Naam           : section = asli id.  aliases = jo doosre naam se bhi khul sake (qelvaris-subnavigate)
   Chalane ke liye: Screen = component (na ho to card "Coming soon" rahega)
                    screenProps = component ko fixed props
                    backBy: "shell" = upar "← All game modes" link shell dikhaye
                            "prop"  = component khud onBack se wapas bulaye
   Extra          : shellClass = shell ko extra css class
                    canResume = true de to refresh ke baad seedha isi mode me khule */
export const MODES = [
  {
    section: "classic",
    aliases: ["classic-missions"],
    label: "Classic Missions",
    description: "Classic chess · Play against AI",
    status: "LIVE",
    tone: "live",
    img: "/modes/classic.jpg",
    color: "#ffb52e",
    Screen: Classic,
    backBy: "prop",
    canResume: hasResumableGame,
  },
  {
    section: "chess960",
    aliases: ["chess-960", "fischer-random", "freestyle", "phantom-chess"],
    label: "Chess960",
    description: "Freestyle · Fischer Random",
    status: "LIVE",
    tone: "live",
    img: "/modes/phantom-chess.jpg", /* pehle Phantom wala card tha. Chess960 ki apni image ho to yahan badal do */
    color: "#7cc0ff",
    Screen: Chess960,
    backBy: "prop",
  },
  {
    section: "fog",
    aliases: ["fog-of-war"],
    label: "Fog of War",
    description: "Vision · Strategy",
    status: "LIVE",
    tone: "live",
    img: "/modes/fog.jpg",
    color: "#22e6ff",
    Screen: FogOfWar,
    backBy: "prop",
    shellClass: "pl-fog-shell",
  },
  {
    section: "bitflip",
    aliases: ["bit-flip", "bitflip-chess"],
    label: "BitFlip Chess",
    description: "Chaos · Strategy",
    status: "LIVE",
    tone: "live",
    img: "/modes/bitflip.jpg",
    color: "#ff4fd8",
    Screen: BitFlip,
    backBy: "prop",
  },
  {
    section: "biocorruption",
    aliases: ["bio-corruption"],
    label: "BioCorruption",
    description: "Survival · Strategy",
    status: "LIVE",
    tone: "live",
    img: "/modes/biocorruption.jpg",
    color: "#3dff7a",
    Screen: BioCorruption,
    backBy: "shell",
  },
  {
    section: "echo-trace",
    aliases: ["echotrace"],
    label: "Echo-Trace",
    description: "Footprints · Deception",
    status: "LIVE",
    tone: "live",
    img: "/modes/echo-trace.jpg",
    color: "#b388ff",
    Screen: EchoTrace,
    screenProps: { playerColor: "w", mode: "bot" },
    backBy: "shell",
  },
  {
    section: "rogue-ai",
    label: "Rogue AI",
    aliases: ["rogue", "rogue-ai-chess"],
    description: "Glitches · Adaptation",
    status: "LIVE",
    tone: "live",
    img: "/modes/rogue-ai.jpg",
    color: "#ff5a3c",
    Screen: RogueAI,
    backBy: "prop",
  },
  {
    section: "dark-forest",
    aliases: ["darkforest", "dark-forest-chess"],
    label: "Dark Forest",
    description: "Traps · Survival",
    status: "LIVE",
    tone: "live",
    img: "/modes/dark-forest.jpg",
    color: "#2bffc0",
    Screen: DarkForest,
    backBy: "prop",
  },
];
