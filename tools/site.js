// Puts the web site together in site/. Everything in it is a file of its own, so any web server can serve it.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { marked } from "marked";

const root = new URL("../", import.meta.url), at = (f) => new URL(f, root), text = (f) => readFileSync(at(f), "utf8");
const write = (f, content) => writeFileSync(at(`site/${f}`), content);
const PAGES = {   // a folder of the site, its Markdown file, and what a search result says of it
  tutorial: ["docs/tutorial.md", "From nothing to a checked loop in ten minutes, with what each step shows."],
  guide: ["docs/guide.md", "How to write a song as a TLA+ spec, and how to make a chord progression, keep voices apart, find the shortest way to a drop, and export."],
  reference: ["docs/reference.md", "What each operator of the Beat module does to a sound, with a line that shows it."],
};
const REPO = "https://github.com/soasme/TemporalBeatStudio/blob/main/";

rmSync(at("site"), { recursive: true, force: true });
for (const folder of ["fonts", "manyan", "songs", ...Object.keys(PAGES)]) mkdirSync(at(`site/${folder}`), { recursive: true });

for (const f of ["index.html", "style.css", "icon.svg", "app.js", "player.js", "tour.js", "roll.js", "mixer.js", "export.js"]) cpSync(at(`web/${f}`), at(`site/${f}`));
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

const page = (folder, title, description, body) => write(`${folder}/index.html`, text("web/page.html").replace("{{title}}", () => title).replace("{{description}}", () => description).replace("{{body}}", () => body));
for (const [folder, [file, description]] of Object.entries(PAGES)) {
  const body = marked.parse(text(file)).replace(/href="\.\.\/(?=songs|src|README)/g, `href="${REPO}`).replace(/href="(\w+)\.md(#[^"]*)?"/g, 'href="../$1/$2"');
  page(folder, /^# (.*)$/m.exec(text(file))[1], description, body.replaceAll("<pre>", `<pre tabindex="0">`));   // so that the keyboard can scroll it
}
const cards = JSON.parse(text("web/songs.json")).map(([name, about]) => `<li><h2><a href="../#${name.toLowerCase()}">${name}</a></h2><p>${about}</p><p><a href="${REPO}songs/${name}.tla">${name}.tla</a></p></li>`);
page("songs", "The songs", "Each song of the studio, and the rule that it teaches.", `<h1>The songs</h1>\n<p>Each song is a spec. Open one, press Play, and change its rules while it plays.</p>\n<ul class="songs">\n${cards.join("\n")}\n</ul>`);
write("CNAME", `${new URL(JSON.parse(text("package.json")).homepage).host}\n`);
console.log("site/ is ready. To see it: npx serve site");
