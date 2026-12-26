import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const hosted = process.argv[2];
const b = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const p = await b.newPage({
  viewport: { width: 1060, height: 680 },
  offline: !hosted,
});
let errors = [];
p.on("pageerror", (e) => {
  console.log(e);
  errors.push(e.message);
});
p.on("console", (m) => {
  if (m.type() === "error") {
    console.log(m.text().slice(0, 300));
    errors.push(m.text().slice(0, 200));
  }
});
const res = await p.goto(hosted || pathToFileURL("dist/index.html").href);
if (hosted) {
  assert.equal(res.status(), 200);
  assert.equal(p.url(), hosted);
  console.log("Signed-out browser", res.status(), p.url(), await p.title());
}
await p.click("#help");
await p.click("#ok");
await p.click("#start");
await p.waitForSelector("#hud", { timeout: 5000 });
for (let name of [
  "Cross the blanket",
  "Stop the ringing",
  "Find your face",
  "Read her handwriting",
  "Find Mother",
  "Tell her who you are",
]) {
  await p.waitForFunction(
    (name) => document.querySelector("#goal").textContent === name,
    name,
    { timeout: 25000 },
  );
  await p.keyboard.press("q");
  await p.waitForTimeout(1050);
  await p.keyboard.down("w");
  await p.waitForFunction(
    () => document.querySelector("#cue").textContent !== "",
    null,
    { timeout: 7000 },
  );
  await p.keyboard.up("w");
  await p.waitForTimeout(320);
  console.log(name, await p.innerText("#cue"));
  if (name === "Tell her who you are")
    await p.screenshot({ path: "tests/hand-in-game.jpg", quality: 93 });
  await p.keyboard.press("e");
}
await p.waitForFunction(
  () => document.querySelector("#goal").textContent === "Choose what remains",
  null,
  { timeout: 54000 },
);
console.log("Choice reached");
await p.keyboard.press("q");
await p.waitForTimeout(1050);
await p.keyboard.down("w");
await p.waitForFunction(
  () => document.querySelector("#cue").textContent !== "",
  null,
  { timeout: 7000 },
);
await p.keyboard.up("w");
let cue = await p.innerText("#cue");
console.log(cue);
if (cue.toLowerCase().includes("tap")) {
  await p.keyboard.press("e");
  await p.waitForTimeout(330);
  await p.keyboard.press("e");
  await p.waitForTimeout(330);
}
await p.keyboard.down("e");
await p.waitForTimeout(2000);
await p.keyboard.up("e");
await p.waitForSelector("#ending", { timeout: 25000 });
console.log(await p.innerText("#ending"));
await p.click("#retry");
await p.waitForFunction(
  () =>
    !document.querySelector("#hud").hidden &&
    document.querySelector("#goal").textContent === "Choose what remains",
);
console.log("Replay final choice opened");
// Keep flying well beyond the old one-second interaction window. The assisted
// approach must leave the exit usable, even as the web warning expires.
for (let i = 0; i < 3; i++) {
  await p.keyboard.press("q");
  if (/leave the room/i.test(await p.innerText("#hint"))) break;
}
await p.waitForTimeout(1300);
await p.keyboard.down("w");
try {
  await p
    .locator("#cue")
    .filter({ hasText: /leave the room/i })
    .waitFor({
      timeout: 14000,
    });
  assert.doesNotMatch(await p.innerText("#hint"), /silk/i);
  await p.waitForTimeout(2400);
  assert.match(await p.innerText("#cue"), /leave the room/i);
} finally {
  await p.keyboard.up("w");
}
await p.keyboard.press("e");
await p.waitForSelector("#ending", { timeout: 22000 });
assert.match(await p.innerText("#endingNo"), /ending 3 of 3/i);
console.log("Window remained interactive and unlocked The morning train");
await p.reload();
await p.waitForFunction(() =>
  document.querySelector("#homeProgress").textContent.includes("2 of 3"),
);
console.log("Saved progress persisted after reload");
assert.equal(errors.length, 0);
await b.close();
