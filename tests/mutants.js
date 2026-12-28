// Each mutant is the studio with one plausible bug, in a copy. The tests are to notice: npm run test:mutants [words in the name]
// It exits with 1 if a mutant survives, or if its text is no longer in the source.
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SONG = "src/song.js", SOUND = "src/sound.js", FILES = "src/files.js", BEAT = "src/Beat.tla", CLI = "src/tbeat.js";
const MUTANTS = [
  // what may come next
  ["the first way on is always taken", SONG, "xs[Math.floor(this.random() * xs.length)]", "xs[0]"],
  ["a state reached twice is twice as likely", SONG, "map((s) => [fmt(s.state), s])", "map((s, i) => [i, s])"],
  ["pads are ignored", SONG, "fmt(new Set(held))", '"{}"'],
  ["pads are any pads at all", SONG, "{pads \\\\cap TLCGet(${HANDS})}", "SUBSET pads"],
  ["Init may not ask for the pads", SONG, "ASSUME TLCSet(${HANDS}, {})\n", ""],
  ["the first moment is not heard", SONG, "song.first = song.unheard =", "song.first ="],
  ["a restart forgets the first moment", SONG, "this.unheard = this.first; }", "}"],
  ["a changed song begins again", SONG, "k in state ? state[k] : v", "v"],
  ["letting go loses the place", SONG, "await this.goTo(this.at.state);\n    const ways", "await this.goTo(this.first.state);\n    const ways"],
  ["ghosts include what was played", SONG, "ways.filter((w) => w !== this.at)", "ways"],
  ["TRUE is written as text", SONG, 'return v ? "TRUE" : "FALSE"', 'return v ? "\\"TRUE\\"" : "\\"FALSE\\""'],
  ["quotes are not escaped", SONG, 'if (typeof v === "string") return JSON.stringify(v);', 'if (typeof v === "string") return `"${v}"`;'],
  // what the checker says
  ["deadlock is not looked for", SONG, "goal ? PLAIN : PLAIN.slice(0, 1)", "PLAIN"],
  ["Goal is looked for with the rules in the way", SONG, 'uncommented(cfg).replace(RULES, "")', "uncommented(cfg)"],
  ["Play is not listened to", SONG, '["PlayIsHeard_", "Len(<<TLCEval(Play)>>) = 1"]', '["PlayIsHeard_", "TRUE"]'],
  ["a song that cannot begin keeps every rule", SONG, 'if (!distinct && !states.length) throw new Error("Init has no solution");', ""],
  ["out of time is well", SONG, '124: "unfinished"', '124: "holds"'],
  ["a comment defines", SONG, '"m").test(uncommented(tla))', '"m").test(tla)'],
  // the library
  ["Euclid is off by one", BEAT, "((t % n) * k) % n < k", "((t % n) * k) % n <= k"],
  ["degrees stop at the octave", BEAT, "root + 12 * (d \\div Len(scale))", "root"],
  ["the tritone is sweet", BEAT, "{1, 2, 6}", "{1, 2}"],
  ["Dorian is Minor", BEAT, "Dorian     == <<0, 2, 3, 5, 7, 9, 10>>", "Dorian     == <<0, 2, 3, 5, 7, 8, 10>>"],
  ["any drum will do", BEAT, "Assert(name \\in names,", "Assert(TRUE,"],
  // the sound
  ["the string is sharp", SOUND, "part = RATE / hz + 0.5 - size", "part = RATE / hz - size"],
  ["every second step is on time", SOUND, "nth % 2 ? Math.round(", "false ? Math.round("],
  ["the kick pushes nothing", SOUND, "1 - duck * push[i]", "1"],
  ["part of a sample is lost each step", SOUND, "this.owed = exact - n;", ""],
  ["Volume lasts a step", SOUND, "settings[who] ?? {", "{"],
  ["volumes have no end", SOUND, "between(0, percent, 200) / 100", "percent / 100"],
  ["the mix is not held in", SOUND, "Math.tanh(0.72 * (out[i] + heard + answer(wet[c][i] + heard * 0.3)))", "0.72 * (out[i] + heard + answer(wet[c][i] + heard * 0.3))"],
  ["steps come backwards in a file", SOUND, "ringing(steps).map(", "ringing(steps).reverse().map("],
  ["a tape begins anew", SOUND, "const { samples, f } = this,", "this.made = 0; const { samples, f } = this,"],
  ["it does not ring out", SOUND, "Math.ceil(3 / stepSeconds(about))", "0"],
  // the files
  ["a WAV file plays at half speed", FILES, "v.setUint32(24, RATE, true)", "v.setUint32(24, RATE / 2, true)"],
  ["a key goes down twice", FILES, "if (before) before.to = Math.min(before.to, at);", ""],
  ["MIDI has no swing", FILES, "nth % 2 ? about.swing / 100 * each : 0", "0"],
  ["the MIDI tempo is of a step", FILES, "Math.round(60e6 / bpm)", "Math.round(60e6 / bpm / about.beat)"],
  ["MIDI has the first tempo only", FILES, "if (about.bpm !== bpm)", "if (!bpm)"],
  // the command line
  ["a broken rule is no failure", CLI, "  if (o.hear) await keep(o.out ?? `${at}-broken.wav`);\n  return 1;", "  if (o.hear) await keep(o.out ?? `${at}-broken.wav`);\n  return 0;"],
  ["--seed is ignored", CLI, 'whole("seed", o.seed, 0)', '(whole("seed", o.seed, 0), Date.now())'],
  ["new writes over a song", CLI, "if (existsSync(at + end)) throw", "if (false) throw"],
];
const FIRST = { [SONG]: "song", [SOUND]: "sound", [FILES]: "sound", [BEAT]: "golden", [CLI]: "cli" };

const root = fileURLToPath(new URL("..", import.meta.url)), wanted = process.argv[2] ?? "";
const dir = mkdtempSync(join(tmpdir(), "mutants-"));
for (const f of ["src", "songs", "tests", "docs", "web", "package.json", "README.md", "CHANGELOG.md", "LICENSE"]) cpSync(join(root, f), join(dir, f), { recursive: true });
symlinkSync(join(root, "node_modules"), join(dir, "node_modules"), "junction");
let survived = 0;
for (const [name, file, old, now] of MUTANTS) {
  if (!name.includes(wanted)) continue;
  const source = readFileSync(join(root, file), "utf8");
  if (source.split(old).length !== 2) { console.log(`STALE    ${name}: its text is in ${file} ${source.split(old).length - 1} times`); survived++; continue; }
  writeFileSync(join(dir, file), source.replace(old, () => now));
  const order = [...new Set([FIRST[file], "golden", "song", "sound", "docs", "cli"])];
  const by = order.find((t) => spawnSync(process.execPath, ["--test", "--test-timeout=60000", `tests/${t}.test.js`], { cwd: dir, timeout: 180000 }).status !== 0);
  console.log(by ? `caught   ${name}, by ${by}` : `SURVIVED ${name}`);
  if (!by) survived++;
  writeFileSync(join(dir, file), source);
}
rmSync(dir, { recursive: true, force: true });
process.exit(survived ? 1 : 0);
