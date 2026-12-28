// The files that a performance can be kept in.
import { RATE, events } from "./sound.js";

/** A 16-bit WAV file, as bytes. */
export function wav([left, right]) {
  const n = left.length, bytes = new Uint8Array(44 + n * 4), v = new DataView(bytes.buffer), text = (at, s) => [...s].forEach((c, i) => (bytes[at + i] = c.charCodeAt(0)));
  text(0, "RIFF"); v.setUint32(4, 36 + n * 4, true); text(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, RATE, true); v.setUint32(28, RATE * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); text(36, "data"); v.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, left[i] * 32767, true); v.setInt16(46 + i * 4, right[i] * 32767, true); }
  return bytes;
}

const GM = { bass: 38, acid: 87, keys: 4, pad: 89, pluck: 24, bell: 14, marimba: 12, lead: 80 };
const GM_DRUM = { kick: 36, snare: 38, clap: 39, hat: 42, open: 46, rim: 37, tom: 45, shaker: 70, crackle: null };
const PER = 960;   // ticks in a beat
/** A standard MIDI file of a performance: a track of the tempo, one for each voice, and one for the drums. */
export function midi(steps) {
  const tracks = new Map(), settings = {}, long = (n) => { const out = [n & 127]; while ((n >>= 7)) out.unshift((n & 127) | 128); return out; };
  const tempo = [];
  let begins = 0, bpm;
  for (const { sound, about, nth } of steps) {
    const each = PER / about.beat, at = Math.round(begins + (nth % 2 ? about.swing / 100 * each : 0));
    if (about.bpm !== bpm) { bpm = about.bpm; const us = Math.round(60e6 / bpm); tempo.push([Math.round(begins), 255, 81, 3, us >> 16, (us >> 8) & 255, us & 255]); }
    begins += each;
    for (const e of events(sound, settings)) {
      const key = e.pitch === null ? GM_DRUM[e.who] : e.pitch, name = e.pitch === null ? "drums" : e.who;
      if (key === null) continue;
      if (!tracks.has(name)) tracks.set(name, new Map());
      const notes = tracks.get(name), all = notes.get(key) ?? notes.set(key, []).get(key), before = all.at(-1);
      if (before?.at === at) continue;
      if (before) before.to = Math.min(before.to, at);   // a key goes up before it goes down again
      all.push({ at, to: at + Math.round(e.steps * each * 0.96), loud: Math.max(1, Math.min(127, Math.round(100 * e.volume))) });
    }
  }
  const chunk = (id, data) => [...id].map((c) => c.charCodeAt(0)).concat([24, 16, 8, 0].map((s) => (data.length >>> s) & 255), data);
  const track = (moves, data = []) => { let now = 0; for (const [at, ...bytes] of moves) { data.push(...long(at - now), ...bytes); now = at; } return chunk("MTrk", [...data, 0, 255, 47, 0]); };
  let out = chunk("MThd", [0, 1, 0, tracks.size + 1, PER >> 8, PER & 255]).concat(track(tempo));
  let next = 0;
  for (const [name, notes] of tracks) {
    const ch = name === "drums" ? 9 : next++, moves = [];
    for (const [key, all] of notes) for (const x of all) moves.push([x.at, 0x90 | ch, key, x.loud], [x.to, 0x80 | ch, key, 0]);
    moves.sort((a, b) => a[0] - b[0] || a[1] - b[1]);   // up goes before down
    const names = [0, 255, 3, name.length, ...[...name].map((c) => c.charCodeAt(0))];
    out = out.concat(track(moves, ch === 9 ? names : [...names, 0, 0xc0 | ch, GM[name]]));
  }
  return Uint8Array.from(out);
}
