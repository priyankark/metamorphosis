import { chromium } from "playwright";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const p = await b.newPage({ viewport: { width: 1240, height: 600 } });
p.on("pageerror", (e) => console.error(e));
p.on("console", (m) => m.type() === "error" && console.error(m.text()));
await p.goto("http://127.0.0.1:5167/");
await p.waitForTimeout(500);
await p.evaluate(async () => {
  const { setup } = await import("/src/render.js");
  const { camera, world, draw } = await setup();
  for (let e of document.querySelectorAll("#game > :not(canvas)"))
    e.hidden = true;
  world.update(0, 0, -1, false);
  draw(0, 0, 0, 0, 0, false);
  world.update(0, 5, -1, false);
  window.preview = (pos, aim, phase = -1, stage = 5, time = 4, signal = -1) => {
    camera.position.set(...pos);
    camera.lookAt(...aim);
    camera.updateMatrixWorld();
    world.update(time, stage, phase, false, signal);
    draw(4, stage === 5 ? 0.4 : 0.77, 0, 0, 0, false);
  };
});
for (let [name, ...args] of [
  ["face", [0.95, 1.79, 1.54], [1.4, 1.46, 2.29]],
  ["story", [-0.66, 1.51, 1.36], [0.57, 1.79, 2.53]],
  ["above", [1.31, 2.34, 2.12], [1.37, 1.48, 2.27]],
  ["wide", [-0.84, 1.49, 0.02], [0.3, 1.53, 2.64]],
  ["pulse", [1.7, 1.75, 1.84], [1.31, 1.49, 2.46], -1, 7],
  ["slap", [1.27, 1.53, 0.49], [1.09, 1.66, 1.79], 0.6, 6],
  ["back", [0.52, 2.53, 1.92], [0.53, 2.52, 2.51]],
  ["open", [-0.84, 1.45, 0.57], [-0.2, 1.47, 3.38], -1, 5, 1.55],
  ["chin", [0.23, 1.99, 1.89], [0.53, 2.52, 2.51]],
  ["signal", [-1.105, 1.44, 2.49], [-0.86, 1.54, 3.15], -1, 7, 8, 2],
]) {
  await p.evaluate((args) => window.preview(...args), args);
  await p.screenshot({ path: "tests/hand-" + name + ".jpg", quality: 90 });
}
await p.evaluate(() => window.preview([1.07, 0.72, 1.32], [1.37, 1.49, 2.21]));
await p.screenshot({ path: "tests/hand-low.jpg", quality: 92 });
await b.close();
