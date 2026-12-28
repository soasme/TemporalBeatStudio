// The Worker that makes the sound, so that the page never waits for it.
import { Mixer } from "./sound.js";

let mixer;
self.onmessage = ({ data: step }) => {
  if (!step) { mixer = new Mixer(); return; }   // a new performance
  const samples = mixer.step(step);
  self.postMessage(samples, samples.map((c) => c.buffer));
};
