import { userFromToken, rateLimitOk, getSubscriptionRow } from "./_lib/db.js";
import { isEntitled } from "./_lib/subscriptionLogic.js";
import { fail, bearer, rawBody, log } from "./_lib/http.js";
import { validateRequest, buildSystemPrompt, limitsFor, anthropicDeltas, sseLine, upstreamError } from "./_lib/coachCore.js";

// POST /api/coach   { messages: [{role, content}], context: {...facts}, lang }
// Answers as a server-sent-event stream:  data: {"t":"delta","text":"..."}  ...  data: {"t":"done"}
// The Anthropic key only ever lives here (ANTHROPIC_API_KEY in Vercel). The browser never sees it.

const API_URL = "https://api.anthropic.com/v1/messages";
const MAX_TOKENS = 450;

export default async function handler(req, res) {
  if (req.method !== "POST") return fail(res, 405, "method-not-allowed", "Use POST.");
  if (!process.env.ANTHROPIC_API_KEY) return fail(res, 503, "not-configured", "The coach is not switched on yet.");

  const jwt = bearer(req);
  if (!jwt) return fail(res, 401, "unauthenticated", "Sign in first.");
  let user;
  try { user = await userFromToken(jwt); } catch { return fail(res, 503, "auth-unavailable", "Try again shortly."); }
  if (!user) return fail(res, 401, "unauthenticated", "Sign in first.");

  let body;
  try {
    body = JSON.parse(await rawBody(req, 64 * 1024));
  } catch (e) {
    return e?.code === "too-large" ? fail(res, 413, "too-large", "Request is too big.") : fail(res, 400, "invalid-json", "Send valid JSON.");
  }
  const v = validateRequest(body);
  if (!v.ok) return fail(res, 400, v.code, v.message);
  const { messages, context, lang } = v.value;

  // Cost control. A failure here must NOT let the request through, so it fails closed.
  let entitled = false;
  try { entitled = isEntitled(await getSubscriptionRow(user.id)); } catch { /* no subscription table or row: treat as free */ }
  const limits = limitsFor(entitled, process.env);
  try {
    if (!(await rateLimitOk(`coach:${user.id}`, limits.perMinute, 60))) return fail(res, 429, "rate-limited", "You are going fast. Wait a minute.");
    if (!(await rateLimitOk(`coachd:${user.id}`, limits.perDay, 86400))) return fail(res, 429, "daily-limit", "You have used today's coach messages. They reset tomorrow.");
  } catch (e) {
    log("error", "coach rate limit failed", { message: e.message });
    return fail(res, 503, "unavailable", "Try again shortly.");
  }

  const controller = new AbortController();
  res.on("close", () => { if (!res.writableEnded) controller.abort(); }); // the player closed the tab: stop paying for tokens

  let upstream;
  try {
    upstream = await fetch(API_URL, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: process.env.COACH_MODEL || "claude-haiku-5-5",
        max_tokens: MAX_TOKENS,
        system: buildSystemPrompt({ lang, context }),
        messages,
        stream: true,
      }),
      signal: controller.signal,
    });
  } catch (e) {
    log("error", "coach upstream unreachable", { message: e.message });
    return fail(res, 502, "coach-unavailable", "The coach could not answer. Try again.");
  }
  if (!upstream.ok) {
    const info = upstreamError(upstream.status);
    log("error", "coach upstream error", { status: upstream.status });
    return fail(res, info.http, info.code, info.message);
  }

  res.statusCode = 200;
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, no-transform");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  let inTokens = null;
  let outTokens = null;
  try {
    for await (const ev of anthropicDeltas(upstream.body)) {
      if (ev.type === "text") res.write(sseLine({ t: "delta", text: ev.text }));
      else if (ev.type === "usage") inTokens = ev.input;
      else if (ev.type === "stop") outTokens = ev.output;
    }
    res.write(sseLine({ t: "done" }));
    log("info", "coach reply", { user: user.id, page: context.page, inTokens, outTokens });
  } catch (e) {
    if (!controller.signal.aborted) {
      log("error", "coach stream failed", { message: e.message, code: e.code });
      res.write(sseLine({ t: "error", code: e.code === "overloaded_error" ? "coach-busy" : "coach-interrupted" }));
    }
  }
  res.end();
}
