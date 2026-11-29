import { mmss } from "./timeFormat";

/* Missions ki list aur har mission ka natija. Board / engine / UI ka koi code yahan nahi. */

export const MISSIONS = [
  {
    id: "safe-hands",
    title: "Safe hands",
    goal: "Win without leaving a piece hanging.",
    leak: "hanging",
    tag: "Hanging pieces",
    pauses: 2,
  },
  {
    id: "clock-calm",
    title: "Clock calm",
    goal: "Reach move 25 with 3+ minutes left.",
    leak: "time-trouble",
    tag: "Time trouble",
    pauses: 0,
  },
  {
    id: "convert-win",
    title: "Convert the win",
    goal: "Start a winning endgame and finish it.",
    leak: "endgame-conversion",
    tag: "Endgames",
    pauses: 0,
  },
  {
    id: "clean-game",
    title: "Clean game",
    goal: "Play a game and check every move before you play it.",
    leak: null,
    tag: "Any leak",
    pauses: 0,
  },
];

export const MIN_MOVES = 25;
export const CALM_SECONDS = 180;

export function missionFor(leakId) {
  return MISSIONS.find((m) => m.leak === leakId) || MISSIONS.find((m) => m.id === "clean-game");
}

export const TIME_CHOICES = [5, 10, 15];

export function userWon(result, color) {
  return (result === "1-0" && color === "w") || (result === "0-1" && color === "b");
}

export function missionOutcome(mission, { result, userColor, freeLost, clockAt25, reason }) {
  const won = userWon(result, userColor);
  const draw = result === "1/2-1/2";

  if (!mission) {
    return {
      done: false,
      title: won ? "You won" : draw ? "Draw" : "You lost",
      text: reason ? `The game ended by ${reason}.` : "The game is over.",
    };
  }

  if (mission.id === "safe-hands") {
    if (reason === "resignation") {
      return { done: false, title: "Not counted", text: "You resigned, so this mission does not count. Try again." };
    }
    if (won && freeLost === 0) {
      return { done: true, title: "Mission complete", text: "You won and never left a piece to be taken for free." };
    }
    if (won) {
      return {
        done: false,
        title: "Won, but not clean",
        text: `You won, but ${freeLost} ${freeLost === 1 ? "piece was" : "pieces were"} taken for free. A clean win is needed.`,
      };
    }
    if (freeLost === 0) {
      return { done: false, title: "Clean, but not a win", text: "No piece was lost for free, but the game was not won." };
    }
    return {
      done: false,
      title: "Not this time",
      text: `${freeLost} ${freeLost === 1 ? "piece was" : "pieces were"} taken for free. Check every piece before you move.`,
    };
  }

  if (mission.id === "clock-calm") {
    if (clockAt25 === null) {
      return { done: false, title: "Move 25 not reached", text: `The game ended before move ${MIN_MOVES}, so the clock goal could not be tested.` };
    }
    if (clockAt25 >= CALM_SECONDS) {
      return { done: true, title: "Mission complete", text: `You reached move ${MIN_MOVES} with ${mmss(clockAt25)} left.` };
    }
    return { done: false, title: "Not this time", text: `At move ${MIN_MOVES} you had ${mmss(clockAt25)} left. The goal is 3:00 or more.` };
  }

  if (mission.id === "clean-game") {
    return { done: false, pending: true, title: "Checking your game", text: "The engine is looking for mistakes. This takes a moment." };
  }

  if (won) return { done: true, title: "Mission complete", text: "You turned the winning endgame into a win." };
  if (draw) return { done: false, title: "Not converted", text: "The winning endgame ended in a draw." };
  return { done: false, title: "Not converted", text: "The winning endgame was lost." };
}

export function cleanOutcome(userMoves) {
  const bad = userMoves.filter((m) => m.cat === "Mistake" || m.cat === "Blunder").length;
  return bad === 0
    ? { done: true, title: "Mission complete", text: "No mistakes and no blunders. Every move held up." }
    : {
        done: false,
        title: "Not this time",
        text: `${bad} ${bad === 1 ? "move was a mistake or blunder" : "moves were mistakes or blunders"}. Check the turning point below.`,
      };
}
