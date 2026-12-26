import { chromium } from "playwright";
const b = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const p = await b.newPage({ viewport: { width: 1360, height: 810 } });
p.on("console", (m) => console.log(m.type(), m.text().slice(0, 250)));
p.on("pageerror", (m) => console.log(m));
await p.goto(process.argv[2] || "http://127.0.0.1:5167/");
await p.waitForTimeout(800);
async function shot(k) {
  await p.screenshot({ path: "tests/" + k + ".jpg", quality: 87 });
}
await shot("title");
await p.setViewportSize({ width: 390, height: 844 });
await shot("mobile");
await p.setViewportSize({ width: 1360, height: 810 });
await p.click("#start", { timeout: 3000 });
await p.waitForTimeout(3500);
await shot("first");
await b.close();
