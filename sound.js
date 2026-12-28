// How a song sounds: every voice and drum, and the one mixer that both the page and tbeat play through.

export const RATE = 44100;
const TAU = 2 * Math.PI;
export const hertz = (pitch) => 440 * 2 ** ((pitch - 69) / 12);

function noise(seed = 1) {
  let x = seed >>> 0 || 1;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 2147483648 - 1; };
}

/** A resonant filter, Chamberlin's state variable one run twice a sample. Gives low, band and high. */
function filter() {
  let low = 0, band = 0;
  return (x, hz, damp, want = "low") => {
    const f = 2 * Math.sin(Math.PI * Math.min(hz, RATE * 0.22) / (RATE * 2));
    let high = 0;
    for (let k = 0; k < 2; k++) { low += f * band; high = x - low - damp * band; band += f * high; }
    return want === "low" ? low : want === "band" ? band : high;
  };
}

/** A sawtooth or a square with its corners rounded off, so that it does not whistle. */
function osc(phase = 0) {
  let p = phase;
  const blep = (t, d) => (t < d ? (t /= d, t + t - t * t - 1) : t > 1 - d ? (t = (t - 1) / d, t * t + t + t + 1) : 0);
  return {
    saw(hz) { const d = hz / RATE; p += d; if (p >= 1) p -= 1; return 2 * p - 1 - blep(p, d); },
    square(hz, w = 0.5) { const d = hz / RATE; p += d; if (p >= 1) p -= 1; let q = p + 1 - w; if (q >= 1) q -= 1; return (p < w ? 1 : -1) + blep(p, d) - blep(q, d); },
  };
}

/** The samples f(t) of a sound, worked out only as far as they are heard, so that a long note costs no more at its start than a short one. */
class Tape {
  constructor(seconds, f) { this.samples = new Float32Array(Math.ceil(seconds * RATE)); this.f = f; this.made = 0; }
  until(end) {
    const { samples, f } = this, n = samples.length;
    for (; this.made < Math.min(end, n); this.made++) samples[this.made] = f(this.made / RATE) * Math.min(1, (n - this.made) / 400);   // the last few milliseconds fade
    return samples;
  }
}
const gate = (t, attack, held, release) => Math.min(1, t / attack) * (t < held ? 1 : Math.exp(-(t - held) / release));

