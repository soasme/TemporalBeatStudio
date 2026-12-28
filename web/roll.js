// The picture: a roll of what was played, and in outline of what could have been.
import { DRUMS, events } from "./sound.js";

const GOLD = "#ffcb00", WHITE = "#ffffff";
const COLOUR = { bass: "#17205c", acid: GOLD, keys: "#8fd0ff", pad: "#e0677a", pluck: GOLD, bell: WHITE, marimba: "#ffb08a", lead: WHITE };
const seen = new WeakMap();   // what a moment shows, worked out once

function shown(moment) {
  if (!seen.has(moment)) {
    const list = events(moment.sound, {}), ghosts = moment.ghosts.flatMap((g) => events(g, {}));
    const same = (a) => (b) => a.who === b.who && a.pitch === b.pitch;
    seen.set(moment, { notes: list.filter((e) => e.pitch !== null), hits: list.filter((e) => e.pitch === null), ghosts: ghosts.filter((g) => g.pitch !== null && !list.some(same(g))) });
  }
  return seen.get(moment);
}

/** Draws the player's moments on the canvas, for as long as the page is open. */
export function roll(canvas, player) {
  const g = canvas.getContext("2d");
  let W = 0, H = 0, low = 40, high = 90;
  new ResizeObserver(() => {
    const dots = devicePixelRatio || 1;
    [W, H] = [canvas.clientWidth, canvas.clientHeight];
    [canvas.width, canvas.height] = [W * dots, H * dots];
    g.scale(dots, dots);
  }).observe(canvas);

  const draw = () => {
    requestAnimationFrame(draw);
    g.clearRect(0, 0, W, H);
    if (!W || !player.moments.length) return;
    const { bpm, beat } = player.about(), now = player.now(), quarter = 60 / bpm;
    const head = Math.round(W * 0.78), wide = Math.max(26, Math.min(74, W / 12)) / Math.max(0.35, quarter), x = (t) => head + (t - now) * wide;
    const moments = player.moments.filter((m) => m.at <= now + 0.01 && x(m.at) > -W * 0.6);
    if (!moments.length) return;

    // The pitches there are fill the height, and the drums have the foot of it.
    const pitches = moments.flatMap((m) => shown(m).notes.map((e) => e.pitch)), floor = H - Math.min(76, H * 0.24) - 14, top = 26;
    if (pitches.length) {
      const least = Math.min(...pitches) - 2, most = Math.max(...pitches) + 3;
      low += (Math.min(least, most - 24) - low) * 0.08;
      high += (Math.max(most, least + 24) - high) * 0.08;
    }
    const tall = Math.max(4, Math.min(13, (floor - top) / (high - low))), y = (pitch) => floor - (pitch - low) / (high - low) * (floor - top);

    for (const m of moments) if (m.nth % beat === 0) {
      g.fillStyle = m.nth % (beat * 4) ? "#ffffff22" : "#ffffff55";
      g.fillRect(Math.round(x(m.at)), top - 6, 1, H - top + 6);
    }
    g.strokeStyle = WHITE;
    for (const m of moments) {
      g.globalAlpha = Math.max(0.12, 0.75 - (now - m.at) * 0.16);
      for (const e of shown(m).ghosts) g.strokeRect(x(m.at) + 0.5, y(e.pitch) - tall / 2 + 0.5, Math.max(5, Math.min(e.steps, 4) * m.each * wide - 3), tall - 1);
    }
    for (const under of [true, false]) for (const m of moments) for (const e of shown(m).notes) {   // long notes lie under the others
      if (["pad", "bass"].includes(e.who) !== under) continue;
      const age = now - m.at, long = e.steps * m.each, grown = age < long ? 2 * Math.exp(-age / 0.12) : 0;
      g.globalAlpha = 0.35 + 0.65 * Math.min(1, e.volume);
      g.fillStyle = COLOUR[e.who];
      g.fillRect(x(m.at), y(e.pitch) - tall / 2 - grown, Math.max(4, Math.min(long, age) * wide - 2), tall + 2 * grown);
    }
    const lanes = DRUMS.filter((d) => moments.some((m) => shown(m).hits.some((e) => e.who === d)));
    g.globalAlpha = 0.9;
    for (const m of moments) for (const e of shown(m).hits) {
      const size = (1.8 + 2.6 * Math.min(1, e.volume)) * (1 + 0.9 * Math.exp(-Math.max(0, now - m.at) / 0.1));
      g.fillStyle = e.who === "kick" ? GOLD : WHITE;
      g.beginPath();
      g.arc(x(m.at) + size, H - 8 - lanes.indexOf(e.who) * Math.min(13, (H - floor - 14) / lanes.length), size, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = GOLD;
    g.fillRect(head, top - 6, 2, H);
    const choice = moments.findLast((m) => m.ways > 1);
    if (choice && now - choice.at < 4 * quarter) {
      g.font = '600 15px Stix, "STIX Two Text", serif';
      g.textAlign = "right";
      g.fillStyle = WHITE;
      g.fillText(`${choice.ways} ways to go on`, head - 6, 14);
    }
  };
  draw();
}
