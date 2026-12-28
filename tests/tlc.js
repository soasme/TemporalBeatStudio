// TLC, the checker of the TLA+ tools, is asked what our checks say: npm run test:tlc
// For each song and each test spec, the two agree on the verdict, on how many states there are, and on how long the shortest way to it is.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { check, question } from "../src/song.js";
import { at, names, song, spec } from "./helpers.js";

const URL_ = "https://github.com/tlaplus/tlaplus/releases/download/v1.7.4/tla2tools.jar", SHA = "936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88";
const jar = fileURLToPath(at("node_modules/.cache/tla2tools-1.7.4.jar"));
if (!existsSync(jar)) {
  mkdirSync(join(jar, ".."), { recursive: true });
  execFileSync("curl", ["-sSfL", "--retry", "5", "-o", `${jar}.part`, URL_]);
  renameSync(`${jar}.part`, jar);
}
assert.equal(createHash("sha256").update(readFileSync(jar)).digest("hex"), SHA, "the TLA+ tools are not those that were pinned");

const VERDICT = { 0: "holds", 11: "silence", 12: "broken" };
function tlc(source, goal) {
  const dir = mkdtempSync(join(tmpdir(), "tlc-"));
  for (const [f, text] of Object.entries(question(source, goal))) writeFileSync(join(dir, f), text);
  const r = spawnSync("java", ["-XX:+UseParallelGC", "-cp", jar, "tlc2.TLC", "-workers", "1", ...(goal ? ["-deadlock"] : []), "-config", "Question_.cfg", "Question_"], { cwd: dir, encoding: "utf8", maxBuffer: 1e9 });
  rmSync(dir, { recursive: true });
  const verdict = VERDICT[r.status] ?? "error";
  return { verdict: goal ? { holds: "never", broken: "found" }[verdict] ?? verdict : verdict, distinct: Number(/ (\d+) distinct states found/.exec(r.stdout)?.[1] ?? 0), length: (r.stdout.match(/^State \d+:/gm) ?? []).length, output: r.stdout };
}

const OURS = ["BadInit", "BadPlay"];   // TLC has nothing against a song that never begins, or that is not one
const wanted = process.argv[2] ?? "", variants = [["Polite off", song("Philosophers", { "Polite == TRUE": "Polite == FALSE" })], ["Strict on", song("Canon", { "Strict == FALSE": "Strict == TRUE" })], ["early commit", song("Drop", { "ready = Players            \\* commit": "Cardinality(ready) > 2" })]];
let wrong = 0;
for (const [name, source] of [...names("songs").map((n) => [n, song(n)]), ...variants, ...names("tests/spec").map((n) => [n, spec(n)])]) for (const goal of [false, true]) {
  if (!name.includes(wanted) || OURS.includes(name) || (goal && !/^Goal\s*==/m.test(source.tla))) continue;
  let ours;
  try { const r = await check(source, { goal }); ours = { verdict: r.verdict, distinct: r.distinct, length: r.trace.length }; } catch { ours = { verdict: "error" }; }
  const { output, ...theirs } = tlc(source, goal);
  // Where a search ends early, how much was seen by then is the checker's own affair.
  const same = ours.verdict === theirs.verdict && (ours.verdict === "error" || ours.length === theirs.length) && (!["holds", "never"].includes(ours.verdict) || ours.distinct === theirs.distinct);
  if (!same) wrong++;
  console.log(`${same ? "ok   " : "WRONG"} ${name}${goal ? ", goal" : ""}: ${ours.verdict} ${ours.distinct ?? ""}${same ? "" : `, but TLC: ${JSON.stringify(theirs)}\n${output.slice(-1500)}`}`);
}
process.exit(wrong ? 1 : 0);
