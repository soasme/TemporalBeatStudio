// What the documentation says is so: its songs play, its commands run, and its links lead somewhere.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { check } from "../src/song.js";
import { at, names, perform, song, text } from "./helpers.js";

const library = text("src/Beat.tla");
const blocks = (page) => [...text(page).matchAll(/^```(\w*)\n([\s\S]*?)^```$/gm)].map(([, kind, body]) => ({ kind, body }));
/** The definitions of a piece of TLA+, by name: each goes on until a line that begins another. */
const definitions = (tla) => new Map([...tla.matchAll(/^(?:(VARIABLE)S?\b|(\w+)(?:\([^)]*\))?\s*==).*\n(?:(?!\S).*\n)*/gm)].map((m) => [m[1] ?? m[2], m[0]]));
/** The module with a piece's definitions in the place of its own, and the new ones ahead of Init. */
function merged(module, piece) {
  const own = definitions(module);
  for (const [name, now] of definitions(piece)) module = own.has(name) ? module.replace(own.get(name), () => `${now}\n`) : module.replace(/^Init ==/m, () => `${now}\nInit ==`);
  return module;
}

const pages = ["docs/tutorial.md", "docs/guide.md"];
const ANSWER = /"([^"\n]*(?:can be broken|keeps the rules|can stop|steps away|gets to Goal)[^"\n]*)"/g;
/** What the real tool says about a song: the first line of `tbeat check`, or with `goal`, of `tbeat compose`. */
function said(tla, cfg, goal) {
  const dir = mkdtempSync(join(tmpdir(), "docs "));
  try {
    writeFileSync(join(dir, "Hello.tla"), tla);
    writeFileSync(join(dir, "Hello.cfg"), cfg);
    return spawnSync(process.execPath, [fileURLToPath(at("src/tbeat.js")), goal ? "compose" : "check", "Hello.tla", "-o", "out.mid"], { cwd: dir, encoding: "utf8" }).stdout.split("\n")[0];
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** Whether a song of songs/ composes a way to its Goal that is as long as an answer says. */
async function goals(answer) {
  for (const name of names("songs")) {
    const source = song(name);
    if (!/^Goal\b/m.test(source.tla)) continue;
    const r = await check(source, { goal: true });
    if (r.verdict === "found" && answer === `Goal is ${r.trace.length - 1} steps away, and no performance gets there sooner`) return true;
  }
  return false;
}

for (const page of pages) test(`${page}: each song plays after every step, and the checker says what the page says`, async () => {
  let tla = "", cfg = "";
  const heard = [];
  for (const { kind, body } of blocks(page)) {
    if (kind === "cfg") cfg = body; else if (kind === "tla") { if (body.startsWith("----")) cfg = ""; tla = body.startsWith("----") ? body : merged(tla, body); } else continue;
    const source = { name: "Hello", tla, cfg, library };
    const { moments } = await perform(source, 200, { hold: (i) => (i % 50 > 25 ? ["climb"] : []) });
    assert.equal(moments.length, 200);
    if (cfg && [...cfg.matchAll(/^INVARIANT (\w+)/gm)].every(([, rule]) => new RegExp(`^${rule}\\b`, "m").test(tla))) heard.push(said(tla, cfg, false));
    if (/^Goal\b/m.test(tla)) heard.push(said(tla, cfg, true));
  }
  const quoted = [...text(page).matchAll(ANSWER)].map((m) => m[1].replace(/\.$/, ""));
  assert(quoted.length, `${page} quotes no answer of the checker`);
  let from = 0;
  for (const answer of quoted) {
    const at = heard.findIndex((h, i) => i >= from && h.replace(/\.$/, "") === answer);
    if (at < 0 && /^Goal is (\d+) steps away/.test(answer)) { assert(await goals(answer), `${page} says "${answer}", which no song of songs/ gets to`); continue; }
    assert(at >= 0, `${page} says "${answer}", but the checker said: ${heard.slice(from).join(" | ")}`);
    from = at + 1;
  }
});

test("every example of the reference is what its comment says", async () => {
  const lines = blocks("docs/reference.md").filter((b) => b.kind === "tla").flatMap((b) => b.body.split("\n").filter(Boolean)).map((l) => /^(.+?)\s+\\\* (.+)$/.exec(l));
  assert(lines.length > 20 && lines.every(Boolean));
  const tla = `---- MODULE Hello ----\nEXTENDS Beat\nVARIABLE x\nInit == x = 0\nNext == x' = x\nPlay == Rest\n${lines.map(([, e, v], i) => `E${i} == (${e}) = (${v})`).join("\n")}\n====\n`;
  const r = await check({ name: "Hello", tla, cfg: `INIT Init\nNEXT Next\nINVARIANT ${lines.map((_, i) => `E${i}`).join(" ")}\n`, library });
  assert.equal(r.verdict, "holds", `${r.violated} is not as its comment says: ${lines.filter((_, i) => r.violated.includes(`E${i}`)).map((l) => l[0]).join("; ")}`);
});

test("the commands of the documentation run", () => {
  const dir = mkdtempSync(join(tmpdir(), "docs "));
  try {
    const commands = pages.flatMap((page) => blocks(page).filter((b) => b.kind === "sh").flatMap((b) => b.body.split("\n"))).filter((l) => l.startsWith("tbeat "));
    assert(commands.length >= 4);
    for (const line of commands) {
      const r = spawnSync(process.execPath, [fileURLToPath(at("src/tbeat.js")), ...line.split(/\s+/).slice(1)], { cwd: dir, encoding: "utf8" });
      assert.equal(r.status, 0, `${line}: ${r.stdout}${r.stderr}`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("the README's song plays, and is no trouble", async () => {
  const [{ body }] = blocks("README.md").filter((b) => b.kind === "tla");
  assert.equal((await perform({ name: "Hello", tla: body, cfg: "", library }, 100)).moments.length, 100);
  assert.equal((await check({ name: "Hello", tla: body, cfg: "", library })).verdict, "holds");
});

test("the reference leaves nothing out of Beat.tla", () => {
  const guide = text("docs/reference.md");
  for (const [, name] of library.matchAll(/^(\w+)(?:\([^)]*\))?\s*==/gm)) assert(new RegExp(`\\b${name}\\b`).test(guide), `${name} is not in the reference`);
  for (const [, names] of library.matchAll(/^LOCAL \w+\s*== \{(.*)\}/gm)) for (const [, name] of names.matchAll(/"(\w+)"/g)) assert(guide.includes(`\`${name}\``), `${name} is not in the reference`);
});

test("every link leads somewhere", () => {
  for (const page of ["README.md", "docs/tutorial.md", "docs/guide.md", "docs/reference.md", "CHANGELOG.md"]) for (const [, to] of text(page).matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^https?:/.test(to)) continue;
    const [file, heading] = to.split("#"), target = new URL(file || page.split("/").at(-1), at(page));
    assert(existsSync(target), `${page}: ${to}`);
    if (heading) assert(text(target.href.slice(at("").href.length)).split("\n").some((l) => l.startsWith("#") && l.replace(/^#+ /, "").toLowerCase().replace(/[^\w ]/g, "").replaceAll(" ", "-") === heading), `${page}: ${to}`);
  }
});

test("the version is one", () => assert(text("CHANGELOG.md").includes(`\n## ${JSON.parse(text("package.json")).version} (`)));
