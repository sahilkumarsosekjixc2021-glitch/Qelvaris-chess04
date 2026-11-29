import { supabase } from "../../lib/supabase";
import { createSseParser } from "./coachLogic";

export class CoachError extends Error {
  constructor(code, status = 0) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

// Sends the chat to /api/coach and calls onDelta(text) for every piece of the answer.
export async function streamCoach({ messages, context, lang, signal, onDelta }) {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) throw new CoachError("unauthenticated", 401);

  let res;
  try {
    res = await fetch("/api/coach", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ messages, context, lang }),
      signal,
    });
  } catch (e) {
    if (e?.name === "AbortError") throw e;
    throw new CoachError("offline", 0);
  }

  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new CoachError(j?.error?.code || `http-${res.status}`, res.status);
  }
  // `vite` alone has no /api and answers with index.html: say so instead of showing a blank error.
  if (!(res.headers.get("content-type") || "").includes("text/event-stream") || !res.body) throw new CoachError("not-available", 404);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let finished = false;
  let failure = null;
  const parser = createSseParser((ev) => {
    if (ev.t === "delta" && typeof ev.text === "string") onDelta(ev.text);
    else if (ev.t === "done") finished = true;
    else if (ev.t === "error") failure = ev.code || "coach-interrupted";
  });

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    parser.push(decoder.decode(value, { stream: true }));
  }
  if (failure) throw new CoachError(failure, 200);
  if (!finished) throw new CoachError("coach-interrupted", 200);
}
