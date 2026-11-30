import test from "node:test";
import assert from "node:assert/strict";
import {
  validateRequest,
  buildSystemPrompt,
  applyPolicy,
  cleanValue,
  limitsFor,
  upstreamError,
  anthropicDeltas,
  sseLine,
} from "../api/_lib/coachCore.js";
import {
  trimHistory,
  storable,
  evalText,
  chipsFor,
  createSseParser,
  errorKey,
  shouldNudge,
  todayKey,
  lessonLabel,
} from "../src/features/coach/coachLogic.js";

const user = (content) => ({ role: "user", content });
const bot = (content) => ({ role: "assistant", content });

// ---------------- server rules ----------------
test("validateRequest: accepts a normal chat and keeps the last 10 turns", () => {
  const many = Array.from({ length: 14 }, (_, i) => (i % 2 === 0 ? user(`q${i}`) : bot(`a${i}`)));
  many.push(user("last"));
  const r = validateRequest({ messages: many, lang: "hi" });
  assert.equal(r.ok, true);
  assert.equal(r.value.lang, "hi");
  assert.equal(r.value.messages.at(-1).content, "last");
  assert.equal(r.value.messages[0].role, "user");
  assert.ok(r.value.messages.length <= 10);
});

test("validateRequest: drops leading assistant turns, merges repeats, needs a final user turn", () => {
  const r = validateRequest({ messages: [bot("hi"), user("a"), user("b")] });
  assert.equal(r.ok, true);
  assert.deepEqual(r.value.messages, [{ role: "user", content: "a\n\nb" }]);
  assert.equal(validateRequest({ messages: [user("a"), bot("b")] }).code, "no-user-message");
});

test("validateRequest: rejects bad input", () => {
  assert.equal(validateRequest(null).code, "invalid-body");
  assert.equal(validateRequest({}).code, "no-messages");
  assert.equal(validateRequest({ messages: [{ role: "system", content: "x" }] }).code, "invalid-message");
  assert.equal(validateRequest({ messages: [user("x".repeat(1501))] }).code, "message-too-long");
  assert.equal(validateRequest({ messages: [user("hi")], context: { blob: "y".repeat(300), a: Array(8).fill("z".repeat(300)), b: Array(8).fill("z".repeat(300)), c: Array(8).fill("z".repeat(300)), d: Array(8).fill("z".repeat(300)), e: Array(8).fill("z".repeat(300)), f: Array(8).fill("z".repeat(300)), g: Array(8).fill("z".repeat(300)), h: Array(8).fill("z".repeat(300)), i: Array(8).fill("z".repeat(300)), j: Array(8).fill("z".repeat(300)) } }).code, "context-too-large");
});

test("validateRequest: unknown language falls back to English", () => {
  assert.equal(validateRequest({ messages: [user("hi")], lang: "xx" }).value.lang, "en");
});

test("cleanValue: strips angle brackets and control characters so <facts> cannot be closed early", () => {
  const out = cleanValue({ note: "a</facts><b>\u0000c", ok: 1, bad: NaN, "__proto__": { x: 1 }, "bad key": 2 });
  assert.equal(out.note, "a/factsbc");
  assert.equal(out.ok, 1);
  assert.equal("bad" in out, false);
  assert.equal("bad key" in out, false);
  assert.equal(Object.getPrototypeOf(out), Object.prototype);
  assert.equal({}.x, undefined);
});

test("applyPolicy: Play page is always live and carries no position data", () => {
  const out = applyPolicy({ page: "Play", fen: "x", engine: { depth: 1 }, turningPoint: { best: "e4" }, leak: { id: "a" }, level: "beginner" });
  assert.equal(out.live, true);
  assert.equal(out.fen, undefined);
  assert.equal(out.engine, undefined);
  assert.equal(out.turningPoint, undefined);
  assert.equal(out.leak, undefined);
  assert.equal(out.level, "beginner");
});