// Each voice: (hertz, seconds held, brightness from 0 to 1) -> tapes, one or two
const VOICE = {
  bass(hz, held, bright) {
    const o = osc(), f = filter();
    return [new Tape(held + 0.25, (t) => {
      const x = 0.55 * o.saw(hz) + 0.75 * Math.sin(TAU * hz * t);
      return 0.62 * Math.tanh(1.3 * f(x, 90 + 1900 * bright * bright + 1200 * bright * Math.exp(-t / 0.09), 0.9)) * gate(t, 0.004, held, 0.05);
    })];
  },
  acid(hz, held, bright) {
    const o = osc(), f = filter();
    return [new Tape(held + 0.18, (t) => {
      const cut = 130 + 3300 * bright ** 2 + (500 + 2600 * bright) * Math.exp(-t / 0.11);
      return 0.42 * Math.tanh(2.2 * f(o.saw(hz), cut, 0.17)) * gate(t, 0.003, held * 0.9, 0.03);
    })];
  },
  keys(hz, held, bright) {
    const make = (off) => new Tape(held + 0.9, (t) => {
      const tine = Math.sin(TAU * hz * 14 * t) * Math.exp(-t / 0.05) * 0.25 * bright;
      const body = Math.sin(TAU * hz * t + (0.5 + 1.3 * bright) * Math.exp(-t / 0.5) * Math.sin(TAU * hz * t));
      return 0.3 * (body + tine) * Math.exp(-t / 1.6) * gate(t, 0.003, held, 0.18) * (1 + 0.16 * Math.sin(TAU * 4.6 * t + off));
    });
    return [make(0), make(Math.PI)];
  },
  pad(hz, held, bright) {
    const make = (d) => {
      const os = [osc(0.1), osc(0.43), osc(0.77)], f = filter(), up = Math.min(0.5, held * 0.4);
      return new Tape(held + 0.9, (t) => {
        const x = os[0].saw(hz * (1 + d)) + os[1].saw(hz * (1 - d * 1.3)) + 0.7 * os[2].saw(hz * 0.5 * (1 + d * 0.5));
        return 0.13 * f(x, 260 + 1900 * bright + 180 * Math.sin(TAU * 0.23 * t + d * 900), 1.1) * gate(t, up, held, 0.3);
      });
    };
    return [make(0.0031), make(-0.0037)];
  },
  pluck(hz, held, bright) {   // a string, as Karplus and Strong pluck one
    const size = Math.max(2, Math.floor(RATE / hz + 0.5)), part = RATE / hz + 0.5 - size, line = new Float32Array(size + 1), rnd = noise(7);
    let s = 0;
    const soft = 0.25 + 0.6 * bright;
    for (let i = 0; i <= size; i++) line[i] = s += soft * (rnd() - s);
    let mean = 0;
    for (const x of line) mean += x / line.length;
    for (let i = 0; i <= size; i++) line[i] -= mean;
    let at = 0;
    const decay = Math.exp(-1 / (hz * 0.55)), n = size + 1;
    return [new Tape(Math.min(held + 1.1, 2.6), (t) => {
      const a = line[at], b = line[(at + 1) % n], c = line[(at + 2) % n];
      const read = a * part + b * (1 - part);
      line[at] = decay * 0.5 * (read + b * part + c * (1 - part));
      at = (at + 1) % n;
      return 0.75 * read * (t < held ? 1 : Math.exp(-(t - held) / 0.35));
    })];
  },
  bell(hz, held, bright) {
    const parts = [[1, 0.5, 1.5], [2.005, 0.24, 1.0], [3.01, 0.12 * (0.5 + bright), 0.55], [5.43, 0.07 * (0.4 + bright), 0.22], [0.5, 0.12, 1.4]];
    return [new Tape(Math.min(held + 1.7, 3.2), (t) => {
      let x = 0;
      for (const [r, a, d] of parts) x += a * Math.sin(TAU * hz * r * t) * Math.exp(-t / d);
      return 0.42 * x * Math.min(1, t / 0.002);
    })];
  },
  marimba(hz, held, bright) {
    const rnd = noise(5);
    return [new Tape(0.9, (t) => Math.min(1, t / 0.0015) * (0.62 * Math.sin(TAU * hz * t) * Math.exp(-t / (0.12 + 45 / (hz + 100)))
      + (0.1 + 0.16 * bright) * Math.sin(TAU * hz * 3.93 * t) * Math.exp(-t / 0.045)
      + 0.05 * Math.sin(TAU * hz * 9.2 * t) * Math.exp(-t / 0.015) + 0.09 * rnd() * Math.exp(-t / 0.004)))];
  },
  lead(hz, held, bright) {
    const a = osc(), b = osc(0.3), f = filter();
    return [new Tape(held + 0.25, (t) => {
      const v = hz * (1 + 0.004 * Math.min(1, t / 0.25) * Math.sin(TAU * 5.4 * t));
      return 0.3 * f(0.6 * a.square(v, 0.42) + 0.5 * b.saw(v * 1.004), 500 + 4200 * bright + 1500 * Math.exp(-t / 0.1), 0.8) * gate(t, 0.006, held, 0.07);
    })];
  },
};

const DRUM = {
  kick() { let p = 0; return new Tape(0.42, (t) => { p += (47 + 125 * Math.exp(-t / 0.028) + 260 * Math.exp(-t / 0.004)) / RATE; return 0.98 * Math.tanh(1.5 * Math.sin(TAU * p) * Math.exp(-t / 0.13)); }); },
  snare() { const r = noise(3), f = filter(); return new Tape(0.3, (t) => 0.36 * Math.sin(TAU * (178 + 60 * Math.exp(-t / 0.015)) * t) * Math.exp(-t / 0.06) + 0.56 * f(r(), 1800, 0.9, "high") * Math.exp(-t / 0.075)); },
  clap() { const r = noise(11), f = filter(); return new Tape(0.32, (t) => { let e = Math.exp(-Math.max(0, t - 0.03) / 0.07) * (t > 0.03 ? 1 : 0); for (const d of [0, 0.011, 0.021]) if (t >= d && t < 0.03) e = Math.max(e, Math.exp(-(t - d) / 0.004)); return 0.75 * f(r(), 1250, 0.6, "band") * e; }); },
  hat() { const r = noise(17), f = filter(); return new Tape(0.09, (t) => 0.42 * f(r(), 7800, 0.8, "high") * Math.exp(-t / 0.018)); },
  open() { const r = noise(19), f = filter(); return new Tape(0.34, (t) => 0.33 * f(r(), 7000, 0.7, "high") * Math.exp(-t / 0.1)); },
  rim() { return new Tape(0.07, (t) => 0.5 * (Math.sin(TAU * 1720 * t) + 0.6 * Math.sin(TAU * 820 * t)) * Math.exp(-t / 0.009)); },
  tom() { let p = 0; return new Tape(0.4, (t) => { p += (105 + 75 * Math.exp(-t / 0.05)) / RATE; return 0.7 * Math.sin(TAU * p) * Math.exp(-t / 0.12); }); },
  shaker() { const r = noise(23), f = filter(); return new Tape(0.12, (t) => 0.4 * f(r(), 5600, 0.6, "band") * Math.min(1, t / 0.018) * Math.exp(-t / 0.028)); },
  crackle() { const r = noise(29); return new Tape(0.6, () => { const x = r(); return 0.006 * x + (x > 0.9988 ? 0.22 * r() : 0); }); },
};

