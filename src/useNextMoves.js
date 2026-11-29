import { useEffect, useState } from "react";
import { cachedNextMoves, fetchNextMoves } from "./nextMovesCore";

const idle = { status: "idle", data: null, error: "" };

/*
  fen badalne par stats laata hai (thoda ruk ke, taaki arrow keys se chalte waqt har step par request na jaye).
  Naya data aane tak purana dikhta rehta hai, isliye bars jhapakte nahi.
  status: idle | loading | ready | empty | error
*/
export function useNextMoves(fen, { db = "lichess", enabled = true } = {}) {
  const [state, setState] = useState(idle);

  useEffect(() => {
    if (!enabled || !fen) {
      setState(idle);
      return undefined;
    }

    const hit = cachedNextMoves(fen, db);
    if (hit) {
      setState({ status: hit.moves.length ? "ready" : "empty", data: hit, error: "" });
      return undefined;
    }

    const controller = new AbortController();
    setState((prev) => ({ status: "loading", data: prev.data, error: "" }));

    const timer = setTimeout(async () => {
      try {
        const data = await fetchNextMoves(fen, db, controller.signal);
        if (controller.signal.aborted) return;
        setState({ status: data.moves.length ? "ready" : "empty", data, error: "" });
      } catch (error) {
        if (error?.name === "AbortError") return;
        setState({ status: "error", data: null, error: error?.code || "error" });
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [fen, db, enabled]);

  return state;
}