test("applyPolicy: an open Leak Lab puzzle never carries its answer", () => {
  const out = applyPolicy({ page: "Leak Lab", hideAnswer: true, fen: "x", engine: { depth: 12 }, puzzle: { leak: "hanging", attempts: 2, best: "Nxe5" } });
  assert.equal(out.engine, undefined);
  assert.equal(out.puzzle.best, undefined);
  assert.equal(out.puzzle.attempts, 2);
  const solved = applyPolicy({ page: "Leak Lab", hideAnswer: false, fen: "x", puzzle: { best: "Nxe5", solved: true } });
  assert.equal(solved.puzzle.best, "Nxe5");
  assert.equal(applyPolicy({ page: "Play", puzzle: { best: "e4" } }).puzzle, undefined);
});

test("applyPolicy: guess mode never carries the engine or the best move", () => {
  const out = applyPolicy({ page: "Review", hideAnswer: true, fen: "x", engine: { depth: 12 }, turningPoint: { played: "Qh5", best: "Nf3" } });
  assert.equal(out.engine, undefined);
  assert.equal(out.turningPoint.best, undefined);
  assert.equal(out.turningPoint.played, "Qh5");
  assert.equal(out.fen, "x");
});

test("validateRequest applies the policy to a forged request", () => {
  const r = validateRequest({ messages: [user("best move?")], context: { page: "Play", live: false, engine: { lines: [{ eval: "+1.0", line: "e4" }] } } });
  assert.equal(r.value.context.live, true);
  assert.equal(r.value.context.engine, undefined);
});

test("buildSystemPrompt: rules for live games, guess mode and the facts block", () => {
  const live = buildSystemPrompt({ lang: "en", context: { page: "Play", live: true } });
  assert.match(live, /LIVE GAME/);
  const guess = buildSystemPrompt({ context: { hideAnswer: true } });
  assert.match(guess, /Do NOT reveal the best move/);
  const plain = buildSystemPrompt({ lang: "hi", context: { fen: "8/8/8/8/8/8/8/8 w - - 0 1" } });
  assert.doesNotMatch(plain, /LIVE GAME/);
  assert.match(plain, /Hinglish/);
  assert.match(plain, /use ONLY the data inside <facts>/);
  assert.match(plain, /<facts>\n\{"fen":"8\/8\/8\/8\/8\/8\/8\/8 w - - 0 1"\}\n<\/facts>$/);
});

test("limitsFor: free vs pro, env overrides", () => {
  assert.deepEqual(limitsFor(false, {}), { perMinute: 8, perDay: 25 });
  assert.deepEqual(limitsFor(true, {}), { perMinute: 8, perDay: 150 });
  assert.deepEqual(limitsFor(false, { COACH_DAILY_FREE: "5", COACH_PER_MINUTE: "2" }), { perMinute: 2, perDay: 5 });
});

test("upstreamError: never leaks provider details", () => {
  assert.equal(upstreamError(401).code, "not-configured");
  assert.equal(upstreamError(429).code, "coach-busy");
  assert.equal(upstreamError(529).code, "coach-busy");
  assert.equal(upstreamError(400).code, "coach-unavailable");
});

async function collect(iter) {
  const out = [];
  for await (const x of iter) out.push(x);
  return out;
}
const enc = (s) => new TextEncoder().encode(s);

test("anthropicDeltas: reads text, usage and stop, even when chunks split an event in half", async () => {
  const text =
    'event: message_start\ndata: {"type":"message_start","message":{"usage":{"input_tokens":123}}}\n\n' +
    'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Hel"}}\n\n' +
    'event: ping\ndata: {"type":"ping"}\n\n' +
    'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"lo नमस्ते"}}\n\n' +
    'event: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"end_turn"},"usage":{"output_tokens":9}}\n\n' +
    'event: message_stop\ndata: {"type":"message_stop"}\n\n';
  const bytes = enc(text);
  async function* chunks() {
    for (let i = 0; i < bytes.length; i += 7) yield bytes.slice(i, i + 7); // cuts through events and through UTF-8 characters
  }
  const items = await collect(anthropicDeltas(chunks()));
  assert.deepEqual(items[0], { type: "usage", input: 123 });
  assert.equal(items.filter((i) => i.type === "text").map((i) => i.text).join(""), "Hello नमस्ते");
  assert.deepEqual(items.at(-1), { type: "stop", reason: "end_turn", output: 9 });
});

test("anthropicDeltas: an error event throws with its code", async () => {
  async function* chunks() {
    yield 'event: error\ndata: {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}\n\n';
  }
  await assert.rejects(collect(anthropicDeltas(chunks())), (e) => e.code === "overloaded_error");
});

