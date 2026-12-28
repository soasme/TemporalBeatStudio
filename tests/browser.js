// Plays the studio in Chrome, on a phone's screen and on a desk's: npm run test:browser
// It needs playwright's own Chromium (npx playwright-core install chromium), or CHROME=/path/to/chrome.
// With SHOT=docs/studio.png it takes the picture for the README.
import assert from "node:assert/strict";
import { createReadStream, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname } from "node:path";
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
const chrome = await chromium.launch({ executablePath: process.env.CHROME });

for (const [device, width, height] of [["phone", 390, 844], ["desk", 1280, 900]]) {
  const page = await chrome.newPage({ viewport: { width, height } }), wrong = [];
  page.setDefaultTimeout(30000);
  page.on("pageerror", (e) => wrong.push(e.message));
  page.on("response", (r) => { if (r.status() >= 400) wrong.push(`${r.status()} ${r.url()}`); });
  page.on("request", (r) => { if (!/^(http:\/\/127\.0\.0\.1|blob:|data:)/.test(r.url())) wrong.push(`asks ${r.url()}`); });
  // What is heard: every sample that is put on the clock, and when.
  await page.addInitScript(() => {
    globalThis.heard = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (at) { const l = this.buffer.getChannelData(0); heard.push({ at, n: l.length, loud: Math.max(...l.map(Math.abs)) }); return start.call(this, at); };
  });
  const says = (id, text) => page.waitForFunction(([id, text]) => document.getElementById(id).textContent.includes(text), [id, text]);
  const choose = async (name) => { await page.click(`#songs a:text-is("${name}")`); await page.waitForSelector(`#songs a[aria-current=true]:text-is("${name}")`); await page.waitForSelector("#play:enabled"); };

  await page.goto(url);
  await says("says", "One of its performances");
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "wider than the screen");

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
  await page.click("#play");
  await says("play", "Play");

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
  for (const kind of ["wav", "mid"]) {
    const [file] = await Promise.all([page.waitForEvent("download"), page.click(`#${kind}`)]);
    assert.equal(file.suggestedFilename(), `Philosophers.${kind}`);
    assert.equal(readFileSync(await file.path()).subarray(0, 4).toString("latin1"), kind === "wav" ? "RIFF" : "MThd");
  }

  if (process.env.SHOT && device === "desk") {
    await page.setViewportSize({ width: 1200, height: 630 });
    await choose("Rain");
    await page.click("#play");
    await page.waitForTimeout(9000);
    await page.screenshot({ path: process.env.SHOT });
  }
  await page.goto(`${url}guide/`);
  assert.equal(await page.innerText("article h1"), "Writing a song");
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "the guide is wider than the screen");
  if (process.env.SHOTS) { await page.screenshot({ path: `${process.env.SHOTS}/guide-${device}.png` }); await page.goto(url); await says("says", "One of"); await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.SHOTS}/${device}.png`, fullPage: true }); }
  assert.deepEqual(wrong, []);
  console.log(`${device}: ok`);
  await page.close();
}
await chrome.close();
server.close();
