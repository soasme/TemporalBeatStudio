// A song: a TLA+ spec that Manyan steps, to be heard, or searches, to be checked.
import { Model, run } from "@soasme/manyan";
import { DRUMS, VOICES } from "./sound.js";

const HANDS = 1;        // the TLC register that says which pads are held
const FORGET = 4000;    // steps until the states gone by are let go, some eight minutes
const PLAIN = ["-noGenerateSpecTE", "-deadlock"];   // -deadlock is TLC's way to say: do not look for one

// --- values

/** Manyan has the empty sequence as a record without fields. */
const isEmpty = (v) => v !== null && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype && !Object.keys(v).length;

/** A value as TLA+ text. */
export function fmt(v) {
  const all = (xs) => [...xs].map(fmt).join(", ");
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v === "string") return JSON.stringify(v);
  if (Array.isArray(v)) return `<<${all(v)}>>`;
  if (v instanceof Set) return `{${all(v)}}`;
  if (v instanceof Map) return `(${[...v].map(([k, x]) => `${fmt(k)} :> ${fmt(x)}`).join(" @@ ")})`;
  if (isEmpty(v)) return "<<>>";
  if (typeof v === "object") return "#tla" in v ? v["#tla"] : `[${Object.entries(v).map(([k, x]) => `${k} |-> ${fmt(x)}`).join(", ")}]`;
  return String(v);
}

const says = (state) => Object.entries(state).map(([k, v]) => `${k} = ${fmt(v)}`);

const COMMANDS = { Note: VOICES, Volume: [...VOICES, ...DRUMS], Bright: VOICES, Hit: DRUMS }, SIZE = { Note: 5, Volume: 3, Bright: 3, Hit: 3 };

/** A tuple of unlike things comes as a function from 1, 2, 3 and so on. */
const isTuple = (v) => v instanceof Map && [...v.keys()].every((k) => Number.isInteger(k) && k >= 1 && k <= v.size);

/** The commands in a frame of sound: a command, or a sequence, a function or a set of frames. */
export function flatten(frame) {
  if (isEmpty(frame)) return [];
  if (isTuple(frame)) return flatten([...frame.keys()].sort((a, b) => a - b).map((k) => frame.get(k)));
  if (frame instanceof Set || frame instanceof Map || (Array.isArray(frame) && typeof frame[0] !== "string")) return [...frame.values()].flatMap(flatten);
  const [name, who, ...numbers] = Array.isArray(frame) ? frame : [];
  if (!Object.hasOwn(SIZE, name) || SIZE[name] !== frame.length || !COMMANDS[name].includes(who) || !numbers.every(Number.isInteger)) throw new Error(`Play: this is not a sound: ${fmt(frame)}`);
  return [frame];
}

// --- the text of a spec

