// tbeat, as it is installed: packed, unpacked somewhere else, and run there.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, test } from "node:test";
import { ALL_FORMATS, BufferSource, Input } from "mediabunny";
import { at, text } from "./helpers.js";

const root = fileURLToPath(at("")), dir = mkdtempSync(join(tmpdir(), "tbeat ")), work = join(dir, "songs"), windows = process.platform === "win32";
const tbeat = (...args) => { const r = spawnSync(process.execPath, [join(dir, "package/src/tbeat.js"), ...args], { cwd: work, encoding: "utf8" }); return { status: r.status, out: r.stdout, err: r.stderr }; };
before(() => {
  const [{ filename }] = JSON.parse(execFileSync("npm", ["pack", "--json", "--pack-destination", windows ? `"${dir}"` : dir], { cwd: root, encoding: "utf8", shell: windows }));
  execFileSync("tar", ["xzf", filename], { cwd: dir });
  symlinkSync(join(root, "node_modules"), join(dir, "package/node_modules"), "junction");
  mkdirSync(work);
  for (const f of ["Philosophers.tla", "Philosophers.cfg", "Rain.tla", "Rain.cfg"]) cpSync(at(`songs/${f}`), join(work, f));
  writeFileSync(join(work, "Stubborn.tla"), text("songs/Philosophers.tla").replace("MODULE Philosophers", "MODULE Stubborn").replace("Polite == TRUE", "Polite == FALSE"));
});
after(() => rmSync(dir, { recursive: true, force: true }));
const file = (name) => readFileSync(join(work, name));

test("a song from nothing to a file", () => {
  assert.deepEqual([tbeat("new", "Mine").status, tbeat("check", "Mine").status, tbeat("render", "Mine.tla", "--steps", "32", "--seed", "4").status], [0, 0, 0]);
  assert.match(file("Mine.tla").toString(), /^---- MODULE Mine ----/);
  const once = file("Mine.wav");
  tbeat("render", "Mine", "--steps", "32", "--seed", "4", "-o", "again.wav");
  assert(once.equals(file("again.wav")), "a seed is one performance");
  assert.match(tbeat("new", "Mine").err, /Mine.tla is there already/);
});
test("a rule that is broken can be heard, and the status says so", () => {
  const r = tbeat("check", "Stubborn.tla", "--hear");
  assert.equal(r.status, 1);
  assert.match(r.out, /The music can stop: after 24 moments[\s\S]*forks = [\s\S]*Stubborn-broken.wav: 24 steps/);
});
test("pads can be held", () => {
  tbeat("render", "Rain", "--steps", "64", "--seed", "1", "-o", "free.mid");
  tbeat("render", "Rain", "--steps", "64", "--seed", "1", "--hold", "hush", "-o", "hush.mid");
  assert(!file("free.mid").equals(file("hush.mid")));
});
test("compose goes to Goal, into a MIDI file too", () => {
  const r = tbeat("compose", "Philosophers", "-o", "goal.mid");
  assert.equal(r.status, 0, r.err);
  assert.match(r.out, /Goal is 16 steps away/);
  assert.equal(file("goal.mid").toString("latin1", 0, 4), "MThd");
});
test("MP3 and MP4 files hold what the WAV does", async () => {
  const render = (out) => assert.equal(tbeat("render", "Rain", "--steps", "32", "--seed", "1", "-o", out).status, 0);
  render("take.wav");
  const seconds = (file("take.wav").length - 44) / 4 / 44100;
  for (const [out, format, codec] of [["take.mp3", "MP3", "mp3"], ["take.mp4", "MP4", "aac"], ["take.M4A", "MP4", "aac"]]) {
    render(out);
    const input = new Input({ source: new BufferSource(file(out)), formats: ALL_FORMATS }), track = await input.getPrimaryAudioTrack();
    assert.deepEqual([(await input.getFormat()).name, await track.getCodec(), await track.getSampleRate(), await track.getNumberOfChannels()], [format, codec, 44100, 2], out);
    const length = await input.computeDuration();
    assert(Math.abs(length - seconds) < 0.1, `${out}: ${length} for ${seconds} seconds`);
  }
});
test("what cannot be done is said on one line, with status 2", () => {
  for (const [args, says] of [[["play", "Rain"], /There is no tbeat play/], [["check"], /takes one song/], [["check", "Rain", "Mine"], /takes one song/], [["check", "Nowhere.tla"], /There is no Nowhere.tla/], [["render", "Rain", "--steps", "x"], /--steps is to be a whole number from 1, not x/],
    [["render", "Rain", "--seed", "-1"], /./], [["new", "1st"], /letters and digits/], [["render", "Rain", "--loud"], /--loud/]]) {
    const r = tbeat(...args);
    assert.equal(r.status, 2, args.join(" "));
    assert.match(r.err, says);
    assert(!/\n\s+at /.test(r.err), r.err);
  }
});
test("help, and the version", () => {
  assert.match(tbeat().out, /tbeat render/);
  assert.equal(tbeat("--version").out.trim(), JSON.parse(text("package.json")).version);
});
