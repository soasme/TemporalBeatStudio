// The studio: a song that plays, its rules that can be changed meanwhile, and the checker.
import { LIBRARY, SONGS } from "./songs.js";
import { Song, check, fmt, padsOf } from "./song.js";
import { stepSeconds } from "./sound.js";
import { Player } from "./player.js";
import { show as showRoll } from "./roll.js";
import { toured, tour } from "./tour.js";

const $ = (id) => document.getElementById(id);
const make = (tag, props, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
const show = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
const GHOSTS = 6;

// --- the songs, with what was changed in them, which this browser keeps

const key = (page) => `beat:${page.name}`;
function remembered(page) { try { return JSON.parse(localStorage.getItem(key(page))) ?? {}; } catch { return {}; } }
function remember(page) {
  try { isChanged(page) ? localStorage.setItem(key(page), JSON.stringify({ tla: page.tla, cfg: page.cfg })) : localStorage.removeItem(key(page)); } catch { /* then it lasts as long as the page */ }
}
const isChanged = (page) => page.tla !== page.first.tla || page.cfg !== page.first.cfg;
const pages = SONGS.map((s) => ({ ...s, first: { tla: s.tla, cfg: s.cfg }, ...remembered(s) }));
const wanted = () => pages.find((p) => `#${p.name.toLowerCase()}` === location.hash);
let page, song, trace = null;   // a trace is a performance that the checker found, to be heard in place of a new one
const sourceOf = ({ name, tla, cfg }) => ({ name, tla, cfg, library: LIBRARY });

// --- playing

const held = new Set();
let stepping = null, swapping = null;   // while the song takes a step, and while it gives way to another version of itself
let begun = false;     // whether anyone has heard this performance yet

const player = new Player({
  about: () => trace?.about ?? song.about,
  async next() {
    await swapping;
    const moment = trace ? trace.moments.shift() : await (stepping = song.next({ held: [...held], ghosts: GHOSTS }));
    if (moment?.violated.length && !trace) show("says", `This breaks ${moment.violated.join(", ")}.`);
    return moment;
  },
  onend(error) {
    buttons();
    if (error) { show("wrong", error.message); show("says", "The rules went wrong in the middle of the song."); }
    else show("says", trace ? trace.end : "No step is possible any more. The music has stopped.");
    trace = null;
    begun = false;
    swapping = song.restart().catch((e) => show("wrong", e.message));
  },
});

/** Runs through a song unheard, first with free hands and then with every pad held. Most mistakes show themselves here. */
async function rehearse(song) {
  const moments = [];
  for (let i = 0; i < 160; i++) {
    const moment = await song.next({ held: i < 96 ? [] : padsOf(song.source.tla), ghosts: i < 96 ? GHOSTS : 0 });
    if (!moment) break;
    if (i < 96) moments.push(moment);
  }
  return moments;
}

let latest = 0, loaded = null;   // loaded is the page whose rules last worked
/** Has the page's rules take the place of those that play. With `goOn`, from where the music is. Until they are known to work, the old ones play on. */
async function load({ goOn = false } = {}) {
  const mine = ++latest;
  let next;
  try {
    next = await Song.open(sourceOf(page));
    const moments = await rehearse(next);
    if (mine !== latest) return next.close();
    if (goOn && begun) {
      swapping = (async () => { await stepping?.catch(() => {}); try { await next.goTo(song.at.state); } catch { await next.restart(); show("says", "The state no longer fits the rules, so the song begins again."); } take(next); })();
      await swapping;
    } else {
      await next.restart();
      if (mine !== latest) return next.close();
      take(next);
      if (!player.playing) player.show(moments);
    }
    loaded = page;
    show("wrong", "");
    pads();
    return true;
  } catch (e) {
    next?.close();
    if (mine === latest) show("wrong", loaded === page ? `${e.message}\nThe last rules that worked keep playing. Mend this and they change at once.` : e.message);
  } finally { swapping = null; }
}
function take(next) { song?.close(); song = next; }

async function play() {
  if (!begun) { player.clear(); begun = true; }
  await player.play();
  buttons();
  show("says", trace ? trace.start : padsOf(page.tla).length ? "Hold a pad to change what may come next." : "Every time is different.");
}
function stop() { player.stop(); buttons(); }
const ready = (well) => { for (const b of ["play", "export", "check", "compose"]) $(b).disabled = !well; };
const buttons = () => { show("play", player.playing ? "Stop" : "Play"); show("sound", player.playing ? "Sound on" : "Sound off"); };

$("play").onclick = () => (player.playing ? (stop(), show("says", "Stopped. Play goes on from here.")) : play());
$("again").onclick = async () => {
  const was = player.playing;
  ready(false);
  stop();
  await player.pumping;
  trace = null; begun = false;
  const well = await load();
  ready(well);
  if (well && was) await play();
};

async function open(next) {
  const was = player.playing;
  ready(false);
  stop();
  await player.pumping;
  [page, trace, begun] = [next, null, false];
  $("songs").replaceChildren("song ∈ { ", ...pages.flatMap((p, i) => {
    const a = make("a", { href: `#${p.name.toLowerCase()}` }, p.name);
    a.setAttribute("aria-current", p === page);
    return i ? [", ", a] : [a];
  }), "\u00a0}");
  show("about", page.about);
  edit("tla"); numbers(); forget();
  const well = await load();
  if (page !== next) return;
  ready(well);
  $("again").disabled = false;
  show("says", well ? "One of its performances. In outline, notes that could have been." : "This song does not load. Under its rules, below, it says why.");
  buttons();
  if (well && was) await play();
}
addEventListener("hashchange", () => { const p = wanted(); if (p && p !== page) open(p); });

// --- the pads

function press(pad, on) {
  on ? held.add(pad) : held.delete(pad);
  for (const b of $("pads").children) b.classList.toggle("on", held.has(b.textContent));
}
function pads() {
  const names = padsOf(page.tla);
  if (names.join() === [...$("pads").children].map((b) => b.textContent).join()) return;
  held.clear();
  $("pads").replaceChildren(...names.map((pad, i) => {
    const b = make("button", { type: "button", title: `Hold. Key ${i + 1}` }, pad), up = () => press(pad, false);
    b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); press(pad, true); };
    b.onkeydown = (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); press(pad, true); } };
    b.onpointerup = b.onpointercancel = b.onkeyup = b.onblur = up;
    b.oncontextmenu = (e) => e.preventDefault();
    return b;
  }));
}
const padOf = (e) => [...$("pads").children][Number(e.key) - 1]?.textContent;
addEventListener("keydown", (e) => {
  if (e.target.closest?.("textarea, input, button, a, summary") || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === " ") { e.preventDefault(); if (!e.repeat) $("play").click(); }
  if (padOf(e)) press(padOf(e), true);
});
addEventListener("keyup", (e) => { if (padOf(e)) press(padOf(e), false); });
addEventListener("blur", () => { for (const pad of [...held]) press(pad, false); });

