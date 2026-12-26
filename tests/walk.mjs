import { chromium } from "playwright";
const b = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const p = await b.newPage({ viewport: { width: 1100, height: 680 } });
p.on("console", (m) => console.log(m.type(), m.text().slice(0, 200)));
p.on("pageerror", (m) => console.log(m));
await p.goto("http://127.0.0.1:5167/");
const state = () => p.evaluate(() => window.rehearse.state);
async function shot(k) {
  await p.screenshot({ path: "tests/" + k + ".jpg", quality: 85 });
  console.log(k, await state());
}
await p.click("#start");
await p.waitForFunction(() => window.rehearse?.state.t > 0);
for (let i = 0; i < 6; i++) {
  if (i === 5)
    await p.waitForFunction(
      () =>
        document.getElementById("goal").textContent === "Tell her who you are",
    );
  await p.keyboard.press("q");
  await p.waitForTimeout(1050);
  await shot("step" + i);
  await p.keyboard.down("w");
  try {
    await p.waitForFunction(() => window.rehearse.state.near, null, {
      timeout: 5800,
    });
  } catch {
    await shot("stuck" + i);
    break;
  }
  await p.keyboard.up("w");
  await p.waitForTimeout(500);
  await shot("close" + i);
  if (i === 5)
    await p.waitForFunction(
      () => !window.rehearse.state.queue.includes("m2"),
      null,
      { timeout: 70000 },
    );
  await p.keyboard.press("e");
  await p.waitForFunction((i) => window.rehearse.state.stage > i, i, {
    timeout: 32000,
  });
}
if ((await state()).stage === 6) {
  await p.waitForFunction(() => window.rehearse.state.stage === 7, null, {
    timeout: 90000,
  });
  await shot("choice");
  await p.evaluate(() => window.rehearse.go("knock"));
  await p.waitForTimeout(800);
  for (let d of [120, 120, 1300]) {
    await p.keyboard.down("e");
    await p.waitForTimeout(d);
    await p.keyboard.up("e");
    await p.waitForTimeout(300);
  }
  await shot("signal");
  await p.waitForSelector("#ending", { timeout: 60000 });
  await shot("final");
}
await b.close();
