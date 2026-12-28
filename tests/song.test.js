// What a song promises, whatever the song.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Song, check, flatten, fmt, padsOf } from "../src/song.js";
import { names, perform, seeded, song, spec } from "./helpers.js";

const subsets = (xs) => xs.reduce((all, x) => [...all, ...all.map((s) => [...s, x])], [[]]);

// The two ways through a spec are held to each other: what can be played is what is checked, no more and no less.
for (const source of [...["Philosophers", "Phase", "Rain", "Hello"].map((n) => song(n)), song("Drop", { "Long  == 8": "Long  == 2" }), spec("Broken"), spec("Silence")]) {
  test(`${source.name}: playing reaches the states that the checker sees`, { timeout: 120000 }, async () => {
    const playing = await Song.open(source), pads = subsets(padsOf(source.tla)), reached = new Map();
    const starts = await playing.model.initial(), queue = starts.map(({ state: { nth_, ...state }, ...s }) => ({ ...s, state }));
    for (const s of queue) reached.set(fmt(s.state), s);
    while (queue.length) {
      playing.at = queue.pop();
      for (const held of pads) for (const s of await playing.ways(held)) if (!reached.has(fmt(s.state))) { reached.set(fmt(s.state), s); queue.push(s); }
    }
    playing.close();
    const { distinct } = await check({ ...source, cfg: "" });
    assert.equal(reached.size, distinct);
  });
}

test("a seed is one performance, and another seed another", async () => {
  const once = await perform(song("Rain"), 200), again = await perform(song("Rain"), 200), other = await perform(song("Rain"), 200, { seed: 2 });
  assert.deepEqual(once, again);
  assert.notDeepEqual(once.moments, other.moments);
});

test("a state is one way on, however many reasons there are for it, and all are as likely", async () => {
  const { moments } = await perform(song("Acid"), 200);
  assert.equal(Math.max(...moments.map((m) => m.ways)), 9);   // as it is, or with one of eight bits turned over
  const playing = await Song.open(song("Hello"), { random: seeded(3) });
  let up = 0, all = 0, before = 0;
  for (let i = 0; i < 6000; i++) { const { state: { note }, ways } = await playing.next(); if (ways === 2) { all++; up += note > before; } before = note; }
  playing.close();
  assert(Math.abs(up / all - 0.5) < 0.04, `${up} of ${all}`);
});

test("ghosts are what the others would have sounded like", async () => {
  const { moments } = await perform(song("Rain"), 100, { ghosts: 6 });
  for (const m of moments) assert.equal(m.ghosts.length, Math.min(6, m.ways - 1));
  assert(moments.some((m) => m.ghosts.length > 1));
});

test("the performer is heard", async () => {
  const last = async (count, hold) => (await perform(song("Acid"), count, { hold })).moments.at(-1).state;
  assert.equal((await last(41, () => ["open"])).cut, 8);
  assert.equal((await last(81, (i) => (i < 40 ? ["open"] : []))).cut, 1);
  assert.equal((await last(9, () => ["open", "break"])).bare, true);
});

test("a song that is changed goes on from where it is", async () => {
  const old = await Song.open(song("Drop"));
  for (let i = 0; i < 38; i++) await old.next();
  const { state } = old.at, changed = await Song.open(song("Drop", { "Tempo == 122": "Tempo == 90" }));
  await changed.goTo({ ...state, gone: 7 });
  assert.deepEqual(changed.at.state, state);
  assert.equal((await changed.next()).state.step, (state.step + 1) % 16);
  await changed.restart();
  assert.deepEqual(await changed.next(), changed.first);
  old.close(); changed.close();
});

test("a state with every kind of value goes on from where it is", async () => {
  const playing = await Song.open(spec("Values")), { state } = playing.at;
  await playing.goTo(state);
  assert.deepEqual(playing.at.state, state);
  playing.close();
});

test("a long performance lets go of what went by, and nobody notices", { timeout: 60000 }, async () => {
  const { moments } = await perform(song("Hello"), 8100);
  moments.forEach((m, i) => assert.equal(m.state.step, i % 16));
});

test("stubborn philosophers fall silent, each with a fork", async () => {
  const r = await check(song("Philosophers", { "Polite == TRUE": "Polite == FALSE" }));
  assert.equal(r.verdict, "silence");
  assert.equal(new Set(r.trace.at(-1).state.forks.values()).size, 5);
});
test("a strict canon paints itself into a corner", async () => assert.equal((await check(song("Canon", { "Strict == FALSE": "Strict == TRUE" }))).verdict, "silence"));
test("a drop that three may call is found out", async () => {
  const r = await check(song("Drop", { "ready = Players            \\* commit": "Cardinality(ready) > 2" }));
  assert.deepEqual([r.verdict, r.violated], ["broken", ["Together"]]);
});

test("Goal is looked for whatever the .cfg says", async () => {
  const cfg = "INVARIANTS InRange InRange \\* twice\nINIT Init\nINVARIANT InRange\nNEXT Next\nPROPERTY Spec";
  assert.equal((await check({ ...song("Hello"), cfg }, { goal: true })).trace.length, 17);
  const broken = song("Hello", { "InRange == note \\in -3..6": "InRange == note < 2" });
  assert.equal((await check(broken)).verdict, "broken");
  assert.equal((await check(broken, { goal: true })).trace.length, 17);
  await assert.rejects(check(spec("Library"), { goal: true }), /does not define Goal/);
});
test("a check can be called off, and runs out of time", async () => {
  const abort = new AbortController(), endless = { ...spec("Silence"), tla: spec("Silence").tla.replace("left > 0 /\\ left' = left - 1", "left' = left + 1") };
  setTimeout(() => abort.abort(), 200);
  await assert.rejects(check(endless, { signal: abort.signal }));
  assert.equal((await check(endless, { seconds: 1 })).verdict, "unfinished");
});

test("the pads are those that the spec names, but not in a comment", () => {
  assert.deepEqual(padsOf('Next == \\E h \\in Hands({"a", "b c"}) : x\n\\* Hands({"d"})\n(* Hands({"e"}) *)\nA == Hands( {"a","f"} )'), ["a", "b c", "f"]);
});
test("what is not a sound is said to be none", () => {
  for (const no of [7, "Hit", ["Hit"], ["Hit", "gong", 100], ["Note", "bell", 60, 1], ["Note", "bell", "C", 1, 100], ["toString", "bell", 1], { a: 1 }, true]) assert.throws(() => flatten(no), /not a sound/);
});
test("every song in the menu is there, and none is left out", async () => {
  const { default: menu } = await import("../web/songs.json", { with: { type: "json" } });
  assert.deepEqual(menu.map(([name]) => name).sort(), names("songs").sort());
});