const uncommented = (tla) => tla.replace(/\(\*[\s\S]*?\*\)/g, "").replace(/\\\*.*/g, "");
const defines = (tla, name) => new RegExp(`^${name}\\s*==`, "m").test(uncommented(tla));
/** The pads that a spec names in Hands({...}). */
export const padsOf = (tla) => [...new Set([...uncommented(tla).matchAll(/\bHands\(\s*\{([^}]*)\}/g)].flatMap(([, names]) => [...names.matchAll(/"([^"]+)"/g)].map(([, name]) => name)))];

/** What is wrong, out of all that Manyan prints about a spec that it cannot load, or that goes wrong as it is evaluated. */
function complaint(output) {
  const asserted = /<< ?"There is no", (.*?), "among", \{(.*?)\}/.exec(output.replace(/\s+/g, " "));   // by Known, in Beat.tla
  if (asserted) return `There is no ${asserted[1]}. Use one of ${asserted[2].trim()}`;
  const said = output.split("Error: The behavior up to this point is:")[0].replace(/^.*Java method\n.*\nbut it produced the following error:\n/gm, "");
  const lines = said.split("\n").map((x) => x.trim()).filter((x) => x && !/^(manyan|\*\*\*|Semantic errors|Error: Parsing or semantic|Error: Evaluating invariant PlayIsHeard_|Starting|Computing|Finished|Parsing file)/.test(x));
  return [...new Set(lines)].slice(0, 6).join("\n") || "Manyan could not load the spec";
}
const evaluated = async (model, step, what) => { try { return await model.eval(step, what); } catch (e) { throw new Error(complaint(e.message)); } };

// --- a song that plays. What we add to a spec has names that end in _, to keep out of its way

/** `source` is {name, tla, cfg, library}, where library is the text of Beat.tla. */
const filesOf = ({ name, tla, cfg, library }) => ({ "Beat.tla": library, [`${name}.tla`]: tla, [`${name}.cfg`]: /\b(INIT|SPECIFICATION)\b/.test(uncommented(cfg)) ? cfg : `${cfg}\nINIT Init\nNEXT Next\n` });

/** Loads the song with the performer's hands in place of any hands whatever, beginning in `starts`, or as Init says. */
async function load(source, starts) {
  const here = (s, i) => `  \\/ /\\ nth_ = ${i}\n${says(s).map((x) => `     /\\ ${x}`).join("\n")}`;
  const cfg = uncommented(source.cfg).replace(/\b(INIT|NEXT|SPECIFICATION|VIEW|SYMMETRY|PROPERTY|PROPERTIES|CHECK_DEADLOCK)\s+\w+/g, "");
  const files = { ...filesOf(source), "Studio_.cfg": `${cfg}\nCONSTANT Hands <- StudioHands\nINIT StudioInit\nNEXT StudioNext\n`, "Studio_.tla": `---- MODULE Studio_ ----
EXTENDS ${source.name}
VARIABLE nth_
ASSUME TLCSet(${HANDS}, {})
StudioHands(pads) == {pads \\cap TLCGet(${HANDS})}
StudioInit ==
${starts ? starts.map(here).join("\n") : "  Init /\\ nth_ = 0"}
StudioNext == Next /\\ nth_' = 0
====
` };
  let model;
  try { model = await Model.load([...PLAIN, "-config", "Studio_.cfg", "Studio_"], { files }); } catch (e) { throw new Error(complaint(e.message.replace(/^manyan: the model does not load.*\n/, ""))); }
  try {
    const steps = (await model.initial()).map(own).sort((a, b) => a.nth_ - b.nth_);
    if (!steps.length) throw new Error("Init has no solution");
    return { model, steps };
  } catch (e) { model.close(); throw e; }
}
function own({ state: { nth_, ...state }, ...step }) { return { ...step, nth_, state }; }

const heard = async (model, step) => ({ state: step.state, violated: step.violated, sound: flatten(await evaluated(model, step, "TLCEval(Play)")) });

/** A performance of a song. next() gives its moments, one after another. */
export class Song {
  static async open(source, { random = Math.random } = {}) {
    for (const name of ["Init", "Next", "Play"]) if (!defines(source.tla, name)) throw new Error(`${source.name} does not define ${name}`);
    const { model, steps } = await load(source), song = Object.assign(new Song(), { source, random, model, age: 0 });
    try {
      song.at = song.pick(steps);
      song.about = { title: source.name, bpm: 120, beat: 4, swing: 0, ...(defines(source.tla, "Song") ? await evaluated(model, song.at, "Song") : {}) };
      for (const [k, low, high] of [["bpm", 20, 400], ["beat", 1, 16], ["swing", 0, 75]]) {
        const v = song.about[k];
        if (!Number.isInteger(v) || v < low || v > high) throw new Error(`Song: ${k} is to be from ${low} to ${high}, not ${fmt(v)}`);
      }
      song.first = song.unheard = { ...await heard(model, song.at), ways: 1, ghosts: [] };
    } catch (e) { song.close(); throw e; }
    return song;
  }

  close() { this.model.close(); }
  pick(xs) { return xs[Math.floor(this.random() * xs.length)]; }

  /** Goes on from a state, for as many variables as this spec has too. */
  async goTo(state) {
    const { model, steps: [at] } = await load(this.source, [Object.fromEntries(Object.entries(this.at.state).map(([k, v]) => [k, k in state ? state[k] : v]))]);
    this.close();
    Object.assign(this, { model, at, age: 0, unheard: null });
  }
  async restart() { await this.goTo(this.first.state); this.unheard = this.first; }

  /** The steps that can follow this one. A state may be reached for several reasons, and is still one, as likely as any other. */
  async ways(held) {
    await this.model.eval(this.at, `TLCSet(${HANDS}, ${fmt(new Set(held))})`);
    return [...new Map((await this.model.next(this.at)).map(own).map((s) => [fmt(s.state), s])).values()];
  }

  /** The next moment: {state, sound, violated, ways, ghosts}, or null where no step is possible.
      `ways` says how many there were to choose from, and `ghosts` are the sounds of up to that many others. */
  async next({ held = [], ghosts = 0 } = {}) {
    if (this.unheard) { const first = this.unheard; this.unheard = null; return first; }
    if (++this.age > FORGET) await this.goTo(this.at.state);
    const ways = await this.ways(held);
    if (!ways.length) return null;
    this.at = this.pick(ways);
    const moment = { ...await heard(this.model, this.at), ways: ways.length, ghosts: [] };
    for (const w of ways.filter((w) => w !== this.at).slice(0, ghosts)) moment.ghosts.push((await heard(this.model, w)).sound);   // one by one: a Model hears one question at a time
    return moment;
  }
}

// --- a song that is checked

const RULES = /\b(INVARIANTS?|PROPERTY|PROPERTIES)\b(\s+(?!(CONSTANTS?|INIT|NEXT|SPECIFICATION|CONSTRAINTS?|ACTION_CONSTRAINTS?|SYMMETRY|VIEW|ALIAS|CHECK_DEADLOCK|INVARIANTS?|PROPERTY|PROPERTIES)\b)\w+)*/g;
const VERDICT = { 0: "holds", 11: "silence", 12: "broken", 13: "broken", 124: "unfinished", 125: "unfinished" };

/** What a checker is asked, as files: does each performance keep the rules of the .cfg, or, with `goal`, does none get to Goal?
    It listens too, so what Play cannot say in some state is a mistake. */
export function question(source, goal) {
  const { name, tla } = source, files = filesOf(source), cfg = files[`${name}.cfg`];
  for (const what of goal ? ["Play", "Goal"] : ["Play"]) if (!defines(tla, what)) throw new Error(`${name} does not define ${what}`);
  const [rule, is] = goal ? ["NotYet_", "~Goal"] : ["PlayIsHeard_", "Len(<<TLCEval(Play)>>) = 1"];
  return { ...files, "Question_.tla": `---- MODULE Question_ ----\nEXTENDS ${name}\n${rule} == ${is}\n====\n`, "Question_.cfg": `${goal ? uncommented(cfg).replace(RULES, "") : cfg}\nINVARIANT ${rule}\n` };
}

/** Looks at every performance. The verdict is "holds", "broken", "silence" where no step is possible, or "unfinished".
    With `goal`, it looks for a shortest performance that gets to Goal: "found", "never" or "unfinished".
    `trace` is the performance that shows it: the state and sound of each moment. */
export async function check(source, { goal = false, seconds = 60, signal } = {}) {
  const files = question(source, goal);
  const { status, output, result } = await run([...(goal ? PLAIN : PLAIN.slice(0, 1)), "-timeout", String(seconds), "-config", "Question_.cfg", "Question_"], { files, signal });
  const { states = [], violated = [], distinct = 0 } = result ?? {};
  if (!(status in VERDICT)) throw new Error([complaint(output), ...(states.length ? [`That is where ${says(states.at(-1)).join(" and ")}, after ${states.length} moments.`] : [])].join("\n"));
  if (!distinct && !states.length) throw new Error("Init has no solution");
  const verdict = goal ? { holds: "never", broken: "found" }[VERDICT[status]] ?? VERDICT[status] : VERDICT[status], trace = [];
  if (states.length) {
    const { model, steps } = await load(source, states);
    try { for (const s of steps) trace.push(await heard(model, s)); } finally { model.close(); }
  }
  return { verdict, violated: goal ? [] : violated, distinct, trace };
}
