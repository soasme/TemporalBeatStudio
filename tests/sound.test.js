import assert from "node:assert/strict";
import { test } from "node:test";
import { midi, wav } from "../src/files.js";
import { DRUMS, Mixer, RATE, VOICES, events, hertz, record, render, stepSeconds } from "../src/sound.js";
import { perform, seeded, song, text } from "./helpers.js";

const all = (e, each = 0.125) => render(e, each).map((t) => t.until(Infinity));
const ABOUT = { bpm: 120, beat: 4, swing: 0 };
/** How much of a frequency there is in samples. */
function power(samples, hz) {
  let a = 0, b = 0;
  for (let i = 500; i < Math.min(samples.length, 20000); i++) { a += samples[i] * Math.cos(2 * Math.PI * hz * i / RATE); b += samples[i] * Math.sin(2 * Math.PI * hz * i / RATE); }
  return a * a + b * b;
}

test("Beat.tla has the voices and drums that there are", () => {
  const named = (what) => [...new RegExp(`LOCAL ${what} +== \\{(.*)\\}`).exec(text("src/Beat.tla"))[1].matchAll(/"(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(named("Voices"), VOICES);
  assert.deepEqual(named("Drums"), DRUMS);
});

test("every voice is in tune, over the notes it is for", () => {
  for (const [who, low, high] of [["bass", 33, 57], ["acid", 33, 69], ["keys", 48, 84], ["pad", 48, 76], ["pluck", 45, 96], ["bell", 60, 96], ["marimba", 48, 96], ["lead", 60, 88]]) {
    assert(VOICES.includes(who));
    for (let pitch = low; pitch <= high; pitch += 5) {
      const [samples] = all({ who, pitch, steps: 4, bright: 0.5 }), cents = [-24, -16, -8, 0, 8, 16, 24].map((c) => [power(samples, hertz(pitch) * 2 ** (c / 1200)), c]).sort((a, b) => b[0] - a[0])[0][1];
      assert(Math.abs(cents) <= 8, `${who} ${pitch} is off by ${cents} cents`);
    }
  }
});

test("no sound is broken, however it is asked for", () => {
  for (const who of VOICES) for (const pitch of [12, 40, 64, 91, 120]) for (const steps of [1, 64]) for (const bright of [0, 0.5, 1]) for (const samples of all({ who, pitch, steps, bright }, 0.05)) {
    assert(samples.every((x) => Number.isFinite(x) && Math.abs(x) < 1.5), `${who} ${pitch} ${steps} ${bright}`);
    assert(Math.abs(samples.at(-1)) < 0.01, `${who} ends with a click`);
  }
  for (const who of DRUMS) assert(all({ who, pitch: null })[0].some((x) => Math.abs(x) > 0.1), `${who} is silent`);
});

test("a tape is the same, however it is wound", () => {
  const [whole] = all({ who: "acid", pitch: 41, steps: 3, bright: 0.7 }), [other] = render({ who: "acid", pitch: 41, steps: 3, bright: 0.7 }, 0.12500001);
  const [bits] = render({ who: "acid", pitch: 41, steps: 3, bright: 0.700001 }, 0.125);
  for (let i = 0; i < 9000; i += 37) bits.until(i);
  bits.until(9000); other.until(9000);
  assert(bits.samples.slice(0, 9000).every((x, i) => Math.abs(x - whole[i]) < 1e-3));
});

test("steps are as long as the tempo says, and none is lost", () => {
  for (const about of [{ bpm: 97, beat: 4, swing: 0 }, { bpm: 400, beat: 16, swing: 75 }, { bpm: 20, beat: 1, swing: 30 }]) {
    const mixer = new Mixer(); let n = 0;
    for (let i = 0; i < 40; i++) n += mixer.step([], about)[0].length;
    assert(Math.abs(n - 40 * stepSeconds(about) * RATE) <= 1);
  }
});

const begins = (samples) => samples.findIndex((x) => Math.abs(x) > 1e-3);
test("every second step waits for the swing", () => {
  const about = { ...ABOUT, swing: 50 };
  const at = (nth) => { const mixer = new Mixer(); for (let i = 0; i < nth; i++) mixer.step([], about); return begins(mixer.step([["Hit", "rim", 100]], about)[0]); };
  assert.deepEqual([at(2), at(3)], [at(0), at(1)]);
  assert.equal(at(1) - at(0), Math.round(0.5 * stepSeconds(about) * RATE));
});

test("the kick pushes the pad down, and it comes back", () => {
  const pad = (hit) => { const mixer = new Mixer(); mixer.step([["Note", "pad", 72, 32, 100]], ABOUT); for (let i = 0; i < 7; i++) mixer.step([], ABOUT); return [hit, [], [], [], []].map((s) => power(mixer.step(s, ABOUT)[0], hertz(72))); };
  const without = pad([]), pushed = pad([["Hit", "kick", 100]]);
  assert.deepEqual(without, pad([["Hit", "kick", 0]]));
  assert(pushed[0] < without[0] * 0.8 && pushed[4] > without[4] * 0.95, `${pushed} ${without}`);
});

test("Volume and Bright hold until they are set again", () => {
  const settings = {}, note = ["Note", "pad", 60, 4, 80];
  assert.deepEqual(events([note, ["Volume", "pad", 50], ["Bright", "pad", 90]], settings).map((e) => [e.volume, e.bright]), [[0.4, 0.9]]);
  assert.deepEqual(events([note], settings).map((e) => [e.volume, e.bright]), [[0.4, 0.9]]);
  assert.deepEqual(events([note, ["Volume", "pad", 0]], settings), []);
  assert.deepEqual(events([["Note", "bell", 400, 0, 900]], settings), [{ who: "bell", pitch: 120, steps: 1, volume: 2, bright: 0.5 }]);
});

test("anything that can be asked for is mixed, and stays in bounds", () => {
  const random = seeded(7), pick = (xs) => xs[Math.floor(random() * xs.length)], number = (low, high) => low + Math.floor(random() * (high - low + 1));
  for (let round = 0; round < 12; round++) {
    const mixer = new Mixer();
    for (let i = 0; i < 24; i++) {
      const about = { bpm: number(60, 400), beat: number(1, 8), swing: number(0, 75) };
      const sound = Array.from({ length: number(0, 9) }, () => pick([() => ["Note", pick(VOICES), number(-50, 200), number(-3, 70), number(-20, 300)], () => ["Hit", pick(DRUMS), number(-20, 300)], () => [pick(["Volume", "Bright"]), pick(VOICES), number(-50, 250)]])());
      for (const side of mixer.step(sound, about)) assert(side.every((x) => Math.abs(x) <= 1), JSON.stringify([round, i, sound]));
    }
  }
});

test("the page and tbeat mix alike: a record is its steps, one after another", async () => {
  const { moments, about } = await perform(song("Rain"), 40), sounds = moments.map((m) => m.sound), mixer = new Mixer(), steps = sounds.map((s) => mixer.step(s, about)[1]), [, whole] = record(sounds, about);
  let at = 0;
  for (const s of steps) { assert.deepEqual(s, whole.slice(at, at + s.length)); at += s.length; }
  assert(whole.length - at >= 3 * RATE - 1 && Math.abs(whole.at(-1)) < 0.01, "and it rings out");
});

test("a WAV file says what is in it", () => {
  const bytes = Buffer.from(wav([Float32Array.of(0, 1, -1), Float32Array.of(0.5, 0, 0)]));
  assert.equal(bytes.length, 44 + 12);
  assert.deepEqual([bytes.toString("latin1", 0, 4), bytes.readUInt32LE(4), bytes.toString("latin1", 8, 16), bytes.readUInt16LE(22), bytes.readUInt32LE(24), bytes.readUInt32LE(28), bytes.readUInt32LE(40)], ["RIFF", 48, "WAVEfmt ", 2, RATE, RATE * 4, 12]);
  assert.deepEqual([44, 46, 48, 50, 52, 54].map((i) => bytes.readInt16LE(i)), [0, 16383, 32767, 0, -32767, 0]);
});

/** Reads a MIDI file, strictly: [{name, notes: [[at, key, to]]}], and the ticks and microseconds of a beat. */
function readMidi(bytes) {
  let at = 0;
  const take = (n) => { let x = 0; while (n--) x = x * 256 + bytes[at++]; return x; }, long = () => { let x = 0, b; do { b = bytes[at++]; x = x * 128 + (b & 127); } while (b & 128); return x; };
  const word = (n) => String.fromCharCode(...bytes.slice(at, (at += n)));
  assert.equal(word(4), "MThd"); assert.equal(take(4), 6); assert.equal(take(2), 1);
  const count = take(2), per = take(2), tracks = []; let tempo;
  for (let i = 0; i < count; i++) {
    assert.equal(word(4), "MTrk");
    const end = take(4) + at, track = { name: "", notes: [] }, down = new Map(); let now = 0, over = false;
    while (at < end) {
      now += long();
      const kind = take(1);
      if (kind === 255) { const what = take(1), n = long(); if (what === 81) tempo = take(n); else if (what === 3) track.name = word(n); else { assert.equal(what, 47); over = at === end; } }
      else if (kind >> 4 === 12) take(1);
      else { const key = take(1), loud = take(1); if (kind >> 4 === 9) { assert(!down.has(key) && loud > 0, `key ${key} goes down twice`); down.set(key, now); } else { assert.equal(kind >> 4, 8); track.notes.push([down.get(key), key, now]); assert(down.delete(key)); } }
    }
    assert(over && !down.size);
    tracks.push(track);
  }
  assert.equal(at, bytes.length);
  return { per, tempo, tracks };
}
test("a MIDI file has every note, when it sounds", async () => {
  for (const name of ["Drop", "Rain", "Phase"]) {
    const { moments, about } = await perform(song(name), 200), { per, tempo, tracks } = readMidi(midi(moments.map((m) => m.sound), about)), settings = {};
    assert.equal(tempo, Math.round(60e6 / about.bpm));
    const wanted = moments.flatMap((m, i) => events(m.sound, settings).filter((e) => e.pitch !== null).map((e) => `${e.who} ${e.pitch} ${Math.round((i + (i % 2 ? about.swing / 100 : 0)) * per / about.beat)}`));
    assert.deepEqual(tracks.filter((t) => t.name && t.name !== "drums").flatMap((t) => t.notes.map(([at, key]) => `${t.name} ${key} ${at}`)).sort(), [...new Set(wanted)].sort());
  }
});