// --- the rules, and the numbers in them

let file = "tla", waiting;
function edit(which) {
  file = which;
  $("text").value = page[file];
  for (const f of ["tla", "cfg"]) { show(f, `${page.name}.${f}`); $(f).setAttribute("aria-pressed", f === file); }
  $("undo").hidden = !isChanged(page);
}
function changed(wait) {
  remember(page);
  $("undo").hidden = !isChanged(page);
  forget();
  clearTimeout(waiting);
  const here = page;
  waiting = setTimeout(() => { if (page === here) load({ goOn: true }).then((well) => { if (well) ready(true); }); }, wait);
}
$("text").oninput = () => { page[file] = $("text").value; if (file === "tla") numbers(); changed(400); };
for (const f of ["tla", "cfg"]) $(f).onclick = () => edit(f);
$("undo").onclick = () => { Object.assign(page, page.first); edit(file); numbers(); changed(0); };

const LINE = /^(\w+)([ \t]*==[ \t]*)(\d+|TRUE|FALSE)([ \t]*(?:\\\*.*)?)$/gm;   // Name == 4 \* 2 to 5
function numbers() {
  $("numbers").replaceChildren(...[...page.tla.matchAll(LINE)].flatMap(([, name, , value, comment]) => {
    const input = make("input", { id: `n-${name}` }), out = make("output", {}, value);
    if (!/\d/.test(value)) {
      Object.assign(input, { type: "checkbox", checked: value === "TRUE", onchange: () => turn(name, input.checked ? "TRUE" : "FALSE") });
      return [make("label", {}, make("span", {}, name), input)];
    }
    const range = /(\d+) to (\d+)/.exec(comment);
    if (!range && name !== "Tempo") return [];
    const [low, most] = range ? range.slice(1).map(Number) : [50, 190];
    Object.assign(input, { type: "range", min: Math.min(low, value), max: Math.max(most, value), value, oninput: () => { out.textContent = input.value; turn(name, input.value); } });
    return [make("label", {}, make("span", {}, name), out, input)];
  }));
}
function turn(name, value) {
  page.tla = page.tla.replace(LINE, (line, n, is, old, rest) => (n !== name ? line : n + is + value + (rest.trim() ? rest.replace(/^[ \t]*/, (gap) => " ".repeat(Math.max(1, gap.length + old.length - value.length))) : "")));
  if (file === "tla") $("text").value = page.tla;
  changed(120);
}

// --- the checker

