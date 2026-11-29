import { playSound } from "../../sound";

/* Game khatam hua ya nahi, aur check ki awaaz. Chess object bahar se aata hai. */

export function gameEnd(chess) {
  if (chess.isCheckmate()) {
    return {
      result: chess.turn() === "w" ? "0-1" : "1-0",
      reason: "checkmate",
    };
  }

  if (chess.isStalemate()) {
    return {
      result: "1/2-1/2",
      reason: "stalemate",
    };
  }

  if (chess.isDraw()) {
    return {
      result: "1/2-1/2",
      reason: "a draw",
    };
  }

  return null;
}

export function playCheckSound(chess) {
  if (!chess || chess.isCheckmate()) return;

  if (chess.isCheck()) {
    playSound("check");
  }
}
