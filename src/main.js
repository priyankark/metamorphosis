import { setupFeedback } from "./feedback.js";
import "./traffic.js";
import "./style.css";
import { endings, endingProgress } from "./endings";
import {
  Keyboard,
  Headphones,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  SlidersHorizontal,
  X,
  Pause,
  MoveRight,
} from "lucide";
import * as audio from "./sound";
const $ = (id) => document.getElementById(id);
function icon(el, shape) {
  el.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">' +
    shape
      .map(
        ([tag, attrs]) =>
          "<" +
          tag +
          " " +
          Object.entries(attrs)
            .map(([k, v]) => k + '="' + v + '"')
            .join(" ") +
          "/>",
      )
      .join("") +
    "</svg>";
}
const icons = {
  keyboard: Keyboard,
  headphones: Headphones,
  full: Maximize,
  sliders: SlidersHorizontal,
  x: X,
  pause: Pause,
  move: MoveRight,
};
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => icon(el, icons[el.dataset.icon]));
for (let i = 0; i < 92; i++) {
  let el = document.createElement("i"),
    r = Math.random() * 3;
  el.style.cssText =
    "left:" +
    Math.random() * 100 +
    "%;top:" +
    Math.random() * 110 +
    "%;width:" +
    r +
    "px;height:" +
    r +
    "px;animation-delay:-" +
    Math.random() * 28 +
    "s;animation-duration:" +
    (14 + Math.random() * 14) +
    "s";
  $("motes").append(el);
}
let muted = false,
  mode = "home",
  game,
  previous,
  locked = false;
const progress = endingProgress($);
const opts = ["volume", "music", "sens", "reduce", "assist", "subs"];
function volume() {
  audio.gain(muted ? 0 : $("volume").value / 100);
  icon($("sound"), muted ? VolumeX : Volume2);
  $("sound").ariaLabel = muted ? "Unmute" : "Mute";
}
$("reduce").checked = matchMedia("(prefers-reduced-motion: reduce)").matches;
for (const k of opts) {
  const el = $(k),
    prop = el.type === "checkbox" ? "checked" : "value";
  try {
    let v = localStorage.getItem("emil." + k);
    if (v != null) el[prop] = JSON.parse(v);
  } catch {}
  el.oninput = () => {
    try {
      localStorage.setItem("emil." + k, JSON.stringify(el[prop]));
    } catch {}
    if (k === "volume") muted = false;
    volume();
    $("motes").hidden = $("reduce").checked || mode === "playing";
    $("line").hidden = !$("subs").checked;
  };
  el.oninput();
}
$("sound").onclick = () => {
  muted = !muted;
  volume();
};
$("full").onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await $("game").requestFullscreen();
};
if (!document.fullscreenEnabled) $("full").hidden = true;
document.onfullscreenchange = () =>
  icon($("full"), document.fullscreenElement ? Minimize : Maximize);
function release() {
  if (document.pointerLockElement) document.exitPointerLock();
}
const panel = $("panel");
function show(section) {
  if (!panel.open) {
    previous = mode;
    mode = "menu";
    game?.resetKeys();
    release();
    audio.pauseAudio(true);
    panel.showModal();
  }
  $("pauseProgress").hidden = previous !== "playing";
  panel.querySelector("h2").textContent =
    section === "controls"
      ? "Controls"
      : previous === "playing"
        ? "Paused"
        : "Settings";
  $("controls").hidden = section !== "controls";
  $("settings").hidden = section === "controls";
  $("switch").textContent = section === "controls" ? "Settings" : "Controls";
  $("quit").hidden = previous !== "playing";
  $("ok").textContent = previous === "playing" ? "Resume" : "Return";
}
function resume() {
  if (!panel.open) return;
  panel.close();
  document.activeElement?.blur();
  mode = previous;
  audio.pauseAudio(false);
  if (mode === "playing") lock();
}
function lock() {
  if (mode === "playing" && matchMedia("(pointer:fine)").matches)
    try {
      $("game")
        .requestPointerLock?.()
        ?.catch(() => {});
    } catch {}
}
$("close").onclick = $("ok").onclick = resume;
panel.oncancel = (e) => {
  e.preventDefault();
  resume();
};
$("switch").onclick = () =>
  show($("controls").hidden ? "controls" : "settings");
$("options").onclick = $("pause").onclick = () => show("settings");
$("help").onclick = () => show("controls");
document.onpointerlockchange = () => {
  let was = locked;
  locked = !!document.pointerLockElement;
  if (was && !locked && mode === "playing") show("settings");
};
document.onvisibilitychange = () => {
  if (document.hidden && mode === "playing") show("settings");
};
function title() {
  mode = "home";
  panel.close();
  release();
  audio.hush();
  audio.pauseAudio(false);
  game?.resetKeys();
  $("home").hidden = $("cover").hidden = false;
  $("motes").hidden = $("reduce").checked;
  $("ending").hidden = $("hud").hidden = $("pause").hidden = true;
  $("cover").style.filter = "";
  $("game").style.background = "";
}
$("back").onclick = $("quit").onclick = title;
function end(n, name, body) {
  mode = "end";
  release();
  $("hud").hidden = $("pause").hidden = true;
  $("cover").hidden = $("ending").hidden = false;
  $("cover").style.filter = "brightness(.4) blur(5px)";
  progress.unlock(n);
  $("ending").scrollTop = 0;
  $("retry").focus({ preventScroll: true });
  $("endingNo").textContent = "Ending " + (n + 1) + " of " + endings.length;
  $("ending").querySelector("h2").textContent = name;
  $("ending").querySelector("p").textContent = body;
  audio.hush();
  audio.loop("score", (0.55 * $("music").value) / 100);
  audio.loop("dawn", 0.091);
}
async function begin(event) {
  if (mode === "loading") return;
  const retry = event?.currentTarget?.id === "retry";
  mode = "loading";
  $("error").textContent = "";
  $("start").firstChild.textContent = "Waking ";
  try {
    const sounds = audio.initSound();
    volume();
    const { createGame } = await import("./game.js");
    game ??= await createGame($, audio, end, () => mode === "playing", lock);
    await sounds;
    game.start(retry);
    mode = "playing";
    $("home").hidden =
      $("cover").hidden =
      $("motes").hidden =
      $("ending").hidden =
        true;
    $("hud").hidden = $("pause").hidden = false;
    lock();
  } catch (e) {
    console.error(e);
    title();
    $("error").textContent =
      "Could not start. Enable WebGL 2 and audio in a current browser. " +
      e.message;
  }
  $("start").firstChild.textContent = "Begin ";
}
$("start").onclick = $("again").onclick = $("retry").onclick = begin;
window.addEventListener("keydown", (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === "Escape" && mode === "playing") {
    e.preventDefault();
    show("settings");
  }
  if (e.code === "KeyM") $("sound").click();
  if (e.code === "KeyF" && !$("full").hidden) $("full").click();
  if (
    e.code === "Enter" &&
    mode === "home" &&
    document.activeElement === document.body
  )
    begin();
});

setupFeedback("metamorphosis");
