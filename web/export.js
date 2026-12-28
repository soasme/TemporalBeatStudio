// The Worker that makes a file of a performance. tools/site.js puts its encoders into it, and the page loads it when it is wanted.
// It is given {kind, name, steps}, and posts {done}, from 0 to 1, as it goes, and then {bytes} or {error}.
import { CanvasSource, canEncodeVideo } from "mediabunny";
import { encode } from "./encode.js";
import { midi, wav } from "./files.js";
import { record } from "./sound.js";
import { Roll } from "./roll.js";

const WIDTH = 1280, HEIGHT = 720, FPS = 60, BITRATE = 8e6;   // less, and the thin lines tear

/** The picture at the top of the page, as a film: the name of the song, and its roll. */
class Film {
  roll = new Roll();
  canvas = new OffscreenCanvas(WIDTH, HEIGHT);
  source = new CanvasSource(this.canvas, { codec: "avc", bitrate: BITRATE });
  fps = FPS;
  frames = 0;

  constructor(name) { this.name = name; }

  /** Draws the frames up to a time. */
  async until(end, moments) {
    const g = this.canvas.getContext("2d");
    for (; this.frames / FPS < end; this.frames++) {
      const now = this.frames / FPS;
      g.setTransform(WIDTH / 960, 0, 0, HEIGHT / 540, 0, 0);
      g.fillStyle = "#be2137";
      g.fillRect(0, 0, 960, 540);
      g.textAlign = "left";
      g.fillStyle = "#fff";
      g.font = '17px Stix';
      g.fillText("Temporal Beat Studio", 32, 40);
      g.font = '42px Stix';
      g.fillText("song =", 32, 88);
      const x = 32 + g.measureText("song = ").width;
      g.fillStyle = "#ffcb00";
      g.fillRect(x, 52, g.measureText(this.name).width + 14, 46);
      g.fillStyle = "#17205c";
      g.fillText(this.name, x + 7, 88);
      g.translate(0, 112);
      this.roll.draw(g, 960, 416, { moments, now });
      await this.source.add(now, 1 / FPS);
    }
  }
}

/** An MP3 file, or an MP4 file with the film. */
async function encoded(kind, name, steps) {
  let film;
  if (kind === "mp4") {
    if (!globalThis.OffscreenCanvas || !await canEncodeVideo("avc", { width: WIDTH, height: HEIGHT, bitrate: BITRATE })) throw new Error("This browser cannot make an MP4 film. Chrome, Edge and Safari can.");
    for (const [file, style, weight] of [["stix", "normal", "400"], ["stix-bold", "normal", "600"]]) self.fonts.add(await new FontFace("Stix", `url(fonts/${file}.woff2)`, { style, weight }).load());
    film = new Film(name);
  }
  return (await encode(kind, steps, { film, done: (done) => self.postMessage({ done }) })).buffer;
}

self.onmessage = async ({ data: { kind, name, steps } }) => {
  try {
    const bytes = kind === "mid" ? midi(steps).buffer : kind === "wav" ? wav(record(steps)).buffer : await encoded(kind, name, steps);
    self.postMessage({ bytes }, [bytes]);
  } catch (e) { self.postMessage({ error: e.message }); }
};
