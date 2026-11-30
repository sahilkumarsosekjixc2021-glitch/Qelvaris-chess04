// Guards the paywall wiring: every gate name and upgrade reason used in the pages really exists,
// and every language has every text. Run: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");
const load = (rel) => import(pathToFileURL(path.join(src, rel)).href);

function walk(dir, out = []) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) walk(p, out);
    else if (/\.(jsx?|mjs)$/.test(f.name)) out.push(p);
  }
  return out;
}
const files = walk(src).filter((f) => !f.includes(`${path.sep}billing${path.sep}paywall`));
const code = files.map((f) => fs.readFileSync(f, "utf8")).join("\n");
const found = (re) => [...code.matchAll(re)].map((m) => m[1]);

test("every gate name used in the pages is defined in GATES", async () => {
  const { GATES } = await load("features/billing/paywallCore.js");
  const used = new Set([
    ...found(/useLocked\("(\w+)"\)/g),
    ...found(/isLocked\("(\w+)"\)/g),
    ...found(/tryOpenDaily\("(\w+)"/g),
    ...found(/tryCountDaily\("(\w+)"/g),
  ]);
  assert.ok(used.size >= 10, "expected the pages to use the gates");
  for (const g of used) assert.ok(g in GATES, `unknown gate "${g}"`);
  for (const [k, v] of Object.entries(GATES)) assert.equal(typeof v, "boolean", `GATES.${k} must be true or false`);
});

test("every upgrade reason has a text in en, es and hi", async () => {
  const { PRO_REASONS } = await load("features/billing/paywallCore.js");
  const D = (await load("features/billing/paywall.dict.js")).default;
  const used = new Set(found(/showUpgrade\("(\w+)"/g));
  for (const r of used) assert.ok(PRO_REASONS.includes(r), `showUpgrade("${r}") is not in PRO_REASONS`);
  for (const lang of ["en", "es", "hi"]) {
    for (const r of PRO_REASONS) assert.ok(D[lang].why[r], `${lang}: missing why.${r}`);
  }
});

test("lock-card texts exist in every language with the same keys", async () => {
  const D = (await load("features/billing/paywall.dict.js")).default;
  const keys = Object.keys(D.en.ui).sort();
  for (const lang of ["es", "hi"]) assert.deepEqual(Object.keys(D[lang].ui).sort(), keys, lang);
  const used = new Set(found(/\bpt\("(\w+)"/g));
  for (const k of used) assert.ok(keys.includes(k), `pt("${k}") has no text`);
});

test("free limits are sane", async () => {
  const { LIMITS } = await load("features/billing/paywallCore.js");
  for (const k of ["reviewsPerDay", "puzzlesPerDay", "practicePerDay", "repertoireMax", "middlegameFree", "topLeaks", "dnaDays", "freeDepth"]) {
    assert.ok(Number.isInteger(LIMITS[k]) && LIMITS[k] > 0, k);
  }
  assert.ok(LIMITS.freeAiProfiles.includes(LIMITS.freeAiDefault));
});

test("the lesson count in the text matches the real lessons", async () => {
  const D = (await load("features/billing/paywall.dict.js")).default;
  const { MIDDLEGAMES } = await load("middlegames/middlegameData.js");
  assert.match(D.en.why.middlegame, new RegExp(`\\b${MIDDLEGAMES.length}\\b`));
});