// Where each one stands: pan from -1 to 1, how much goes to the room and to the echo, and how far the kick pushes it down.
const PLACE = {
  bass: { pan: 0, room: 0, echo: 0, duck: 0.45 }, acid: { pan: 0, room: 0.05, echo: 0.16, duck: 0.25 }, keys: { pan: 0, room: 0.2, echo: 0.06, duck: 0.3 },
  pad: { pan: 0, room: 0.35, echo: 0, duck: 0.6 }, pluck: { pan: -0.22, room: 0.24, echo: 0.14, duck: 0.15 }, bell: { pan: 0.25, room: 0.4, echo: 0.2, duck: 0 },
  marimba: { pan: 0.24, room: 0.2, echo: 0, duck: 0 }, lead: { pan: 0.1, room: 0.2, echo: 0.24, duck: 0.15 },
  kick: { pan: 0, room: 0, echo: 0, duck: 0 }, snare: { pan: 0.05, room: 0.16, echo: 0, duck: 0 }, clap: { pan: -0.05, room: 0.24, echo: 0, duck: 0 },
  hat: { pan: 0.25, room: 0.03, echo: 0, duck: 0 }, open: { pan: 0.2, room: 0.05, echo: 0, duck: 0 }, rim: { pan: -0.3, room: 0.16, echo: 0, duck: 0 },
  tom: { pan: -0.2, room: 0.2, echo: 0, duck: 0 }, shaker: { pan: -0.3, room: 0.05, echo: 0, duck: 0 }, crackle: { pan: 0, room: 0, echo: 0, duck: 0 },
};

export const VOICES = Object.keys(VOICE), DRUMS = Object.keys(DRUM);

const between = (low, x, high) => Math.max(low, Math.min(high, x));

/** The notes and hits of a sound, a list of commands: {who, pitch, steps, volume, bright}. `settings` remembers Volume and Bright. */
export function events(sound, settings) {
  for (const [name, who, percent] of sound) if (name === "Volume" || name === "Bright") (settings[who] ??= { Volume: 100, Bright: 50 })[name] = percent;
  const out = [];
  for (const [name, who, ...rest] of sound) {
    const { Volume, Bright } = settings[who] ?? { Volume: 100, Bright: 50 };
    const loud = (percent) => between(0, percent, 200) / 100 * between(0, Volume, 200) / 100;
    if (name === "Hit") out.push({ who, pitch: null, steps: 1, volume: loud(rest[0]), bright: 0 });
    if (name === "Note") out.push({ who, pitch: between(12, rest[0], 120), steps: between(1, rest[1], 64), volume: loud(rest[2]), bright: Math.round(between(0, Bright, 100) / 5) / 20 });
  }
  return out.filter((e) => e.volume > 0);
}

export const stepSeconds = ({ bpm, beat }) => 60 / bpm / beat;

const made = new Map();
/** The tapes of a note or a hit: one, or a left and a right. The last 160 are kept. */
export function render({ who, pitch, steps, bright }, each) {
  const held = Math.min(8, steps * each * 0.96), key = pitch === null ? who : `${who} ${pitch} ${held.toFixed(3)} ${bright}`;
  const tapes = made.get(key) ?? (pitch === null ? [DRUM[who]()] : VOICE[who](hertz(pitch), held, bright));
  made.delete(key);   // and put it last
  made.set(key, tapes);
  if (made.size > 160) made.delete(made.keys().next().value);
  return tapes;
}

