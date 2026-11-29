// Onboarding logic (pure). Level + goal -> the first thing a new player should do.
// The Coach lessons are gone. A new player has no reviewed games yet (Leak Lab, Openings and DNA would be
// empty), so everyone starts on the Play page.
export const LEVELS = ["beginner", "improving", "experienced"];
export const GOALS = ["tactics", "openings", "endgames", "play"];

// Returns { type: "page", page }
export function firstStep() {
  return { type: "page", page: "Play" };
}