let asking = null;   // {goal, abort} while it looks
let found = null;    // the performance that it found
function forget() { asking?.abort(); asking = found = null; show("answer", ""); $("hear").hidden = true; asks(); }
function asks() {
  show("check", asking && !asking.goal ? "Stop checking" : "Check every performance");
  show("compose", asking?.goal ? "Stop composing" : "Compose a way to Goal");
}
async function ask(goal) {
  const again = asking && asking.goal === goal;
  forget();
  if (again) return show("answer", "Stopped.");
  const mine = asking = Object.assign(new AbortController(), { goal });
  asks();
  show("answer", "Looking at every performance there can be…");
  let answer;
  try {
    const r = await check(sourceOf(page), { goal, signal: mine.signal }), all = `${r.distinct.toLocaleString("en")} states`, last = r.trace.length;
    const rules = r.violated.join(", ");
    if (mine !== asking) return;
    answer = { holds: `Every performance keeps the rules, and none gets stuck: ${all}.`, never: `No performance gets to Goal: ${all}.`, unfinished: `Out of time after a minute, with nothing found in ${all}.`,
      found: `Goal is ${last - 1} steps away, and no performance gets there sooner.`, broken: `${rules} can be broken, after ${last} moments.`, silence: `The music can stop: after ${last} moments, no step is possible.` }[r.verdict];
    if (last) {
      found = { moments: r.trace.map((m) => ({ ...m, ways: 1, ghosts: [] })), about: song.about, start: goal ? "What the checker composed." : "The performance that the checker found.",
        end: { found: "Goal.", broken: `Here ${rules} is broken.`, silence: "And here no step is possible. Silence." }[r.verdict] };
      show("hear", goal ? "Hear what it composed" : "Hear it go wrong");
      $("hear").hidden = false;
    }
  } catch (e) { if (mine !== asking) return; answer = e.message; }
  asking = null;
  asks();
  show("answer", answer);
}
$("check").onclick = () => ask(false);
$("compose").onclick = () => ask(true);
$("hear").onclick = async () => {
  stop();
  await player.pumping;
  trace = { ...found, moments: [...found.moments] };
  begun = false;
  $("roll").scrollIntoView({ block: "center" });
  await play();
};

// --- a file of what was heard

let taken = [];     // what was heard, up to when Export was pressed
let maker = null;   // the Worker, while it makes a file of it
function finish(text, ...more) {
  maker?.terminate();
  maker = null;
  $("done").hidden = true;
  $("close").textContent = "Close";
  for (const b of $("kinds").children) b.disabled = false;
  $("kept").replaceChildren(text, ...more);
}
$("export").onclick = () => {
  if (!player.heard.length) return show("says", "Press Play first. Export keeps what you hear.");
  if (player.playing) { stop(); show("says", "Stopped. Play goes on from here."); }
  taken = player.heard.map(({ sound, ghosts, ways, about, nth }) => ({ sound, ghosts, ways, about, nth }));
  const time = Math.round(taken.reduce((sum, m) => sum + stepSeconds(m.about), 0));
  show("h-export", `Export ${time} seconds of ${page.name}`);
  finish("");
  $("exporting").showModal();
};
$("kinds").onclick = (e) => {
  const kind = e.target.closest("button")?.dataset.kind, file = `${page.name}.${kind}`;
  if (!kind || maker) return;
  maker = new Worker(new URL("export.js", import.meta.url), { type: "module" });
  for (const b of $("kinds").children) b.disabled = true;
  $("close").textContent = "Cancel";
  $("done").removeAttribute("value");
  $("done").hidden = false;
  show("kept", `Making ${file}…`);
  maker.onmessage = ({ data: { done, bytes, error } }) => {
    if (done !== undefined) { $("done").value = done; return; }
    if (error) return finish(error);
    const type = { mp4: "video/mp4", mp3: "audio/mpeg", wav: "audio/wav", mid: "audio/midi" }[kind];
    const link = make("a", { href: URL.createObjectURL(new Blob([bytes], { type })), download: file }, "Save it again");
    finish(`${file} is ready. `, link);
    link.click();
  };
  maker.onerror = (e) => finish(e.message || "The exporter could not be loaded.");
  maker.postMessage({ kind, name: page.name, steps: taken });
};
$("close").onclick = () => (maker ? finish("Cancelled.") : $("exporting").close());
$("exporting").onclose = () => {
  if (maker) finish("");
  const link = $("kept").querySelector("a");
  if (link) URL.revokeObjectURL(link.href);
};

// --- and begin

let shownState;
setInterval(() => {   // the state that is heard now
  const now = player.now(), { state } = player.moments.findLast((m) => m.at <= now) ?? {};
  if (!state || state === shownState) return;
  shownState = state;
  $("state").replaceChildren(...Object.entries(state).flatMap(([k, v]) => [make("dt", {}, k), make("dd", {}, fmt(v))]));
}, 50);
showRoll($("roll"), player);
open(wanted() ?? pages[0]);
$("again-tour").onclick = tour;
if (!toured()) tour();
