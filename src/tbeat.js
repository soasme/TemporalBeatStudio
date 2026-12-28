#!/usr/bin/env node
// tbeat: the studio on the command line.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";
import { parseArgs } from "node:util";
import { midi, wav } from "./files.js";
import { Song, check, fmt } from "./song.js";
import { record, stepSeconds } from "./sound.js";

const text = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const HELP = `tbeat, music from TLA+

  tbeat new Mysong               start a song
  tbeat render Song.tla          perform it into Song.wav
      --steps 256                how long
      --seed 7                   which performance: a seed gives the same one again
      --hold open,break          pads to hold all the way through
  tbeat check Song.tla           look at every performance there can be
      --hear                     keep the one that breaks a rule, in Song-broken.wav
  tbeat compose Song.tla         keep a shortest performance that gets to Goal, in Song-goal.wav

  -o FILE    another file. Its end says what kind: .wav, .mp3, .mp4 or .m4a (AAC sound), or .mid (MIDI)
  --timeout 300    the seconds that check and compose may take
  --version

Song.cfg, beside the song, says which rules to check.
The exit status is 0 if all is well, 1 if a rule is broken or Goal cannot be reached, and 2 if tbeat could not tell.`;

const OPTIONS = { help: { type: "boolean", short: "h" }, version: { type: "boolean" }, steps: { type: "string", default: "256" }, seed: { type: "string" }, hold: { type: "string", default: "" },
  hear: { type: "boolean" }, out: { type: "string", short: "o" }, timeout: { type: "string", default: "300" } };

function whole(name, given, least) {
  const n = Number(given);
  if (!Number.isInteger(n) || n < least) throw new Error(`--${name} is to be a whole number from ${least}, not ${given}`);
  return n;
}

/** Numbers from 0 to 1 that repeat for a seed: mulberry32. */
function seeded(seed) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 2 ** 32;
  };
}

function read(file) {
  if (!existsSync(file)) throw new Error(`There is no ${file}`);
  const cfg = file.replace(/\.tla$/, ".cfg");
  return { name: basename(file, ".tla"), tla: readFileSync(file, "utf8"), cfg: existsSync(cfg) ? readFileSync(cfg, "utf8") : "", library: text("Beat.tla") };
}

/** What a file is to hold, as its name says. The encoders are loaded only when they are wanted. */
async function file(out, steps) {
  const kind = extname(out).slice(1).toLowerCase();
  if (kind === "mid") return midi(steps);
  if (["mp3", "mp4", "m4a"].includes(kind)) return (await import("./encode.js")).encode(kind, steps);
  return wav(record(steps));
}

async function save(moments, about, out) {
  const steps = moments.map(({ sound }, nth) => ({ sound, about, nth }));
  writeFileSync(out, await file(out, steps));
  console.log(`${out}: ${steps.length} steps, ${(steps.length * stepSeconds(about)).toFixed(1)} seconds`);
}

function begin(target) {
  const name = basename(target, ".tla"), at = join(dirname(target), name);
  if (!/^[A-Za-z]\w*$/.test(name)) throw new Error(`A song is named with letters and digits, not ${name}`);
  for (const end of [".tla", ".cfg"]) if (existsSync(at + end)) throw new Error(`${at + end} is there already`);
  for (const end of [".tla", ".cfg"]) writeFileSync(at + end, text(`../songs/Hello${end}`).replace(/-+ MODULE Hello -+/, `---- MODULE ${name} ----`).replace('"Hello"', `"${name}"`));
  console.log(`${at}.tla and ${at}.cfg are yours. Now: tbeat render ${at}.tla`);
}

async function render(source, at, o) {
  const count = whole("steps", o.steps, 1), seed = o.seed === undefined ? Math.floor(Math.random() * 1e6) : whole("seed", o.seed, 0);
  const song = await Song.open(source, { random: seeded(seed) }), held = o.hold.split(",").filter(Boolean);
  const steps = [];
  while (steps.length < count) {
    const step = await song.next({ held });
    if (!step) { console.log(`The music stops after ${steps.length} steps: none can follow.`); break; }
    steps.push(step);
  }
  song.close();
  const wrong = steps.findIndex((s) => s.violated.length);
  if (wrong >= 0) console.log(`Step ${wrong + 1} breaks ${steps[wrong].violated.join(", ")}`);
  console.log(`Seed ${seed}`);
  await save(steps, song.about, o.out ?? `${at}.wav`);
  return 0;
}

async function ask(source, at, o, goal) {
  const { verdict, violated, distinct, trace } = await check(source, { goal, seconds: whole("timeout", o.timeout, 1) }), all = `${distinct.toLocaleString("en")} states`;
  const keep = async (out) => { const song = await Song.open(source); song.close(); await save(trace, song.about, out); };
  switch (verdict) {
    case "holds": console.log(`Every performance keeps the rules, and none gets stuck: ${all}.`); return 0;
    case "never": console.log(`No performance gets to Goal: ${all}.`); return 1;
    case "unfinished": console.log(`Out of time, with nothing found in ${all}.`); return 2;
    case "found": console.log(`Goal is ${trace.length - 1} steps away, and no performance gets there sooner.`); await keep(o.out ?? `${at}-goal.wav`); return 0;
  }
  console.log(verdict === "silence" ? `The music can stop: after ${trace.length} moments, no step is possible.` : `${violated.join(", ")} can be broken, after ${trace.length} moments.`);
  for (const [k, v] of Object.entries(trace.at(-1)?.state ?? {})) console.log(`  ${k} = ${fmt(v)}`);
  if (o.hear) await keep(o.out ?? `${at}-broken.wav`);
  return 1;
}

async function main() {
  const { values: o, positionals: [command, target, ...more] } = parseArgs({ allowPositionals: true, options: OPTIONS });
  if (o.version) { console.log(JSON.parse(text("../package.json")).version); return 0; }
  if (o.help || !command) { console.log(HELP); return 0; }
  if (!["new", "render", "check", "compose"].includes(command)) throw new Error(`There is no tbeat ${command}. tbeat --help says what there is.`);
  if (!target || more.length) throw new Error(`tbeat ${command} takes one song`);
  if (command === "new") { begin(target); return 0; }
  const at = target.replace(/\.tla$/, ""), source = read(`${at}.tla`);
  return command === "render" ? render(source, at, o) : ask(source, at, o, command === "compose");
}

main().then((status) => { process.exitCode = status; }, (e) => { console.error(e.message); process.exitCode = 2; });
