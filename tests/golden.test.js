// Every song, and every spec of tests/spec, does what tests/golden says: what the checker finds, and the notes of one performance.
// npm run bless writes tests/golden again. A change to it is a change to what people hear, so read it.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { check, fmt } from "../src/song.js";
import { events } from "../src/sound.js";
import { at, names, perform, song, spec, text } from "./helpers.js";

const attempt = async (f) => { try { return await f(); } catch (e) { return `error: ${e.message}`; } };

async function report(source) {
  const looked = (goal) => attempt(async () => {
    const r = await check(source, { goal });
    return `${r.verdict}${r.violated.length ? ` ${r.violated.join(", ")}` : ""}, ${r.distinct} states${r.trace.map((m) => `\n    ${fmt(m.state)}`).slice(-3).join("")}${r.trace.length ? `\n    is moment ${r.trace.length}` : ""}`;
  });
  const heard = await attempt(async () => {
    const { moments, about } = await perform(source, 48), settings = {};
    const line = (m, i) => `${String(i + 1).padStart(4)} ${events(m.sound, settings).map((e) => `${e.who}${e.pitch === null ? "" : ` ${e.pitch}x${e.steps}`}${e.volume === 1 ? "" : ` ${Math.round(e.volume * 100)}%`}${e.pitch === null || e.bright === 0.5 ? "" : ` bright ${e.bright}`}`).join(", ") || "rest"}`;
    return `${fmt(about)}\n${moments.map(line).join("\n")}${moments.length < 48 ? "\n     and no step more" : ""}`;
  });
  return `check: ${await looked(false)}\n${/^Goal\s*==/m.test(source.tla) ? `goal: ${await looked(true)}\n` : ""}play: ${heard}\n`;
}

const all = [...names("songs").map((n) => [n, song(n)]), ...names("tests/spec").map((n) => [n, spec(n)])];
for (const [name, source] of all) test(name, async () => {
  const found = await report(source), file = `tests/golden/${name}.out`;
  if (process.env.BLESS) { mkdirSync(at("tests/golden"), { recursive: true }); writeFileSync(at(file), found); }
  assert.equal(found, text(file));
});
