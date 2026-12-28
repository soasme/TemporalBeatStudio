import { readFileSync, readdirSync } from "node:fs";
import { Song } from "../src/song.js";

export const at = (f) => new URL(`../${f}`, import.meta.url);
export const text = (f) => readFileSync(at(f), "utf8");
export const names = (folder) => readdirSync(at(folder)).filter((f) => f.endsWith(".tla")).map((f) => f.slice(0, -4));
const library = text("src/Beat.tla");

/** A song of songs/, with these parts of its text changed. */
export function song(name, changes = {}) {
  let tla = text(`songs/${name}.tla`);
  for (const [old, now] of Object.entries(changes)) {
    if (!tla.includes(old)) throw new Error(`${name} has no ${old}`);
    tla = tla.replace(old, now);
  }
  return { name, tla, cfg: text(`songs/${name}.cfg`), library };
}
/** A test of tests/spec: a module, then its configuration. */
export function spec(name) {
  const [tla, cfg] = text(`tests/spec/${name}.tla`).split(/^(?<=^====\n)/m);
  return { name, tla, cfg, library };
}
export const seeded = (seed) => { let t = seed; return () => { t = (Math.imul(t, 1103515245) + 12345) & 0x7fffffff; return t / 2 ** 31; }; };

/** The first moments of a performance, with the pads that `hold` gives for each. */
export async function perform(source, count, { seed = 1, hold = () => [], ghosts = 0 } = {}) {
  const song = await Song.open(source, { random: seeded(seed) }), moments = [];
  try {
    for (let i = 0; i < count; i++) {
      const moment = await song.next({ held: hold(i), ghosts });
      if (!moment) break;
      moments.push(moment);
    }
  } finally { song.close(); }
  return { moments, about: song.about };
}
