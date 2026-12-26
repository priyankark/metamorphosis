import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const p = await b.newPage({ viewport: { width: 1120, height: 720 } });
p.on("pageerror", (e) => console.error(e));
await p.goto("http://127.0.0.1:5167/");
await p.waitForTimeout(550);
await p.evaluate(async () => {
  const { setup } = await import("/src/render.js");
  const { camera, world, draw, renderer } = await setup();
  world.update(0, 0, -1, false);
  draw(0, 0, 0, 0, 0, false);
  world.update(0, 5, -1, false);
  window.renderFrame = (t) => {
    function ease(start, end) {
      const u = Math.min(1, Math.max(0, (t - start) / (end - start)));
      return u * u * (3 - 2 * u);
    }
    const a = ease(1.26, 3.5),
      close = ease(3.93, 6.44),
      back = ease(7.11, 8.51);
    camera.position.set(
      -0.53 + 0.28 * a + 1.27 * close + 0.16 * back,
      1.51 + 0.49 * a - 0.19 * close - 0.12 * back,
      0.23 + 0.65 * a + 0.7 * close - 0.93 * back,
    );
    camera.lookAt(
      -0.23 + 0.94 * a + 0.68 * close - 0.3 * back,
      1.54 + 0.35 * a - 0.43 * close + 0.16 * back,
      2.96 - 0.4 * a - 0.28 * close - 0.44 * back,
    );
    camera.updateMatrixWorld();
    world.update(t, t < 8.24 ? 5 : 6, t - 8.24, false);
    draw(t, 0.37, 0, 0, -1, false);
    return renderer.domElement.toDataURL("image/jpeg", 0.94).split(",")[1];
  };
});
const proc = spawn(
  "ffmpeg",
  [
    "-y",
    "-loglevel",
    "error",
    "-f",
    "image2pipe",
    "-vcodec",
    "mjpeg",
    "-r",
    "30",
    "-i",
    "pipe:0",
    "-c:v",
    "libx264",
    "-crf",
    "16",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    "tests/Hand.mp4",
  ],
  { stdio: ["pipe", "ignore", "inherit"] },
);
for (let i = 0; i < 312; i++) {
  const data = await p.evaluate((t) => window.renderFrame(t), i / 30);
  if (!proc.stdin.write(Buffer.from(data, "base64")))
    await once(proc.stdin, "drain");
}
proc.stdin.end();
console.log(await once(proc, "close"));
await b.close();
