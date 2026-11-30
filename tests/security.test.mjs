import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const here = (rel) => fileURLToPath(new URL(rel, import.meta.url)); // works on Windows and Linux

// Error reports must never carry secrets or e-mail addresses. errorReport imports telemetry (browser only),
// so we test the same redaction rules by loading the module text through a tiny stub.
// Windows checks files out with CRLF line endings; normalise first or the import-stripping regexes below miss.
const src = readFileSync(here("../src/lib/errorReport.js"), "utf8")
  .replace(/\r\n/g, "\n")
  .replace(/import .*track.*\n/, "const track = ()=>{};\n")
  .replace(/import .*staleVersion.*\n/, "const isStaleVersionError = ()=>false, reloadOnceForNewVersion = ()=>{};\n");
const mod = await import("data:text/javascript;base64," + Buffer.from(src).toString("base64"));

test("redact hides passwords, tokens, e-mails and long keys", () => {
  const out = mod.redact({ password: "hunter2", user: { email: "a@b.com", token: "x" }, note: "mail me at bob@example.com", jwt: "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghijklmnopqrstuv" });
  assert.equal(out.password, "[redacted]");
  assert.equal(out.user.email, "[redacted]");
  assert.equal(out.user.token, "[redacted]");
  assert.ok(!out.note.includes("bob@example.com"));
  assert.equal(out.jwt, "[redacted]");
  assert.ok(!mod.redactText("key=" + "A".repeat(40)).includes("A".repeat(40)));
});

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

test("no server secret names or service-role key appear in browser code", () => {
  const root = here("../src");
  const bad = /SERVICE_ROLE|PAYPAL_CLIENT_SECRET|PAYPAL_WEBHOOK_ID/;
  for (const f of walk(root).filter((p) => /\.(js|jsx)$/.test(p))) {
    const text = readFileSync(f, "utf8");
    // lib/supabase.js only *detects* a service_role key by its lower-case role name
    assert.ok(!bad.test(text), `${f} mentions a server secret`);
  }
});

test("no VITE_ variable holds a secret", () => {
  const env = readFileSync(here("../.env.example"), "utf8");
  for (const line of env.split("\n")) {
    const name = line.split("=")[0];
    if (name.startsWith("VITE_")) assert.ok(!/SECRET|SERVICE|PRIVATE/i.test(name), name);
  }
});

test("security headers are configured", () => {
  const v = JSON.parse(readFileSync(here("../vercel.json"), "utf8"));
  const all = v.headers.find((h) => h.source === "/(.*)").headers.map((h) => h.key);
  for (const k of ["Strict-Transport-Security", "X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Content-Security-Policy-Report-Only"]) assert.ok(all.includes(k), k);
});

test("tests are not being skipped", () => {
  const root = here("../tests");
  for (const f of readdirSync(root).filter((x) => x.endsWith(".test.mjs") && x !== "security.test.mjs")) {
    assert.ok(!/\b(test|it|describe)\.skip\b|\bxit\b/.test(readFileSync(join(root, f), "utf8")), f + " has a skipped test");
  }
});

test("technical errors are hidden from players, readable ones are kept", async () => {
  const fm = await import("../src/lib/friendlyMessage.js");
  assert.equal(fm.friendlyMessage(new Error("JWT expired"), "Could not load."), "Could not load.");
  assert.equal(fm.friendlyMessage(new Error('new row violates row-level security policy for table "x"'), "Could not save."), "Could not save.");
  assert.equal(fm.friendlyMessage(new Error("Failed to fetch"), "x"), fm.OFFLINE_TEXT);
  assert.equal(fm.friendlyMessage(new Error("Username already taken"), "x"), "Username already taken");
  assert.equal(fm.friendlyMessage(null, "Fallback"), "Fallback");
});

// ---------- support kit ----------
const load = (rel) => import(pathToFileURL(here(rel)).href);
const dict = (await load("../src/features/support/support.dict.js")).default;
const core = await load("../src/features/support/supportCore.js");
const stale = await load("../src/lib/staleVersion.js");

test("support text: en/es/hi have the same fields and same number of FAQ items", () => {
  for (const l of ["es", "hi"]) {
    assert.deepEqual(Object.keys(dict[l]).sort(), Object.keys(dict.en).sort());
    assert.equal(dict[l].faq.length, dict.en.faq.length);
    for (const f of dict[l].faq) assert.ok(f.q && f.a);
  }
});

test("diagnostics report has no e-mail and stays short", () => {
  const r = core.buildReport({ version: "x", time: "t", page: "settings", signedIn: true, shortId: "abcdef1234567", language: "en", online: true, userAgent: "UA", screen: "1x1", storage: "ok", counts: "games 3", errors: ["a", "b", "c", "d", "e", "f", "g"] });
  assert.ok(!/@/.test(r));
  assert.ok(r.includes("id abcdef12") && !r.includes("abcdef123"));
  assert.equal(r.split("\n").filter((l) => l.startsWith("- ")).length, 5);
  assert.ok(core.mailtoLink("a@b.c", "s", r).length < 2600);
});

test("stale-deploy errors are recognised and reload only once a minute", () => {
  assert.ok(stale.isStaleVersionError(new Error("Failed to fetch dynamically imported module: https://x/assets/a.js")));
  assert.ok(!stale.isStaleVersionError(new Error("undefined is not a function")));
  const mem = { v: null, getItem() { return this.v; }, setItem(_k, x) { this.v = x; } };
  let n = 0;
  assert.equal(stale.reloadOnceForNewVersion(mem, 100000, () => n++), true);
  assert.equal(stale.reloadOnceForNewVersion(mem, 130000, () => n++), false);
  assert.equal(stale.reloadOnceForNewVersion(mem, 170000, () => n++), true);
  assert.equal(n, 2);
});
