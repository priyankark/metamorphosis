import { chromium } from "playwright";
import fs from "node:fs";
const b = await chromium.launch({ channel: "chrome", headless: true });
const p = await b.newPage();
await p.goto("http://127.0.0.1:5167/");
let clip = await p.evaluate(async () => {
  const ctx = new OfflineAudioContext(1, 24000 * 98, 24000);
  window.AudioContext = function () {
    return ctx;
  };
  ctx.resume = () => {};
  const a = await import("/src/sound.js");
  await a.initSound();
  a.gain(0.8);
  let t = 0;
  const proto = AudioBufferSourceNode.prototype,
    run = proto.start;
  proto.start = function () {
    run.call(this, t);
  };
  a.play("dawn", 0.091, 0, 1, true);
  a.play("score", 0.265, 0, 1, true);
  for (let name of [
    "m0",
    "e0",
    "e1",
    "m1",
    "e2",
    "e3",
    "m2",
    "e4",
    "m3",
    "e5",
    "e6",
    "m4",
    "e7",
    "m5",
    "e9",
    "m6",
    "e8",
  ]) {
    if (name === "e0") a.play("alarm", 0.067, 0, 0.91, false, 3600);
    if (name === "m1") {
      a.play("knock", 0.6);
      a.play("wing", 0.05, 0, 0.65, true, 4200);
    }
    if (name === "m2") {
      a.play("door", 0.85);
      a.play("heart", 0.42, 0, 1.25, true);
    }
    if (name === "m3") a.play("swat", 0.83);
    if (name === "m5") {
      a.play("knock", 1);
      t += 0.48;
      a.play("knock", 1);
      t += 0.6;
      a.play("knock", 1, 0, 0.57);
      t += 0.6;
    }
    t +=
      a.play(
        name,
        name[0] === "m" ? 0.95 : 1,
        0,
        name === "m4" ? 0.7 : 1,
        false,
        name === "m4" ? 490 : name === "m0" ? 3100 : 19000,
      ) + 0.23;
  }
  const r = await ctx.startRendering();
  let data = Int16Array.from(
    r.getChannelData(0),
    (x) => Math.min(1, Math.max(-1, x)) * 32767,
  );
  let bytes = new Uint8Array(data.buffer);
  let s = "";
  for (let i = 0; i < bytes.length; i += 16384)
    s += String.fromCharCode(...bytes.slice(i, i + 16384));
  return [t, btoa(s)];
});
console.log(clip[0]);
fs.writeFileSync("tests/listen.raw", Buffer.from(clip[1], "base64"));
await b.close();
