// Puts the web site together in site/. Everything in it is a file of its own, so any web server can serve it.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { marked } from "marked";

const root = new URL("../", import.meta.url), at = (f) => new URL(f, root), text = (f) => readFileSync(at(f), "utf8");
const write = (f, content) => writeFileSync(at(`site/${f}`), content);
const REPO = "https://github.com/soasme/TemporalBeatStudio/blob/main/";

rmSync(at("site"), { recursive: true, force: true });
for (const folder of ["fonts", "guide", "manyan"]) mkdirSync(at(`site/${folder}`), { recursive: true });

for (const f of ["index.html", "style.css", "icon.svg", "app.js", "player.js", "roll.js", "mixer.js", "export.js"]) cpSync(at(`web/${f}`), at(`site/${f}`));
for (const f of ["song.js", "sound.js", "files.js", "encode.js"]) cpSync(at(`src/${f}`), at(`site/${f}`));
cpSync(at("node_modules/mediabunny/LICENSE"), at("site/LICENSE.mediabunny"));
const exporter = fileURLToPath(at("site/export.js"));
await build({ entryPoints: [exporter], outfile: exporter, allowOverwrite: true, bundle: true, minify: true, format: "esm", target: "es2022", nodePaths: [fileURLToPath(at("node_modules"))], external: ["node:*"], legalComments: "eof", logLevel: "warning" });
cpSync(at("docs/studio.png"), at("site/studio.png"));
for (const f of ["index.js", "ir.js", "mbt.js", "thread.js", "value.js", "worker.js", "engine.js", "manyan.mjs", "manyan.wasm", "LICENSE"]) cpSync(at(`node_modules/@soasme/manyan/${f}`), at(`site/manyan/${f}`));
for (const [name, from] of Object.entries({ stix: "stix-two-text/files/stix-two-text-latin-400-normal", "stix-italic": "stix-two-text/files/stix-two-text-latin-400-italic", "stix-bold": "stix-two-text/files/stix-two-text-latin-600-normal", fira: "fira-code/files/fira-code-latin-400-normal" })) {
  cpSync(at(`node_modules/@fontsource/${from}.woff2`), at(`site/fonts/${name}.woff2`));
}
for (const font of ["stix-two-text", "fira-code"]) cpSync(at(`node_modules/@fontsource/${font}/LICENSE`), at(`site/fonts/LICENSE.${font}`));

const songs = JSON.parse(text("web/songs.json")).map(([name, about]) => ({ name, about, tla: text(`songs/${name}.tla`), cfg: text(`songs/${name}.cfg`) }));
write("songs.js", `export const LIBRARY = ${JSON.stringify(text("src/Beat.tla"))};\nexport const SONGS = ${JSON.stringify(songs, null, 1)};\n`);

const guide = marked.parse(text("docs/guide.md")).replaceAll('href="../', `href="${REPO}`);
write("guide/index.html", text("web/guide.html").replace("{{guide}}", () => guide));
write("CNAME", `${new URL(JSON.parse(text("package.json")).homepage).host}\n`);
console.log("site/ is ready. To see it: npx serve site");
