/* Saare game modes ek hi jagah se export hote hain.
   Naya mode banao -> yahan ek line jodo -> Play/registry.jsx me ek entry. Bas. */
export { default as Classic } from "./classic/Classic";
export { hasResumableGame } from "./classic/session";
export { default as FogOfWar } from "./fog-of-war/FogOfWar";
export { default as BitFlip } from "./bitflip/BitFlip";
export { default as BioCorruption } from "./biocorruption/BioCorruption";
export { default as EchoTrace } from "./echotrace/EchoTrace";
export { default as DarkForest } from "./darkforest/DarkForest";
export { default as Chess960 } from "./chess960/Chess960";
export { default as RogueAI } from "../rogue/RogueAIMode";
