// Plays the moments of a performance, and remembers them.
import { RATE, stepSeconds } from "./sound.js";

const AHEAD = 0.22, HIDDEN = 2.5;   // seconds of sound that are ready before they are heard. A hidden page is woken once a second

export class Player {
  moments = [];         // {at, nth, about, sound, state, violated, ways, ghosts}
  preview = false;      // while they are of a performance that nobody hears
  ahead = [];           // those that were ready when it stopped, and are to be heard yet
  playing = false;
  pumping = null;       // while it gets the next moments ready
  until = 0;            // where the picture stands still, when nothing plays
  mixer = new Worker(new URL("mixer.js", import.meta.url), { type: "module" });

  /** `next` gives a promise of the next moment, or of null, `about` the song's tempo, and `onend` hears that the music is over, or of an error. */
  constructor({ next, about, onend }) {
    Object.assign(this, { next, about, onend });
    setInterval(() => this.pump(), 25);
    document.addEventListener("visibilitychange", () => this.pump());
  }

  /** The time of what is heard now, by the clock of the sound. */
  now() {
    const time = this.audio ? this.audio.currentTime - (this.audio.outputLatency || 0) : Infinity;
    return this.playing ? time : Math.min(time, this.until);
  }

  /** The moments that were heard, all of them. */
  get heard() { return this.preview ? [] : this.moments; }

  /** Shows a performance that nobody hears. */
  show(moments) {
    const about = this.about(), each = stepSeconds(about), end = this.audio?.currentTime ?? 0;
    this.moments = moments.map((m, nth) => ({ ...m, nth, about, at: end - (moments.length - nth) * each }));
    this.until = end;
    this.preview = true;
  }

  clear() { this.moments = []; this.ahead = []; this.preview = false; this.mixer.postMessage(null); }
  mix(step) { return new Promise((resolve) => { this.mixer.onmessage = ({ data }) => resolve(data); this.mixer.postMessage(step); }); }   // one at a time

  /** To be called from a click, or a browser stays silent. */
  async play() {
    if (!this.audio) {
      try { navigator.audioSession.type = "playback"; } catch { /* only Safari has it. Without it a phone set to silent stays silent */ }
      this.audio = new AudioContext({ sampleRate: RATE });
    }
    await this.audio.resume();
    this.gain = new GainNode(this.audio);
    this.gain.connect(this.audio.destination);
    this.frame = Math.ceil((this.audio.currentTime + 0.1) * RATE);   // where the next moment begins, in samples
    this.playing = true;
    this.pump();
  }

  stop() {
    if (!this.playing) return;
    this.until = this.now();
    this.playing = false;
    this.gain.gain.setTargetAtTime(0, this.audio.currentTime, 0.015);
    const heard = this.moments.filter((m) => m.at <= this.until);
    this.ahead = this.moments.slice(heard.length).concat(this.ahead);
    this.moments = heard;
  }

  pump() {
    if (this.playing) this.pumping ??= this.fill().catch((e) => { this.stop(); this.onend(e); }).finally(() => { this.pumping = null; });
  }

  async fill() {
    const { gain } = this, over = () => gain !== this.gain || !this.playing;   // stopped, or even begun again
    while (!over() && this.frame / RATE < this.audio.currentTime + (document.hidden ? HIDDEN : AHEAD)) {
      const moment = this.ahead.shift() ?? await this.next(), about = this.about(), nth = moment?.nth ?? (this.moments.at(-1)?.nth ?? -1) + 1;
      if (over()) { if (moment) this.ahead.push({ ...moment, nth }); return; }
      if (!moment) {
        for (let i = 0; i < 3 / stepSeconds(about); i++) this.put(await this.mix({ sound: [], about, nth: nth + i }), gain);
        this.until = this.audio.currentTime + 1.5;
        this.playing = false;
        this.onend();
        return;
      }
      const samples = await this.mix({ sound: moment.sound, about, nth });
      if (over()) { this.ahead.push({ ...moment, nth }); return; }
      this.moments.push({ ...moment, nth, about, at: this.put(samples, gain) });
    }
  }

  /** Puts samples right after the last, or, if they come too late for that, as soon as can be. Gives the time. */
  put(channels, gain) {
    const { audio } = this, buffer = audio.createBuffer(2, channels[0].length, RATE);
    channels.forEach((c, i) => buffer.copyToChannel(c, i));
    if (this.frame / RATE < audio.currentTime) this.frame = Math.ceil((audio.currentTime + 0.05) * RATE);
    const at = this.frame / RATE, source = new AudioBufferSourceNode(audio, { buffer });
    source.connect(gain);
    source.start(at);
    this.frame += buffer.length;
    return at;
  }
}
