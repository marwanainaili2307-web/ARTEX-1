#!/usr/bin/env node
// List Chinese UI strings in web/src that are not yet in src/i18n/zh-en.ts.
// Usage: node web/scripts/i18n-extract.mjs [--json]
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("../src", import.meta.url).pathname;
const DICT = new URL("../src/i18n/zh-en.ts", import.meta.url).pathname;
const CJK = /[\u4e00-\u9fff]/;

const dict = new Set();
{
  const src = readFileSync(DICT, "utf8");
  for (const m of src.matchAll(/"((?:[^"\\]|\\.)*)"\s*:\s*"((?:[^"\\]|\\.)*)"/g)) dict.add(m[1]);
}

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (f === "node_modules" || f === ".next") continue;
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx|ts|jsx|js)$/.test(f) && !p.includes("/i18n/")) out.push(p);
  }
  return out;
}

const missing = new Map();
const STR = /"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g;
for (const file of walk(ROOT)) {
  const s = readFileSync(file, "utf8");
  for (const m of s.matchAll(STR)) {
    const t = m[1] ?? m[2] ?? m[3];
    if (!t || !CJK.test(t) || t.includes("${")) continue;
    if (t.length > 120 || t.includes("\n")) continue;
    if (dict.has(t)) continue;
    const key = t.trim();
    if (!missing.has(key)) missing.set(key, `${relative(ROOT, file)}`);
  }
}

const list = [...missing.entries()].sort((a, b) => a[0].localeCompare(b[0]));
if (process.argv.includes("--json")) console.log(JSON.stringify(list, null, 1));
else for (const [s, f] of list) console.log(`${f}\t${s}`);
console.error(`# ${list.length} untranslated strings`);
