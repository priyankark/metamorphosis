import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const p = await b.newPage({
  viewport: { width: 820, height: 540 },
  hasTouch: true,
});
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
await p.goto("http://127.0.0.1:5167/");
await p.tap("#help");
await p.tap("#switch");
await p.tap("#close");
await p.tap("#start");
await p.waitForFunction(() => window.rehearse?.state.t > 0.35);
await p.tap("#pause");
await p.waitForTimeout(250);
const get = () => p.evaluate(() => window.rehearse.state);
let t = (await get()).t;
await p.waitForTimeout(400);
assert.equal((await get()).t, t);
await p.tap("#ok");
await p.evaluate(() => window.rehearse.seek());
for (let k of ["rail", "grete", "father"]) {
  await p.waitForTimeout(400);
  await p.keyboard.press("r");
  await p.evaluate((k) => window.rehearse.go(k), k);
  await p.waitForFunction((k) => window.rehearse.state.near === k, k, {
    timeout: 3300,
  });
  await p.waitForTimeout(720);
  await p.screenshot({ path: "tests/" + k + ".jpg" });
  await p.keyboard.press("e");
  console.log(k, await get());
}
for (let [i, k] of ["pulse", "window"].entries()) {
  await p.evaluate((k) => {
    window.rehearse.choice();
    window.rehearse.go(k);
  }, k);
  if (k === "window") {
    await p.waitForTimeout(940);
    await p.keyboard.down("w");
    await p.waitForTimeout(235);
    await p.keyboard.up("w");
  }
  await p.waitForFunction((k) => window.rehearse.state.near === k, k, {
    timeout: 5000,
  });
  await p.waitForTimeout(700);
  await p.screenshot({ path: "tests/" + k + ".jpg" });
  await p.keyboard.down("e");
  await p.waitForTimeout(2200);
  await p.keyboard.up("e");
  console.log(k, await get());
  assert.equal((await get()).outcome, i + 1);
  await p.waitForSelector("#ending", { timeout: 22000 });
  const invitation = await p.innerText("#endProgress");
  assert.match(
    invitation,
    i === 0 ? /Two alternate endings/ : /One alternate ending/,
  );
  await p.tap(i === 0 ? "#retry" : "#back");
  if (i === 0) {
    await p.waitForFunction(
      () =>
        window.rehearse.state.stage === 7 &&
        window.rehearse.state.outcome === -1,
    );
    assert.equal((await get()).outcome, -1);
  }
  await p.waitForTimeout(500);
}
assert.equal(await p.locator("#home").isVisible(), true);
console.log(errors);
assert.equal(errors.length, 0);
await b.close();
