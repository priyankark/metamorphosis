import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage();
  await p.goto("http://127.0.0.1:5167/");
  const hits = await p.evaluate(async () => {
    const { setup } = await import("/src/render.js");
    const { world } = await setup();
    const hand = world.hand.getObjectByProperty("isSkinnedMesh", true);
    const meshes = [];
    world.hand.traverse((obj) => {
      if (
        obj.isMesh &&
        (obj.parent === hand.parent ||
          obj.parent === world.hand.children[1] ||
          obj.parent === world.hand ||
          obj === hand)
      )
        meshes.push(obj);
    });
    const point = hand.position.clone();
    let hits = [];
    for (let i = 0; i <= 248; i++) {
      const t = i / 30;
      world.update(t, t < 4 ? 5 : t < 6 ? 6 : 7, t - 4, false, t - 6);
      world.hand.updateMatrixWorld(true);
      if (t >= 3.1 && world.hinge.rotation.y !== 0)
        throw Error("Door failed to close");
      const angle = -world.hinge.rotation.y;
      let jamb = -1,
        door = 0;
      for (const hand of meshes)
        for (
          let j = 0;
          j < hand.geometry.attributes.position.count;
          j += hand.isSkinnedMesh ? 4 : 1
        ) {
          hand.getVertexPosition(j, point).applyMatrix4(hand.matrixWorld);
          const { x, y, z } = point;
          if (y > 2.9) continue;
          if (z > 3.13 && z < 3.54) jamb = Math.max(jamb, x);
          const u =
            (x + 1.285) * Math.cos(angle) + (z - 3.31) * Math.sin(angle);
          const v =
            (x + 1.285) * Math.sin(angle) - (z - 3.31) * Math.cos(angle);
          if (u > 0 && u < 1.79 && v > -0.05 && v < 0.11) door++;
        }
      if (jamb > 0.49 || door)
        hits.push({ time: t.toFixed(2), jamb: jamb.toFixed(2), door });
    }
    // Starting a replay resets game time without reloading the scene.
    world.update(45, 0, -1, false);
    world.update(51, 5, -1, false);
    world.update(55, 5, -1, false);
    world.update(0, 7, -1, true);
    world.update(0.1, 7, -1, false);
    if (
      world.hinge.rotation.y !== 0 ||
      Math.abs(hand.parent.position.x - 1.308) > 0.03
    )
      throw Error("Replay lost the wrist or reopened the door");
    return hits;
  });
  console.log(hits);
  assert.equal(hits.length, 0);
} finally {
  await b.close();
}
