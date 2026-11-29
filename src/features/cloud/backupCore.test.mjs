// Run: node src/features/cloud/backupCore.test.mjs   (no dependencies)
import { isValidBackup, decidePush, planRows, planLocalValue, recommendedMode, hashPayload, LOCAL_KEYS } from "./backupCore.js";
let fails = 0;
const ok = (c, m) => { if (!c) { fails += 1; console.log("FAIL:", m); } };

const good = { app: "qelvaris", version: 2, data: { games: [{ id: "a" }], reviews: [{ gameId: "a" }], training: [], settings: [] }, local: {} };
ok(isValidBackup(good), "valid backup accepted");
ok(!isValidBackup(null), "null rejected");
ok(!isValidBackup({ ...good, app: "other" }), "wrong app rejected");
ok(!isValidBackup({ ...good, version: 99 }), "newer version rejected");
ok(!isValidBackup({ ...good, data: { games: [{ noId: 1 }] } }), "row without key rejected");

ok(decidePush(null, null) === "first", "no cloud copy = first");
ok(decidePush(3, 3) === "ok", "same revision = ok");
ok(decidePush(4, 3) === "conflict", "newer cloud = conflict");
ok(decidePush(2, null) === "conflict", "never synced but cloud exists = conflict");

const local = [{ id: "a" }], cloud = [{ id: "a" }, { id: "b" }];
ok(planRows(local, cloud, "id", "merge").length === 1, "merge adds only missing rows");
ok(planRows(local, cloud, "id", "replace").length === 2, "replace takes every cloud row");
ok(planRows(local, undefined, "id", "merge").length === 0, "missing cloud store is safe");

ok(JSON.stringify(planLocalValue([1, 2], [2, 3], "merge")) === "[1,2,3]", "arrays merge without duplicates");
ok(planLocalValue({ a: 1 }, { a: 2 }, "replace").a === 2, "replace uses cloud value");
ok(planLocalValue({ a: 1 }, { a: 2 }, "merge").a === 1, "merge keeps local object");

ok(recommendedMode({ games: 0 }) === "replace", "empty device -> replace");
ok(recommendedMode({ games: 5 }) === "merge", "device with games -> merge");
ok(hashPayload(good) === hashPayload({ ...good, exportedAt: "x" }), "hash ignores export time");
ok(LOCAL_KEYS.includes("qelvaris-puzzles-v1"), "puzzle progress is part of the backup");

console.log(fails ? `${fails} FAILED` : "backupCore: all tests passed");
process.exit(fails ? 1 : 0);
