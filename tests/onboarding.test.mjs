import test from "node:test";
import assert from "node:assert/strict";
import { LEVELS, GOALS, firstStep } from "../src/features/onboarding/flow.js";
import { D as OT_DICT } from "../src/features/onboarding/dict.js";

test("every level and goal starts on the Play page", () => {
  for (const level of [...LEVELS, null]) {
    for (const goal of [...GOALS, null]) {
      assert.deepEqual(firstStep(level, goal), { type: "page", page: "Play" }, `${level}/${goal}`);
    }
  }
});

test("onboarding texts exist in every language with the same keys", () => {
  const en = Object.keys(OT_DICT.en);
  for (const lang of ["es", "hi"]) {
    const missing = en.filter((k) => !(k in OT_DICT[lang]));
    assert.deepEqual(missing, [], `${lang} missing: ${missing.join(", ")}`);
  }
});