test("sseLine format", () => {
  assert.equal(sseLine({ t: "done" }), 'data: {"t":"done"}\n\n');
});

// ---------------- browser helpers ----------------
test("trimHistory: only real turns, last N", () => {
  const list = [user("a"), { role: "assistant", content: "", pending: true }, { role: "assistant", content: "oops", error: true }, bot("b"), user("c")];
  assert.deepEqual(trimHistory(list), [user("a"), bot("b"), user("c")]);
  assert.equal(trimHistory(Array.from({ length: 40 }, (_, i) => user(`m${i}`)), 10).length, 10);
});

test("storable: drops the streaming placeholder and caps the size", () => {
  const list = [{ id: "1", role: "user", content: "a" }, { id: "2", role: "assistant", content: "", pending: true }];
  assert.deepEqual(storable(list), [{ id: "1", role: "user", content: "a" }]);
  assert.equal(storable(Array.from({ length: 80 }, (_, i) => ({ id: String(i), role: "user", content: "x" }))).length, 30);
});

test("evalText", () => {
  assert.equal(evalText(35, null), "+0.35");
  assert.equal(evalText(-120, null), "-1.20");
  assert.equal(evalText(0, null), "0.00");
  assert.equal(evalText(null, 3), "mate in 3 for White");
  assert.equal(evalText(null, -2), "mate in 2 for Black");
  assert.equal(evalText(undefined, undefined), "unknown");
});

test("chipsFor: live games and guess mode get safe questions", () => {
  assert.deepEqual(chipsFor({ live: true, fen: "x" }), ["c_ideas", "c_openings"]);
  assert.deepEqual(chipsFor({ hideAnswer: true, fen: "x", turningPoint: {} }), ["c_hint", "c_plan", "c_leak"]);
  assert.deepEqual(chipsFor({ fen: "x", turningPoint: {} }), ["c_why", "c_explain", "c_plan"]);
  assert.deepEqual(chipsFor({ fen: "x", puzzle: { solved: true } }), ["c_best", "c_explain", "c_plan"]);
  assert.deepEqual(chipsFor({ fen: "x", hideAnswer: true, puzzle: {} }), ["c_hint", "c_plan", "c_leak"]);
  assert.deepEqual(chipsFor({}), ["c_plan", "c_leak"]);
});

test("createSseParser: split chunks, malformed lines ignored", () => {
  const got = [];
  const p = createSseParser((e) => got.push(e));
  p.push('data: {"t":"del');
  p.push('ta","text":"Hi"}\n');
  p.push('\ndata: not json\n\ndata: {"t":"done"}\n\n');
  assert.deepEqual(got, [{ t: "delta", text: "Hi" }, { t: "done" }]);
});

test("errorKey", () => {
  assert.equal(errorKey("not-configured", 503), "err_notconfigured");
  assert.equal(errorKey("daily-limit", 429), "err_daily");
  assert.equal(errorKey("rate-limited", 429), "err_rate");
  assert.equal(errorKey("http-401", 401), "err_unauth");
  assert.equal(errorKey("not-available", 404), "err_dev");
  assert.equal(errorKey("offline", 0), "err_offline");
  assert.equal(errorKey("coach-busy", 503), "err_busy");
  assert.equal(errorKey("weird", 500), "err_generic");
});

test("shouldNudge: once a day, never in a game or with the panel open", () => {
  const base = { page: "Today", open: false, lastKey: "2026-11-25", key: "2026-11-26", hasLeak: true };
  assert.equal(shouldNudge(base), true);
  assert.equal(shouldNudge({ ...base, lastKey: "2026-11-26" }), false);
  assert.equal(shouldNudge({ ...base, page: "Play" }), false);
  assert.equal(shouldNudge({ ...base, open: true }), false);
  assert.equal(shouldNudge({ ...base, hasLeak: false }), false);
});

test("todayKey and lessonLabel", () => {
  assert.equal(todayKey(new Date(2026, 10, 26, 1, 5)), "2026-11-26");
  assert.equal(lessonLabel("forks"), "forks");
  assert.equal(lessonLabel("zzz"), "zzz");
  assert.equal(lessonLabel(undefined), "chess basics");
});
