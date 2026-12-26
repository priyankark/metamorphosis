import assert from "node:assert/strict";
import { endingProgress, endings } from "../src/endings.js";
class El {
  children = [];
  textContent = "";
  append(...children) {
    this.children.push(...children);
  }
  replaceChildren(...children) {
    this.children = children;
  }
  setAttribute() {}
  get text() {
    return (
      this.textContent +
      this.children.map((x) => (typeof x === "string" ? x : x.text)).join("")
    );
  }
}
const events = {};
globalThis.window = { addEventListener: (k, f) => (events[k] = f) };
globalThis.document = { createElement: () => new El() };
const records = new Map();
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (k) => records.get(k),
    setItem: (k, v) => records.set(k, v),
  },
});
const home = new El(),
  end = new El(),
  pause = new El();
const init = () =>
  endingProgress(
    (k) => ({ homeProgress: home, endProgress: end, pauseProgress: pause })[k],
  );
let tracker = init();
assert.equal(home.text, "Three endings to discover");
tracker.unlock(1);
tracker.unlock(1);
assert.equal(home.text, "1 of 3 endings discovered");
assert.ok(end.text.startsWith(pause.text));
assert.match(end.text, /Two alternate endings remain/);
assert.ok(
  end.text.includes(endings[1][0]) && !end.text.includes(endings[0][0]),
);
tracker = init();
assert.equal(home.text, "1 of 3 endings discovered");
records.set("emil.ending.2", "1");
events.storage({ key: "emil.ending.2" });
assert.equal(home.text, "2 of 3 endings discovered");
assert.match(end.text, /One alternate ending remains/);
tracker.unlock(0);
assert.doesNotMatch(end.text, /alternate ending/);
assert.equal(home.text, "All three endings discovered");
for (const [name] of endings) assert.ok(end.text.includes(name));
localStorage.getItem = localStorage.setItem = () => {
  throw Error("storage blocked");
};
init().unlock(2);
assert.equal(home.text, "1 of 3 endings discovered");
console.log(
  "Ending counts, replay, spoiler protection, reload, tab sync, and temporary progress passed.",
);
