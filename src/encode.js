// The small files of a performance, MP3 and MP4, with Mediabunny. The page and tbeat both make them here.
import { registerAacEncoder } from "@mediabunny/aac-encoder";
import { registerMp3Encoder } from "@mediabunny/mp3-encoder";
import { AudioSample, AudioSampleSource, BufferTarget, Mp3OutputFormat, Mp4OutputFormat, Output, canEncodeAudio } from "mediabunny";
import { Mixer, RATE, ringing } from "./sound.js";

/** An MP3 file, or else an MP4 file of AAC sound, as bytes. An MP4 can have a `film` too: {source, until(end, moments)},
    a video track and what draws it as far as the sound has got. `done` hears how much is done, from 0 to 1. */
export async function encode(kind, performance, { film, done } = {}) {
  const codec = kind === "mp3" ? "mp3" : "aac";
  if (!await canEncodeAudio(codec)) (codec === "aac" ? registerAacEncoder : registerMp3Encoder)();
  const output = new Output({ format: codec === "aac" ? new Mp4OutputFormat() : new Mp3OutputFormat(), target: new BufferTarget() });
  if (film) output.addVideoTrack(film.source, { frameRate: film.fps });
  const audio = new AudioSampleSource({ codec, bitrate: 192000 });
  output.addAudioTrack(audio);
  await output.start();
  const steps = ringing(performance), mixer = new Mixer(), moments = [];
  let at = 0;
  for (const step of steps) {
    const [left, right] = mixer.step(step), n = left.length, data = new Float32Array(2 * n);
    data.set(left);
    data.set(right, n);
    const sample = new AudioSample({ data, format: "f32-planar", numberOfChannels: 2, sampleRate: RATE, timestamp: at / RATE });
    await audio.add(sample);
    sample.close();
    moments.push({ ...step, at: at / RATE });
    at += n;
    await film?.until(at / RATE, moments);
    done?.(moments.length / steps.length);
  }
  await output.finalize();
  return new Uint8Array(output.target.buffer);
}
