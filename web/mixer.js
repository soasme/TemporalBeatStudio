// The Worker that makes the sound, so that the page never waits for it.
import { midi, wav } from "./files.js";
import { Mixer, record } from "./sound.js";

let mixer;
const jobs = {
  begin: () => { mixer = new Mixer(); },
  step: ({ sound, about }) => mixer.step(sound, about),
  wav: ({ sounds, about }) => wav(record(sounds, about)),
  mid: ({ sounds, about }) => midi(sounds, about),
};
self.onmessage = ({ data: { job, ...given } }) => {
  const made = jobs[job](given);
  self.postMessage(made, job === "step" ? made.map((c) => c.buffer) : []);
};
