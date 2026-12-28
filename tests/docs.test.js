// What the documentation says is so: its songs play, its commands run, and its links lead somewhere.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { check } from "../src/song.js";
import { at, perform, text } from "./helpers.js";

const library = text("src/Beat.tla");
const blocks = (page) => [...text(page).matchAll(/^```(\w*)\n([\s\S]*?)^```$/gm)].map(([, kind, body]) => ({ kind, body }));
/** The definitions of a piece of TLA+, by name: each goes on until a line that begins another. */
const definitions = (tla) => new Map([...tla.matchAll(/^(?:(VARIABLE)S?\b|(\w+)\s*==).*\n(?:(?!\S).*\n)*/gm)].map((m) => [m[1] ?? m[2], m[0]]));
/** The module with a piece's definitions in the place of its own, and the new ones ahead of Init. */
function merged(module, piece) {
  const own = definitions(module);
  for (const [name, now] of definitions(piece)) module = own.has(name) ? module.replace(own.get(name), () => `${now}\n`) : module.replace(/^Init ==/m, () => `${now}\nInit ==`);
  return module;
}

const RULE = "INIT Init\nNEXT Next\nINVARIANT InRange\n";
test("the guide's song plays after every step, and the checker says what the guide says", async () => {
  let tla = "", verdicts = [];
  for (const { kind, body } of blocks("docs/guide.md")) {
    if (kind !== "tla") continue;
    tla = body.startsWith("----") ? body : merged(tla, body);
    const source = { name: "Hello", tla, cfg: /^InRange/m.test(tla) ? RULE : "", library };
    const { moments } = await perform(source, 200, { hold: (i) => (i % 50 > 25 ? ["climb"] : []) });
    assert.equal(moments.length, 200);
    if (/^InRange/m.test(tla)) { const r = await check(source); verdicts.push(`${r.verdict} ${r.trace.length || r.distinct}`); }
    if (/^Goal/m.test(tla)) assert.equal((await check(source, { goal: true })).verdict, "found");
  }
  assert.equal(verdicts[0], `broken ${/after (\d+) moments/.exec(text("docs/guide.md"))[1]}`);
  assert.equal(verdicts[1], `holds ${/none gets stuck: (\d+) states/.exec(text("docs/guide.md"))[1]}`);
  assert(verdicts.slice(1).every((v) => v.startsWith("holds")), verdicts.join());
});

test("the README's song plays, and is no trouble", async () => {
  const [{ body }] = blocks("README.md").filter((b) => b.kind === "tla");
  assert.equal((await perform({ name: "Hello", tla: body, cfg: "", library }, 100)).moments.length, 100);
  assert.equal((await check({ name: "Hello", tla: body, cfg: "", library })).verdict, "holds");
});

test("the guide leaves nothing out of Beat.tla", () => {
  const guide = text("docs/guide.md");
  for (const [, name] of library.matchAll(/^(\w+)(?:\([^)]*\))?\s*==/gm)) assert(new RegExp(`\\b${name}\\b`).test(guide), `${name} is not in the guide`);
  for (const [, names] of library.matchAll(/^LOCAL \w+\s*== \{(.*)\}/gm)) for (const [, name] of names.matchAll(/"(\w+)"/g)) assert(guide.includes(`\`${name}\``), `${name} is not in the guide`);
});

test("every link leads somewhere", () => {
  for (const page of ["README.md", "docs/guide.md", "CHANGELOG.md"]) for (const [, to] of text(page).matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^https?:/.test(to)) continue;
    const [file, heading] = to.split("#"), target = new URL(file || page.split("/").at(-1), at(page));
    assert(existsSync(target), `${page}: ${to}`);
    if (heading) assert(text(target.href.slice(at("").href.length)).split("\n").some((l) => l.startsWith("#") && l.replace(/^#+ /, "").toLowerCase().replace(/[^\w ]/g, "").replaceAll(" ", "-") === heading), `${page}: ${to}`);
  }
});

test("the version is one", () => assert(text("CHANGELOG.md").includes(`\n## ${JSON.parse(text("package.json")).version} (`)));
