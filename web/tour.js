// A walk through the page for the first visit. It can be skipped, and Tour in the bar starts it again.
const STEPS = [
  ["play", "Press Play. Nothing sounds until you do. The space bar plays and stops, and keys 1 to 9 hold the pads."],
  ["numbers-box", "Each slider is a number in the rules. Drag one while it plays."],
  ["text", "This is the song, written as rules. Change it while it plays. A mistake is shown below it, and the last rules that worked keep playing."],
  ["checks", "You hear one performance. Check every performance looks at all of them for a clash or a stuck song. Compose a way to Goal finds the shortest path to a moment."],
  ["export", "After you have heard something, Export keeps it as MP4, MP3, WAV or MIDI."],
];
const SEEN = "beat:toured";
const $ = (id) => document.getElementById(id);

let box, at = 0;
function step() {
  const [target, text] = STEPS[at], last = at === STEPS.length - 1;
  document.querySelector(".touring")?.classList.remove("touring");
  $(target).classList.add("touring");
  $(target).scrollIntoView({ block: "nearest" });
  const { top, bottom } = $(target).getBoundingClientRect();
  box.classList.toggle("top", top + bottom > innerHeight);   // the card goes where it does not cover what it points at
  box.querySelector("p").textContent = text;
  box.querySelector("h2").textContent = `Tour, ${at + 1} of ${STEPS.length}`;
  box.querySelector("[data-go]").textContent = last ? "Done" : "Next";
  box.querySelector("[data-go]").focus({ preventScroll: true });
}
function end() {
  document.querySelector(".touring")?.classList.remove("touring");
  box?.remove();
  box = null;
  try { localStorage.setItem(SEEN, "1"); } catch { /* then it shows again next time */ }
}
export function tour() {
  if (box) return;
  at = 0;
  box = Object.assign(document.createElement("section"), { id: "tour", innerHTML: `<h2></h2><p></p><div class="row"><button type="button" data-go></button><button type="button" data-skip>Skip the tour</button></div>` });
  box.setAttribute("aria-labelledby", "tour-h");
  box.querySelector("h2").id = "tour-h";
  box.onclick = (e) => {
    if (e.target.closest("[data-skip]")) end();
    else if (e.target.closest("[data-go]")) (at === STEPS.length - 1 ? end() : (at++, step()));
  };
  box.onkeydown = (e) => { if (e.key === "Escape") end(); };
  document.body.append(box);
  step();
}
export const toured = () => { try { return localStorage.getItem(SEEN) === "1"; } catch { return true; } };