/** The answer of a room to one channel, sample by sample: Schroeder's combs and allpasses, as Freeverb tunes them. */
function room(spread) {
  const line = (size) => ({ kept: new Float32Array(size + spread), at: 0, soft: 0 });
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map(line), passes = [556, 441, 341, 225].map(line);
  return (x) => {
    let out = 0;
    for (const c of combs) {
      const y = c.kept[c.at];
      c.soft = y * 0.68 + c.soft * 0.32;
      c.kept[c.at] = x + c.soft * 0.83 + 1e-20;   // never so small that a processor slows down
      if (++c.at === c.kept.length) c.at = 0;
      out += y;
    }
    for (const p of passes) {
      const y = p.kept[p.at];
      p.kept[p.at] = out + y * 0.5;
      if (++p.at === p.kept.length) p.at = 0;
      out = y - out;
    }
    return out * 0.0504;   // as loud, in all, as what it answers
  };
}

const KICK = Math.exp(-1 / (0.09 * RATE));   // how a push of the kick wears off in a sample
const ECHO = 3 * RATE;                       // the longest echo: three quarters of a beat at 20 bpm fits

const lengthOf = (p) => p.tapes[0].samples.length;

/** Mixes a performance, a step at a time. */
export class Mixer {
  settings = {};
  playing = [];     // {tapes, at, left, right, place, kick}, at < 0 while it has yet to begin
  owed = 0;         // the part of a sample by which steps so far were too short
  push = 0;
  now = 0;
  echo = [new Float32Array(ECHO), new Float32Array(ECHO)];
  room = [room(0), room(23)];

  /** The samples of a step, left and right: `sound` begins in it, `about` has the tempo, and it is the nth of the performance, from 0. */
  step({ sound, about, nth }) {
    const each = stepSeconds(about), exact = each * RATE + this.owed, n = Math.round(exact);
    this.owed = exact - n;
    const wait = nth % 2 ? Math.round(about.swing / 100 * each * RATE) : 0;   // every second step waits for the swing
    for (const e of events(sound, this.settings)) {
      const tapes = render(e, each), place = PLACE[e.who], angle = (place.pan + 1) * Math.PI / 4;
      const [left, right] = tapes.length === 2 ? [1, 1] : [Math.cos(angle), Math.sin(angle)];
      this.playing.push({ tapes, at: -wait, left: left * e.volume, right: right * e.volume, place, kick: e.who === "kick" ? Math.min(1, e.volume) : 0 });
    }
    return this.mix(n, Math.round(0.75 * 60 / about.bpm * RATE));
  }

  mix(n, delay) {
    const push = new Float32Array(n), dry = [new Float32Array(n), new Float32Array(n)], wet = [new Float32Array(n), new Float32Array(n)], sent = [new Float32Array(n), new Float32Array(n)];
    const kicks = this.playing.filter((p) => p.kick && p.at <= 0 && -p.at < n);
    for (let i = 0; i < n; i++) {
      for (const p of kicks) if (-p.at === i) this.push = p.kick;
      push[i] = this.push;
      this.push *= KICK;
    }
    for (const p of this.playing) {
      const { place: { room, echo, duck }, tapes } = p, from = Math.max(0, -p.at), to = Math.min(n, lengthOf(p) - p.at);
      [p.left, p.right].forEach((loud, c) => {
        const source = tapes[c % tapes.length].until(p.at + to);
        for (let i = from; i < to; i++) {
          const x = source[p.at + i] * loud * (1 - duck * push[i]);
          dry[c][i] += x; wet[c][i] += x * room; sent[c][i] += x * echo;
        }
      });
      p.at += n;
    }
    this.playing = this.playing.filter((p) => p.at < lengthOf(p));
    for (const c of [0, 1]) {
      const line = this.echo[c], answer = this.room[c], out = dry[c];
      for (let i = 0; i < n; i++) {
        const at = (this.now + i) % ECHO, heard = line[(at - delay + ECHO) % ECHO];
        line[at] = sent[c][i] + heard * 0.38;
        out[i] = Math.tanh(0.72 * (out[i] + heard + answer(wet[c][i] + heard * 0.3)));
      }
    }
    this.now = (this.now + n) % ECHO;
    return dry;
  }
}

/** The steps, and after them three seconds for the last to ring. */
export function ringing(steps) {
  const { about, nth } = steps.at(-1), more = Math.ceil(3 / stepSeconds(about));
  return [...steps, ...Array.from({ length: more }, (_, i) => ({ sound: [], ghosts: [], about, nth: nth + 1 + i }))];
}

/** A whole performance, as its samples, left and right. */
export function record(steps) {
  const mixer = new Mixer(), parts = ringing(steps).map((s) => mixer.step(s)), n = parts.reduce((sum, [left]) => sum + left.length, 0);
  return [0, 1].map((c) => { const out = new Float32Array(n); let at = 0; for (const p of parts) { out.set(p[c], at); at += p[c].length; } return out; });
}
