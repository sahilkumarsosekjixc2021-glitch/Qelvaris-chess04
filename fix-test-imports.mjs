// Usage (project root, jahan src/ aur tests/ hain):
//   node fix-test-imports.mjs            -> sirf dikhata hai kya badlega
//   node fix-test-imports.mjs --write    -> tests/ ke imports ko naye paths par badal deta hai
// Dusra folder: node fix-test-imports.mjs scripts --write
import fs from "node:fs";
import path from "node:path";
const map = JSON.parse(fs.readFileSync(new URL("./move_map.json", import.meta.url), "utf8"));
const write = process.argv.includes("--write");
const dir = process.argv.slice(2).find((a) => !a.startsWith("--")) || "tests";
const src = path.resolve("src");
let changed = 0;
for (const f of fs.readdirSync(dir)) {
  if (!/\.(m?js|jsx)$/.test(f)) continue;
  const file = path.resolve(dir, f);
  const text = fs.readFileSync(file, "utf8");
  const out = text.replace(/(['"])((?:\.\.?\/)[^'"\n]*)\1/g, (all, q, spec) => {
    const abs = path.resolve(path.dirname(file), spec);
    const rel = path.relative(src, abs).split(path.sep).join("/");
    if (rel.startsWith("..") || !map[rel]) return all;
    let ns = path.relative(path.dirname(file), path.join(src, map[rel])).split(path.sep).join("/");
    if (!ns.startsWith(".")) ns = "./" + ns;
    console.log(`${f}: ${spec}  ->  ${ns}`);
    changed++;
    return q + ns + q;
  });
  if (write && out !== text) fs.writeFileSync(file, out);
}
console.log(changed ? `${changed} import(s) ${write ? "badal diye" : "badlenge (--write lagao)"}` : "Kuch badalna nahi pada");
