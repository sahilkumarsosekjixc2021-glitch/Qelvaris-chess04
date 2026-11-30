/* Chess960 bot ka worker: bhaari search main thread ko freeze na kare. */
import { searchBest } from "./chess960Search.js";

self.onmessage = (event) => {
  const { id, game, level } = event.data;
  let res = null;

  try {
    res = searchBest(game, level);
  } catch (error) {
    console.error("Chess960 AI worker:", error);
  }

  self.postMessage({ id, res });
};
