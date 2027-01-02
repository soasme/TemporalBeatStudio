// Plays the studio in Chrome, on a phone's screen and on a desk's: npm run test:browser
// With CHROME=/path/to/chrome, or Chrome where Linux has it, or else playwright's own Chromium (npx playwright-core install chromium), which cannot make an MP4.
// With SHOT=docs/studio.png it takes the picture for the README.
import assert from "node:assert/strict";
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png" };
// Served from a folder, as on GitHub Pages.
const server = createServer((q, r) => {
  const path = new URL(q.url, "http://x").pathname.replace(/^\/beat/, "").replace(/\/$/, "/index.html"), file = new URL(`../site${path}`, import.meta.url);
  if (!statSync(file, { throwIfNoEntry: false })?.isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[extname(path)] ?? "text/plain" });
  createReadStream(file).pipe(r);
}).listen(0, "127.0.0.1");
await new Promise((ok) => server.once("listening", ok));
const url = `http://127.0.0.1:${server.address().port}/beat/`;
const chrome = await chromium.launch({ executablePath: process.env.CHROME ?? ["/usr/bin/google-chrome"].find((f) => existsSync(f)) });

for (const [device, width, height] of [["phone", 390, 844], ["desk", 1280, 900]]) {
  const page = await chrome.newPage({ viewport: { width, height } }), wrong = [];
  page.setDefaultTimeout(30000);
  page.on("pageerror", (e) => wrong.push(e.message));
  page.on("response", (r) => { if (r.status() >= 400) wrong.push(`${r.status()} ${r.url()}`); });
  page.on("request", (r) => { if (!/^(http:\/\/127\.0\.0\.1|blob:|data:)/.test(r.url())) wrong.push(`asks ${r.url()}`); });
  // What is heard: every sample that is put on the clock, and when.
  await page.addInitScript(() => {
    if (!location.search.includes("tour")) localStorage.setItem("beat:toured", "1");
    globalThis.heard = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (at) { const l = this.buffer.getChannelData(0); heard.push({ at, n: l.length, loud: Math.max(...l.map(Math.abs)) }); return start.call(this, at); };
  });
  const says = (id, text) => page.waitForFunction(([id, text]) => document.getElementById(id).textContent.includes(text), [id, text]);
  const choose = async (name) => { await page.click(`#songs a:text-is("${name}")`); await page.waitForSelector(`#songs a[aria-current=true]:text-is("${name}")`); await page.waitForSelector("#play:enabled"); };

  /** How many pixels of a canvas or a film are bluer than red, as only the notes of bass and keys are. */
  const blue = (from, time) => page.evaluate(async ([from, time]) => {
    let source = document.querySelector(from);
    if (time) { const v = Object.assign(document.createElement("video"), { src: source.href, muted: true }); await new Promise((ok) => { v.onloadeddata = ok; }); v.currentTime = time; await new Promise((ok) => { v.onseeked = ok; }); source = v; }
    const c = new OffscreenCanvas(source.videoWidth ?? source.width, source.videoHeight ?? source.height), g = c.getContext("2d");
    g.drawImage(source, 0, 0);
    const { data } = g.getImageData(0, c.height * 0.2, c.width, c.height * 0.8);
    let n = 0;
    for (let i = 0; i < data.length; i += 4) n += data[i + 3] > 99 && data[i + 2] > data[i] + 30;
    return n;
  }, [from, time]);

  /** Presses Export, which is to offer as many seconds as were heard. */
  const offered = async (name) => {
    await page.click("#export");
    const given = Number(new RegExp(`Export (\\d+) seconds of ${name}`).exec(await page.innerText("#h-export"))[1]);
    const played = await page.evaluate(() => heard.reduce((sum, h) => sum + h.n / 44100, 0));
    assert(Math.abs(given - played) < 2, `${name}: offers ${given} of ${played} seconds`);
    return given;
  };

  await page.goto(url);
  await says("says", "One of its performances");
  assert(await blue("#roll") > 500, "the roll shows no notes");
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "wider than the screen");
  await page.click("#export");   // the performance on the roll was not heard, so it is not one to keep
  await says("says", "Press Play first");
  assert(!await page.isVisible("#exporting"));

  await page.click("#play");   // and it plays on, whatever song is chosen
  for (const name of ["Drop", "Philosophers", "Canon", "Acid", "Phase", "Rain", "Hello"]) {
    await choose(name);
    await says("play", "Stop");
    await page.evaluate(() => { heard.length = 0; });
    await page.waitForFunction(() => heard.length > 12);
    const heard = await page.evaluate(() => globalThis.heard);
    for (let i = 1; i < heard.length; i++) assert(Math.abs(heard[i].at - heard[i - 1].at - heard[i - 1].n / 44100) < 1e-4, `${name}: a gap after step ${i}`);
    assert(Math.max(...heard.map((h) => h.loud)) > 0.1, `${name} is silent`);
  }

  // While it plays: a number, a mistake, which does not stop the music, and the mistake mended.
  await choose("Rain");
  await says("play", "Stop");
  await page.evaluate(() => { const i = document.getElementById("n-Tempo"); i.value = 120; i.dispatchEvent(new Event("input")); });
  const good = await page.inputValue("#text");
  assert.match(good, /Tempo == 120/);
  await page.waitForFunction(() => heard.at(-1).n === 5513 || heard.at(-1).n === 5512);
  for (const [bad, says_] of [["Drum(\"kcik\"", "There is no \"kcik\""], ["Dram(\"kick\"", "Unknown operator"]]) {
    await page.fill("#text", good.replace("Drum(\"kick\"", bad));
    await says("wrong", says_);
    const n = await page.evaluate(() => heard.length);
    await page.waitForFunction((n) => heard.length > n + 4, n);
  }
  await page.fill("#text", good);
  await page.waitForFunction(() => !document.getElementById("wrong").textContent);
  await page.reload();
  await says("says", "One of its performances");
  assert.equal(await page.inputValue("#text"), good, "what was written is kept");
  await page.click("#undo");
  assert.match(await page.inputValue("#text"), /Tempo == 76/);
  await page.click("#check");
  await says("answer", "Every performance keeps the rules");

  // A pad does what it says.
  await choose("Acid");
  await page.click("#play");
  await says("play", "Stop");
  await page.dispatchEvent("#pads button:text-is('open')", "keydown", { key: "Enter" });
  await page.waitForFunction(() => /cut[34]/.test(document.getElementById("state").textContent));
  await page.dispatchEvent("#pads button:text-is('open')", "keyup", { key: "Enter" });

  // Export stops the music, which then goes on from there.
  await page.click("#export");
  await says("play", "Play");
  await says("h-export", "seconds of Acid");
  await page.click("#close");
  await page.click("#play");
  await page.evaluate(() => { heard.length = 0; });
  await page.waitForFunction(() => heard.length > 4);
  await page.click("#play");

  // The philosophers turn stubborn, and the music stops.
  await choose("Philosophers");
  await says("says", "One of its performances");
  await page.uncheck("#n-Polite");
  await page.click("#check");
  await says("answer", "The music can stop");
  await page.click("#hear");
  await says("says", "Silence");
  await page.click("#undo");
  await page.click("#compose");
  await says("answer", "Goal is 16 steps away");

  // Export offers all that was heard. Each kind of file holds that, and three seconds in which it rings out.
  await page.evaluate(() => { heard.length = 0; });
  await page.click("#play");
  await page.waitForFunction(() => heard.length > 80);
  const seconds = await offered("Philosophers") + 3;
  for (const [kind, begins] of Object.entries({ wav: /^RIFF/, mid: /^MThd/, mp3: /^(ID3|\xff[\xe2-\xff])/, mp4: /^....ftyp/s })) {
    const saved = page.waitForEvent("download", { timeout: 120000 });
    await page.click(`[data-kind=${kind}]`);
    if (kind === "mp4" && await page.waitForFunction(() => /ready|cannot/.test(document.getElementById("kept").textContent) && document.getElementById("kept").textContent, null, { timeout: 120000 }).then((t) => t.jsonValue()).then((t) => t.includes("cannot"))) {
      saved.catch(() => {});
      console.log(`${device}: no MP4, as this browser has no H.264 encoder`);
      continue;
    }
    const file = await saved, path = await file.path();
    assert.equal(file.suggestedFilename(), `Philosophers.${kind}`);
    assert.match(readFileSync(path).subarray(0, 12).toString("latin1"), begins);
    if (process.env.SHOTS) await file.saveAs(`${process.env.SHOTS}/${device}.${kind}`);
    if (kind === "mid") continue;
    // The browser itself reads it back.
    const length = await page.evaluate(async ([kind, url]) => { const v = document.createElement(kind === "mp4" ? "video" : "audio"); v.src = url; await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(v.error); }); return [v.duration, v.videoWidth, v.videoHeight]; }, [kind, await page.getAttribute("#kept a", "href")]);
    assert(Math.abs(length[0] - seconds) < 1.5, `${kind}: ${length} for ${seconds} seconds`);
    if (kind === "mp4") { assert.deepEqual(length.slice(1), [1280, 720]); assert(await blue("#kept a", 8) > 500, "the film shows no notes"); }
  }
  await page.click("[data-kind=mp3]");
  await page.click("#close");
  await says("kept", "Cancelled");
  await page.click("#close");

  if (process.env.SHOT && device === "desk") {
    await page.setViewportSize({ width: 1200, height: 630 });
    await choose("Rain");
    await page.click("#play");
    await page.waitForTimeout(9000);
    await page.screenshot({ path: process.env.SHOT });
  }
  // A long performance is all there too. The clock of the sound runs fast, so as not to wait five minutes.
  if (device === "desk") {
    await page.addInitScript(() => {
      const { get } = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, "currentTime");
      Object.defineProperty(BaseAudioContext.prototype, "currentTime", { get() { return 100 * get.call(this); } });
    });
    await page.goto(`${url}#drop`);
    await page.reload();
    await says("says", "One of its performances");
    await page.click("#play");
    await page.waitForFunction(() => heard.length > 2500, null, { timeout: 120000 });
    await offered("Drop");
    await page.click("#close");
  }
  // A newcomer is walked round once, and the walk is skipped with a key. No sound starts before Play.
  await page.evaluate(() => localStorage.removeItem("beat:toured"));
  await page.goto(`${url}?tour`);
  await page.waitForSelector("#tour");
  for (let i = 1; i < 5; i++) { assert.match(await page.innerText("#tour h2"), new RegExp(`${i} of 5`)); await page.click("#tour [data-go]"); }
  await page.click("#tour [data-go]");
  assert(!await page.isVisible("#tour"));
  await page.reload();
  await says("says", "One of its performances");
  assert(!await page.isVisible("#tour"), "the tour comes back after it was finished");
  await page.click("#again-tour");
  await page.keyboard.press("Escape");
  assert(!await page.isVisible("#tour"));
  assert.equal(await page.innerText("#sound"), "Sound off");
  assert.equal(await page.evaluate(() => heard.length), 0, "something sounded before Play");
  await page.click("#play");
  await says("sound", "Sound on");

  // Every page has no barrier that axe finds, and every link on it that stays here leads to a page.
  const gallery = JSON.parse(readFileSync(new URL("../web/songs.json", import.meta.url), "utf8"));
  await page.goto(`${url}songs/`);
  assert.equal(await page.locator(".songs li").count(), gallery.length);
  for (const address of ["", "songs/", "tutorial/", "guide/", "reference/"]) {
    await page.goto(url + address);
    await page.waitForSelector(address ? "article" : "#play:enabled");
    await page.addScriptTag({ path: fileURLToPath(new URL("../node_modules/axe-core/axe.min.js", import.meta.url)) });
    const { violations } = await page.evaluate(() => axe.run());
    assert.deepEqual(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`), [], `${address || "the studio"}`);
    for (const href of await page.$$eval("a[href]", (as) => as.map((a) => a.href).filter((h) => h.startsWith(location.origin)))) {
      const r = await page.request.get(href);
      assert(r.ok(), `${address}: ${href} is ${r.status()}`);
    }
  }
  await page.goto(`${url}guide/`);
  assert.equal(await page.innerText("article h1"), "Guide");
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "the guide is wider than the screen");
  if (process.env.SHOTS) { await page.screenshot({ path: `${process.env.SHOTS}/guide-${device}.png` }); await page.goto(url); await says("says", "One of"); await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.SHOTS}/${device}.png`, fullPage: true }); }
  assert.deepEqual(wrong, []);
  console.log(`${device}: ok`);
  await page.close();
}
await chrome.close();
server.close();
