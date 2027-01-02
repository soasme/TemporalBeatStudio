// The template songs: each teaches one idea, has a rule that it holds, and a planted bug that the rule catches.
import assert from "node:assert/strict";
import { test } from "node:test";
import { check } from "../src/song.js";
import { song } from "./helpers.js";

// [song, what to break, the rule that must notice it]
const BUGS = [
  ["Changes", { "Third(root) == IF root = 9 THEN 3 ELSE 4": "Third(root) == 4" }, "InTheKey"],
  ["Walker", { "{q \\in Low..High : /\\ InKey(q, Key, Major)": "{q \\in Low..High : /\\ TRUE" }, "InTheKey"],
  ["Answer", { "Fits(n, i) == ~Clash(Pitch(n), Pitch(call[i]))": "Fits(n, i) == TRUE" }, "Agree"],
  ["Fills", { "Choices(b) == IF b = 3 THEN Fills ELSE {\"none\"}": "Choices(b) == Fills \\cup {\"none\"}" }, "FillsEndTheFourth"],
  ["Euclid", { "Lands(s) == Euclid(Hits, Size, s)": "Lands(s) == ((s % Size) * Hits) % Size <= Hits" }, "Whole"],
  ["Euclid", { "Lands(s) == Euclid(Hits, Size, s)": "Lands(s) == s < Hits" }, "Even"],
  ["Improv", { "{q \\in Low..High : InKey(q, Root, Pentatonic) /\\": "{q \\in Low..High : TRUE /\\" }, "InTheScale"],
  ["Round", { "Gap  == 4": "Gap  == 3" }, "Harmony"],
  ["Riser", { "ELSE IF energy = Top THEN": "ELSE IF energy >= Top - 2 THEN" }, "Earned"],
  ["Cross", { "Right == 4 ": "Right == 6 " }, "MeetOnce"],
  ["Mode", { "InKey(q, Tonic, Phrygian)\n": "InKey(q, Tonic, Major)\n" }, "InTheMode"],
  ["Drunk", { "(n # note \\/ run < 2)": "TRUE" }, "AtMostTwice"],
  ["Arp", { "note' = Tones(b)[i]": "note' = Tones(bar)[i]" }, "OnTheChord"],
  ["Shuffle", { "ghost' \\in IF Free(step') THEN BOOLEAN ELSE {FALSE}": "ghost' \\in BOOLEAN" }, "Clear"],
  ["Drift", { "<<60, 64, 67, 72, 76, 72, 67, 64>>": "<<60, 64, 67, 72, 76, 72, 65, 64>>" }, "NeverGrate"],
  ["Quest", { "<<74, 0, 72, 0, 69, 0, 72, 74, 0, 0, 77, 0, 76, 74, 72, 0>>": "<<74, 0, 72, 0, 69, 0, 72, 74, 0, 0, 77, 0, 68, 74, 72, 0>>" }, "InTheKey"],
  ["Quest", { "ELSE UNCHANGED <<bar, mode>>": "ELSE /\\ UNCHANGED bar /\\ mode' = IF \"enemy\" \\in held THEN \"battle\" ELSE \"explore\"" }, "OnTheBarLine"],
];

for (const [name, changes, rule] of BUGS) {
  test(`${name}: the rule ${rule} holds, and catches a planted bug`, { timeout: 120000 }, async () => {
    assert.equal((await check(song(name))).verdict, "holds");
    const r = await check(song(name, changes));
    assert.equal(r.verdict, "broken");
    assert(r.violated.includes(rule), `${r.violated}`);
  });
}

test("Riser: the drop can land, and in no more than Top + 1 bars", async () => {
  const r = await check(song("Riser"), { goal: true });
  assert.equal(r.verdict, "found");
  assert(r.trace.length <= 16 * (6 + 1) + 1, `${r.trace.length} moments`);
});
test("Riser: a build that cannot fill never drops", async () => {
  const stuck = song("Riser", { "energy' = IF \"tease\" \\in held THEN energy ELSE energy + 1": "energy' = IF \"tease\" \\in held THEN energy ELSE Min(energy + 1, Top - 1)" });
  assert.equal((await check(stuck, { goal: true })).verdict, "never");
  assert.equal((await check(stuck)).verdict, "holds");   // nothing is unearned, and that is the trouble
});

test("Walker and Mode never get stuck, whatever the sliders say", { timeout: 120000 }, async () => {
  for (const reach of [4, 7]) assert.equal((await check(song("Walker", { "Reach == 4 ": `Reach == ${reach} ` }))).verdict, "holds", `Walker ${reach}`);
  for (const reach of [3, 4, 5]) assert.equal((await check(song("Mode", { "Reach == 4 ": `Reach == ${reach} ` }))).verdict, "holds", `Mode ${reach}`);
});
test("the songs that have numbers to turn hold at each end", { timeout: 120000 }, async () => {
  for (const [name, from, to] of [["Euclid", "Hits  == 5 ", 1], ["Euclid", "Hits  == 5 ", 8], ["Improv", "Reach == 5 ", 2], ["Improv", "Reach == 5 ", 7], ["Drunk", "Reach == 1 ", 3], ["Shuffle", "Swing == 33 ", 75]]) {
    assert.equal((await check(song(name, { [from]: `${from.split("==")[0]}== ${to} ` }))).verdict, "holds", `${name} ${to}`);
  }
});
test("Cross with numbers that share a factor meets more than once", async () => {
  assert.equal((await check(song("Cross", { "Left  == 3 ": "Left  == 2 " }))).verdict, "broken");
});
