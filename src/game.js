import { endings } from "./endings";
import * as T from "three";
import { setup } from "./render";
import { terrain } from "./room";
const V = T.Vector3,
  clamp = T.MathUtils.clamp;
const memories = ["rail", "grete", "father"];
const objects = {
  rail: ["Train ticket", 0.5, 0.82, -0.39, 0.9, "Remember the journey"],
  grete: ["Violin", -2.1, 0.54, 2.55, 0.96, "Remember Grete"],
  father: ["Apple", 2.3, 1.72, 2.53, 0.9, "Remember Father"],
  crest: ["Blanket ridge", -1.62, 1.29, -0.69, 0.58, "Unfold your wings"],
  alarm: ["Alarm clock", -0.56, 1.55, -2.27, 0.82, "Silence the alarm"],
  photograph: ["Photograph", 3.13, 1.85, -0.69, 0.92, "Look closer"],
  note: ["Desk drawer", 2.28, 0.806, 0.91, 0.64, "Read the folded letter"],
  door: ["Door", -1.09, 1.37, 3, 0.88, "Call out to Mother"],
  hand: ["Mother", 1.414, 1.51, 2.275, 1.01, "Try to speak"],
  pulse: ["Feed on Mother", 1.303, 1.52, 2.418, 0.87, "Feed on Mother"],
  window: ["Escape", 2.74, 2.67, -3.1, 0.59, "Leave the room"],
  knock: ["Remember", -1.09, 1.37, 3, 0.83, "Knock"],
};
const stages = [
  ["I   /   Denial", "Cross the blanket", "Walk to the ridge", "crest"],
  [
    "II   /   Discovery",
    "Stop the ringing",
    "Rise above the bed and fly to the clock",
    "alarm",
  ],
  [
    "II   /   Discovery",
    "Find your face",
    "Look for the photograph on the desk",
    "photograph",
  ],
  [
    "II   /   Discovery",
    "Read her handwriting",
    "Look among the papers in the open drawer",
    "note",
  ],
  ["III   /   Hunger", "Find Mother", "Follow her voice to the door", "door"],
  ["III   /   Hunger", "Tell her who you are", "Fly close to her hand", "hand"],
  [
    "IV   /   Alienation",
    "Get away from her hand",
    "Back away or dive toward the floor",
  ],
  [
    "V   /   Acceptance",
    "Choose what remains",
    "Knock, feed on Mother, or fly past the web",
    "knock",
    "pulse",
    "window",
  ],
];
export async function createGame($, audio, end, isPlaying, lock) {
  const { world, camera, draw, renderer } = await setup();
  const player = new V(),
    velocity = new V(),
    keys = new Set(),
    stick = new V();
  let yaw,
    pitch,
    t,
    stage,
    stageTime,
    queue,
    voiceUntil,
    lineUntil,
    targets,
    near,
    focus,
    press,
    knocks,
    loss,
    damage,
    stuck,
    swat,
    outcome,
    finishAt,
    onFloor,
    tipUntil,
    clock = 0,
    drag,
    padId,
    reflecting = false;
  let entering = false,
    latched = false,
    signalAt = Infinity,
    answerIndex = 0,
    feedAt = Infinity,
    choiceIndex = -1;
  let seeking = null,
    found = new Set();
  const pointer = matchMedia("(pointer:coarse)").matches;
  const reduce = () => $("reduce").checked;
  const goalDist = (g) => g.at.distanceTo(player);
  function resetKeys() {
    keys.clear();
    stick.set(0, 0, 0);
    press = null;
    drag = null;
    padId = null;
    $("stick").firstChild.style.transform = "";
  }
  function say(...names) {
    queue.push(...names);
  }
  function updateSpeech() {
    if (t >= voiceUntil && queue.length) {
      const key = queue.shift(),
        distort = key === "m4",
        mom = key[0] === "m";
      const pan = clamp(
        ((0.15 - player.x) * Math.cos(yaw)) / 5 +
          ((3 - player.z) * Math.sin(yaw)) / 5,
        -0.68,
        0.68,
      );
      let duration = audio.play(
        key,
        mom ? 0.95 : 1,
        mom ? pan : 0,
        distort ? 0.7 : 1,
        false,
        distort ? 490 : mom && stage < 5 ? 3100 : 19000,
      );
      voiceUntil = t + duration + 0.23;
      lineUntil = t + duration;
      $("line").firstChild.textContent = distort
        ? "Unknown"
        : mom
          ? "Mother"
          : "Emil";
      $("line").lastChild.textContent = distort
        ? "[ A familiar voice, suddenly incomprehensible ]"
        : audio.words[key];
    }
    $("line").style.opacity = t < lineUntil ? 1 : 0;
  }
  function tip(text, duration = 3) {
    $("hint").textContent = text;
    tipUntil = t + duration;
  }
  function selectMemory() {
    if ($("recall").hidden || reflecting || press || outcome >= 0) return;
    let candidates = memories.filter((k) => !found.has(k));
    if (!candidates.length) return;
    const i = seeking ? candidates.indexOf(seeking.k) + 1 : 0;
    seeking?.el.remove();
    seeking = null;
    $("goal").textContent = stages[stage][1];
    $("task").textContent = stages[stage][2];
    if (i >= candidates.length) {
      focus = nearest();
      return;
    }
    let k = candidates[i],
      [name, x, y, z, radius, action] = objects[k];
    let el = document.createElement("div");
    el.className = "marker lost";
    el.innerHTML = "<i></i><span></span>";
    el.lastChild.textContent = name;
    $("markers").append(el);
    seeking = { k, name, at: new V(x, y, z), radius, action, el };
    focus = seeking;
    $("goal").textContent = "Recall the " + name.toLowerCase();
    $("task").textContent = pointer
      ? "Tap Seek to cycle through memories"
      : "R   Cycle memories     /     Q   Return to story";
    el.onpointerdown = (e) => {
      e.stopPropagation();
      focus = seeking;
    };
  }
  $("recall").onpointerdown = (e) => {
    e.stopPropagation();
    selectMemory();
  };
  function setStage(n) {
    seeking = null;
    stage = n;
    stageTime = t;
    signalAt = feedAt = Infinity;
    choiceIndex = -1;
    entering = n === 5 && !reduce();
    latched = !entering;
    reflecting = false;
    $("memory").hidden = true;
    near = null;
    focus = null;
    press = null;
    const [label, goal, task, ...items] = stages[n];
    $("chapter").textContent = label;
    $("goal").textContent = goal;
    $("task").textContent = task;
    $("markers").replaceChildren();
    $("cue").textContent = "";
    targets = items.map((k) => {
      let [name, x, y, z, radius, action] = objects[k];
      let el = document.createElement("div");
      el.className = "marker" + (k === "pulse" ? " hot" : "");
      el.innerHTML = "<i></i><span></span>";
      el.lastChild.textContent = name;
      $("markers").append(el);
      let obj = { k, name, at: new V(x, y, z), radius, action, el };
      el.onpointerdown = (e) => {
        e.stopPropagation();
        focus = obj;
      };
      return obj;
    });
    if (n === 0) say("m0", "e0");
    if (n === 1) {
      say("e1");
      tip("Space to rise   ·   Shift to descend", 7);
    }
    if (n === 2) {
      audio.play("knock", 0.6);
      say("m1");
    }

    if (n === 5) {
      audio.play("door", 0.85);
      say("m2");
      if (entering) {
        $("goal").textContent = "Mother enters";
        $("task").textContent = "";
        targets[0].el.hidden = true;
        focus = $("assist").checked ? { at: new V(-0.24, 1.75, 3.35) } : null;
      }
    }
    if (n === 6) {
      say("e4", "m3", "e5", "e6", "m4", "e7");
      tip("Move back   ·   S", 4);
    }
    if (n === 7) {
      if ($("assist").checked) focus = { at: new V(0.26, 1.62, 2.61) };
      tip(
        pointer ? "Tap a marker to face a choice" : "Q   ·   Cycle choices",
        6,
      );
    }
    if (!entering && n > 0 && n !== 6 && n < 7 && $("assist").checked)
      focus = targets[0];
  }
  function start(retry = false) {
    audio.hush();
    resetKeys();
    if (!retry) found.clear();
    player.set(-2.5, 1.24, 1.39);
    velocity.setScalar(0);
    t = 0;
    yaw = 0.42;
    pitch = 0.06;
    queue = [];
    voiceUntil = lineUntil = 0;
    knocks = 0;
    damage = swat = loss = 0;
    stuck = -5;
    outcome = -1;
    finishAt = Infinity;
    clock = performance.now();
    if (retry) {
      player.set(0.18, 1.72, 0.88);
      yaw = 2.99;
      pitch = -0.1;
      onFloor = false;
      loss = 0.87 * (1 - found.size * 0.19);
      setStage(7);
      world.update(t, stage, -1, true);
      tip(
        pointer ? "Tap a marker to face a choice" : "Q   ·   Cycle choices",
        5,
      );
      return;
    }
    onFloor = true;
    setStage(0);
    tip("W A S D   ·   Walk      /      Mouse   ·   Look", 10);
  }
  function nearest() {
    return (
      seeking || targets.slice().sort((a, b) => goalDist(a) - goalDist(b))[0]
    );
  }
  function finish(i) {
    outcome = i;
    if (i === 0) {
      signalAt = t;
      answerIndex = 0;
    }
    if (i === 1) feedAt = t;
    $("recall").hidden = true;
    targets = [];
    near = null;
    $("markers").replaceChildren();
    $("cue").textContent = "";
    $("goal").textContent = ["Listen", "You drink from her wrist", "Fly"][i];
    $("task").textContent = "";
    $("hint").textContent = "";
    queue = [];
    say(...[["m5", "e9", "m6"], ["e8", "mName"], ["e8"]][i]);
    finishAt = Infinity;
  }
  function keyDown(k) {
    if (!isPlaying() || keys.has(k) || outcome >= 0) return;
    keys.add(k);
    if (entering && ["KeyE", "KeyQ", "KeyR"].includes(k)) return;
    if (k === "KeyQ") {
      if (seeking) {
        seeking.el.remove();
        seeking = null;
        $("goal").textContent = stages[stage][1];
        $("task").textContent = stages[stage][2];
      }
      if (stage === 7) {
        choiceIndex =
          choiceIndex < 0
            ? targets.indexOf(nearest())
            : (choiceIndex + 1) % targets.length;
        focus = targets[choiceIndex];
        tip(focus.action + "    ·    Q   Next choice", 3);
      } else focus = nearest();
    }
    if (k === "KeyR") selectMemory();
    if (k !== "KeyE") return;
    if (near) {
      if (memories.includes(near.k)) {
        found.add(near.k);
        say(near.k);
        tip("Memory recovered   ·   " + found.size + " / 3", 4);
        seeking.el.remove();
        seeking = near = focus = null;
        $("goal").textContent = stages[stage][1];
        $("task").textContent = stages[stage][2];
        return;
      }
      if (near.k === "knock" || near.k === "pulse")
        press = { target: near, start: t };
      else if (near.k === "window") finish(2);
      else if ([1, 2, 3, 4].includes(stage)) {
        reflecting = true;
        targets = [];
        near = null;
        focus = null;
        $("markers").replaceChildren();
        $("goal").textContent = [
          "",
          "The clock falls silent",
          "A family portrait",
          "A private signal",
          "The key turns",
        ][stage];
        $("task").textContent = [
          "",
          "",
          "Prague, four years ago",
          "Two short knocks, one long",
          "",
        ][stage];
        if (stage === 2) say("e2");
        if (stage === 3) {
          say("e3");
          $("memory").hidden = false;
        }
      } else setStage(stage + 1);
    } else if (stage !== 6) {
      focus = nearest();
      tip("Move closer to the diamond", 2.5);
    }
  }
  function keyUp(k) {
    keys.delete(k);
    if (k !== "KeyE" || !press) return;
    let { target, start } = press;
    press = null;
    if (target !== near) return;
    if (near.k === "knock") {
      const long = t - start >= 0.54;
      audio.play("knock", 1, 0, long ? 0.57 : 1.02);
      if (long === (knocks === 2)) {
        knocks++;
        if (knocks === 3) finish(0);
      } else {
        knocks = 0;
        tip("Two quick taps, then hold and release", 4);
      }
    }
  }
  addEventListener("keydown", (e) => {
    if (isPlaying() && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (
        ["Space", "ArrowUp", "ArrowDown", "ArrowRight", "ArrowLeft"].includes(
          e.code,
        )
      )
        e.preventDefault();
      if (!e.repeat) keyDown(e.code);
    }
  });
  addEventListener("keyup", (e) => keyUp(e.code));
  addEventListener("blur", resetKeys);
  function look(dx, dy) {
    if (!isPlaying() || outcome >= 0) return;
    focus = null;
    const r = $("sens").value * 0.000034;
    yaw += dx * r;
    pitch -= dy * r;
  }
  document.addEventListener("mousemove", (e) => {
    if (document.pointerLockElement) look(e.movementX, e.movementY);
  });
  $("game").addEventListener("pointerdown", (e) => {
    if (!isPlaying() || e.target.closest("button,nav,dialog,#stick,.marker"))
      return;
    if (e.pointerType === "mouse") {
      if (document.pointerLockElement) return;
      lock();
    }
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  $("stick").onpointerdown = (e) => {
    padId = e.pointerId;
    $("stick").setPointerCapture(padId);
  };
  addEventListener("pointermove", (e) => {
    if (e.pointerId === padId) {
      const r = $("stick").getBoundingClientRect();
      stick
        .set(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2, 0)
        .clampLength(0, 39);
      $("stick").firstChild.style.transform =
        "translate(" + stick.x + "px," + stick.y + "px)";
    } else if (drag?.id === e.pointerId && !document.pointerLockElement) {
      look((e.clientX - drag.x) * 1.65, (e.clientY - drag.y) * 1.65);
      drag.x = e.clientX;
      drag.y = e.clientY;
    }
  });
  function up(e) {
    if (e.pointerId === padId) {
      padId = null;
      stick.setScalar(0);
      $("stick").firstChild.style.transform = "";
    }
    if (drag?.id === e.pointerId) drag = null;
  }
  addEventListener("pointerup", up);
  addEventListener("pointercancel", up);
  document.querySelectorAll("#pad button").forEach((b) => {
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      keyDown(b.dataset.k);
    };
    b.onpointerup = b.onpointercancel = () => keyUp(b.dataset.k);
  });
  function collide(dt) {
    for (const a of ["y", "x", "z"]) {
      let before = player[a];
      player[a] += velocity[a] * dt;
      for (const b of world.solids)
        if (b.containsPoint(player)) {
          player[a] = before;
          velocity[a] = 0;
          break;
        }
    }
    if (stage === 0) {
      player.x = clamp(player.x, -3.5, -1.27);
      player.z = clamp(player.z, -1.51, 1.66);
      player.y = terrain(player.x, player.z) + 0.134;
      onFloor = true;
      return;
    }
    let floor = 0.102;
    if (Math.abs(player.x + 2.42) < 1.34 && Math.abs(player.z + 0.44) < 2.31)
      floor = Math.max(1.07, terrain(player.x, player.z) + 0.094);
    for (let b of world.solids) {
      if (
        player.x > b.min.x - 0.05 &&
        player.x < b.max.x + 0.05 &&
        player.z > b.min.z - 0.05 &&
        player.z < b.max.z + 0.05 &&
        player.y > b.max.y - 0.055
      )
        floor = Math.max(floor, b.max.y + 0.078);
    }
    player.clamp(new V(-3.81, floor, -3.17), new V(3.8, 4.22, 3.04));
    onFloor = player.y <= floor + 0.003;
    if (onFloor && velocity.y < 0) velocity.y = 0;
  }
  function move(dt) {
    const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
    const right = axis("KeyD", "KeyA") + stick.x / 39,
      fwd = axis("KeyW", "KeyS") - stick.y / 39,
      up =
        Number(keys.has("Space")) -
        Number(keys.has("ShiftLeft") || keys.has("ShiftRight"));
    const turn = axis("ArrowRight", "ArrowLeft"),
      tilt = axis("ArrowUp", "ArrowDown");
    if (turn || tilt) focus = null;
    yaw += turn * dt * 1.76;
    pitch += tilt * dt * 1.48;
    if (focus) {
      let d = focus.at.clone().sub(player),
        a = Math.atan2(d.x, -d.z) - yaw,
        b = Math.atan2(d.y, Math.hypot(d.x, d.z)) - pitch;
      let rate = 1 - Math.exp(-dt * (reduce() ? 15 : 5));
      yaw += Math.atan2(Math.sin(a), Math.cos(a)) * rate;
      pitch += b * rate;
      if (Math.abs(b) + Math.abs(Math.sin(a)) < 0.018) focus = null;
    }
    pitch = clamp(pitch, -1.48, 1.48);
    let f = new V(
        Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        -Math.cos(yaw) * Math.cos(pitch),
      ),
      side = new V(Math.cos(yaw), 0, Math.sin(yaw));
    if (stage === 0) {
      f.y = 0;
      f.normalize();
    }
    const best = entering ? null : nearest();
    let brake = false;
    if (best && stage > 0 && $("assist").checked && fwd > 0.1 && !up) {
      const dest = best.at.clone().sub(player).normalize();
      const alignment = f.dot(dest);
      // Holding forward at the window used to slide Emil along the wall and
      // past the exit. Let a turn, strafe, climb or retreat break the hover.
      brake =
        best.k === "window" &&
        goalDist(best) <= best.radius &&
        alignment > 0 &&
        Math.abs(right) < 0.35;
      if (alignment > 0.79 && goalDist(best) > 0.35)
        f.lerp(dest, 0.76).normalize();
    }
    let desired = f.multiplyScalar(fwd).addScaledVector(side, right);
    if (brake) {
      desired.setScalar(0);
      velocity.setScalar(0);
    }
    if (stage > 0) desired.y += up;
    desired.clampLength(0, 1).multiplyScalar(stage === 0 ? 0.51 : 1.34);
    // The draft as the door swings open pushes Emil clear of Mother's path.
    if (
      entering &&
      t - stageTime < 1.7 &&
      player.z > 1.38 &&
      player.x > -1.24 &&
      player.x < 0.74
    ) {
      desired.z = Math.min(desired.z, -Math.min(1.32, (player.z - 1.38) * 4));
      if (player.y < 1.52)
        desired.y = Math.max(desired.y, (1.52 - player.y) * 2.2);
    }
    if (stuck > t) desired.multiplyScalar(0.13);
    const fanDist = Math.hypot(player.x - 0.05, player.z - 0.2);
    if (fanDist < 1.95 && player.y > 2.65 && player.y < 3.47)
      desired.y -= (player.y - 2.65) * 0.83;
    velocity.lerp(desired, 1 - Math.exp(-dt * (stage === 0 ? 12 : 6)));
    collide(dt);
    if (stage > 0 && stuck < t - 1) {
      if (fanDist < 1.83 && Math.abs(player.y - 3.57) < 0.12) {
        velocity.y = -3.8;
        stuck = t + 0.45;
        damage = 1;
        audio.play("swat", 0.69);
        tip("Stay below the fan");
      }
      const webR = Math.hypot(player.x - 1.85, player.y - 2.31);
      if (webR < 0.88 && Math.abs(player.z + 2.13) < 0.11) {
        player.z = -1.91;
        velocity.z = 2.95;
        damage = 0.86;
        stuck = t + 0.73;
        audio.play("swat", 0.38, 0, 1.4);
        tip("Silk   ·   Go wide around the web", 5);
      }
    }
    camera.position.copy(player);
    if (!reduce())
      camera.position.y +=
        0.008 *
        Math.sin(t * (onFloor ? 14 : 4.9)) *
        Math.min(1, velocity.length() + 0.1);
    camera.rotation.set(
      pitch,
      yaw * -1,
      reduce() ? 0 : -0.042 * right + 0.036 * damage * Math.sin(t * 32),
      "YXZ",
    );
    camera.updateMatrixWorld();
  }
  function markers() {
    near = null;
    if (entering) {
      $("recall").hidden = true;
      return;
    }
    $("recall").hidden = stage < 2 || stage === 6 || reflecting || outcome >= 0;
    $("recall").textContent =
      (found.size === 3 ? "✦  " : pointer ? "Seek  " : "R   ·   Seek  ") +
      "Memories   " +
      found.size +
      " / 3";
    const placed = [];
    for (const g of targets) g.el.hidden = !!seeking;
    for (const g of seeking ? [seeking] : targets) {
      const d = goalDist(g);
      if (d <= g.radius && (!near || d < goalDist(near))) near = g;
      const v = g.at.clone().project(camera),
        rel = g.at.clone().applyMatrix4(camera.matrixWorldInverse);
      let x = v.x,
        y = v.y;
      if (rel.z > -0.03) {
        x = rel.x > 0 ? 3 : -3;
        y = clamp(rel.y, -0.6, 0.6);
      }
      const factor = Math.max(
        1,
        Math.abs(x) / (innerWidth < 580 ? 0.66 : 0.78),
        Math.abs(y) / 0.57,
      );
      x /= factor;
      y /= factor;
      if (d > g.radius) {
        const gap = Math.min(0.46, 142 / innerHeight);
        for (const dy of [0, 1, -1, 2, -2]) {
          const trial = y + dy * gap;
          if (
            Math.abs(trial) <= 0.68 &&
            placed.every(
              ([a, b]) =>
                Math.abs(x - a) * innerWidth > 240 ||
                Math.abs(trial - b) >= gap - 0.001,
            )
          ) {
            y = trial;
            break;
          }
        }
        placed.push([x, y]);
      }
      g.el.style.left = 50 + 50 * x + "%";
      g.el.style.top = 50 - 50 * y + "%";
      g.el.lastChild.textContent =
        (rel.z > 0 && x < 0 ? "‹  " : "") +
        g.name +
        (rel.z > 0 && x > 0 ? "  ›" : "");
      g.el.hidden = d <= g.radius;
    }
    if (press && near !== press.target) press = null;
    let cue = "";
    if (near) {
      cue = "E   ·   " + near.action;
      if (near.k === "pulse") {
        cue = "Hold E   ·   Drink from her wrist";
        if (press) {
          cue +=
            "   " + Math.min(100, Math.floor((t - press.start) * 60)) + "%";
          if (t - press.start >= 1.67) finish(1);
        }
      }
      if (near?.k === "knock")
        cue =
          "E   ·   " +
          (knocks === 2
            ? press && t - press.start > 0.54
              ? "Release"
              : "Hold for the long knock"
            : "Tap for a short knock") +
          "    " +
          ["○ ○ ─", "● ○ ─", "● ● ─"][knocks];
    }
    $("cue").textContent = outcome < 0 ? cue : "";
    // Once past the web, the exit prompt takes precedence over hazard tips.
    if (near?.k === "window") {
      tipUntil = t;
      $("hint").textContent = "";
    } else if (t > tipUntil)
      $("hint").textContent =
        outcome >= 0
          ? ""
          : pointer
            ? ""
            : "Q  Focus     ·     E  Interact     ·     Esc  Pause";
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (!isPlaying()) return;
    const elapsed = (now - clock) / 1000,
      dt = Math.min(elapsed, 0.065);
    clock = now;
    t += Math.max(dt, Math.min(0.35, elapsed));
    damage = Math.max(0, damage - dt * 1.27);
    if (outcome < 0) move(dt);
    if (reflecting && !queue.length && t >= voiceUntil) setStage(stage + 1);
    if (entering) {
      const age = t - stageTime;
      if (!latched && age >= 3.06) {
        latched = true;
        audio.play("knock", 0.49, 0.06, 0.76, false, 2100);
      }
      if (age >= 3.8 || reduce()) {
        entering = false;
        $("goal").textContent = stages[5][1];
        $("task").textContent = stages[5][2];
        if ($("assist").checked) focus = targets[0];
      }
    }
    if (stage === 6) {
      if (!queue.includes("e5")) {
        $("goal").textContent = queue.includes("e6")
          ? "She didn’t recognize you."
          : queue.includes("m4")
            ? "A pulse beneath the skin"
            : "The words slip away";
        $("task").textContent = "";
      }
      if (
        (voiceUntil < t + 0.5 && queue[0] === "m3") ||
        (!queue.includes("m3") && swat === 0 && t - stageTime > 1)
      ) {
        if (!swat) {
          swat = t + 0.04;
          audio.play("swat", 0.83);
        }
      }
      if (swat && swat > 0 && t - swat > 0.6) {
        if (player.distanceTo(new V(1.14, 1.65, 1.73)) < 1.07) {
          velocity.z = -5;
          velocity.y = 1.34;
          damage = 1;
          tip("She nearly caught you", 3);
        } else tip("You dodged her hand", 3);
        swat = -swat;
      }
      if (swat < 0 && !queue.includes("e5") && !queue.includes("e6"))
        setStage(7);
    }
    if (outcome === 0 && t - signalAt >= [0.94, 1.32, 1.86][answerIndex]) {
      audio.play(
        "knock",
        0.53,
        -0.14,
        answerIndex === 2 ? 0.66 : 1.13,
        false,
        2400,
      );
      answerIndex++;
    }
    updateSpeech();
    if (outcome >= 0 && !queue.length && !Number.isFinite(finishAt))
      finishAt = voiceUntil + 1.3;
    if (t > finishAt) {
      end(outcome, ...endings[outcome]);
      return;
    }
    const phase = swat ? t - Math.abs(swat) : -1;
    world.update(t, stage, phase, reduce(), t - signalAt, audio.speechLevel());
    if (stage >= 5) {
      const originalZ = player.z;
      world.keepClear(player);
      if (player.z < originalZ) {
        camera.position.z = player.z;
        camera.updateMatrixWorld();
        velocity.z = Math.min(0, velocity.z);
      }
    }
    if (outcome < 0) markers();
    const feeding = T.MathUtils.smoothstep(t - feedAt, 0, 2);
    const forgotten = T.MathUtils.smoothstep(t - feedAt, 0.5, 4.6);
    if (outcome === 1) {
      if (!reduce()) {
        const speed = 1 - Math.exp(-dt * 3.5);
        camera.position.lerp(new V(1.4, 1.706, 2.132), speed);
        const view = new T.Matrix4().lookAt(
          camera.position,
          new V(1.308, 1.503, 2.374),
          camera.up,
        );
        camera.quaternion.slerp(
          new T.Quaternion().setFromRotationMatrix(view),
          speed,
        );
      }
      $("goal").textContent =
        forgotten > 0.7 ? "The hunger is gone" : "You drink from her wrist";
    }
    loss = T.MathUtils.damp(
      loss,
      [0, 0.08, 0.17, 0.24, 0.32, 0.42, 0.65, 0.87][stage] *
        (1 - found.size * 0.19),
      1,
      dt,
    );
    $("bar").firstChild.style.width = 100 * (1 - loss) * (1 - forgotten) + "%";
    $("sense").textContent =
      stage >= 7 && outcome !== 1 ? "Memory" : "Humanity";
    const flight = Math.min(1, velocity.length());
    const proximity = clamp(
      1 - player.distanceTo(new V(1.303, 1.52, 2.418)) / 4,
      0,
      1,
    );
    audio.loop(
      "wing",
      stage === 0 || onFloor || outcome >= 0 ? 0 : 0.019 + flight * 0.038,
      0.47 + 0.27 * flight + 0.012 * Math.sin(13 * t),
      0.05,
      4200,
    );
    audio.loop("dawn", 0.091, 1, 0, 18000 - 16000 * loss);
    audio.loop(
      "score",
      ($("music").value / 100) * (t < voiceUntil ? 0.53 : 0.81),
      1,
    );
    audio.loop(
      "alarm",
      stage === 1 && !reflecting ? 0.067 : 0,
      0.91,
      clamp((-player.x - 0.5) * 0.26, -0.8, 0.8),
      3600,
    );
    audio.loop(
      "heart",
      stage >= 5
        ? (0.125 + proximity * 0.49 + 0.18 * feeding) * (1 - forgotten)
        : 0,
      1 + proximity * 0.46,
    );
    let blink = Math.max(0, 1 - t / 1.25, 1 - (finishAt - t) / 1.7);
    draw(
      t,
      loss + (1 - loss) * forgotten,
      damage +
        (reduce()
          ? 0
          : feeding * (1 - forgotten) * (0.21 + 0.09 * Math.sin(10 * t))),
      blink,
      stage === 0 ? -1 : onFloor ? flight : 0,
      reduce(),
    );
  }
  requestAnimationFrame(frame);
  if (import.meta.env.DEV)
    window.rehearse = {
      seek() {
        queue = [];
        voiceUntil = t;
        setStage(2);
        queue = [];
      },
      choice() {
        queue = [];
        voiceUntil = t;
        setStage(7);
      },
      get state() {
        return {
          stage,
          near: near?.k,
          t,
          p: player.toArray(),
          outcome,
          voiceUntil,
          queue,
          draws: renderer.info.render.calls,
        };
      },
      go(k) {
        const [_, x, y, z] = objects[k];
        player.set(
          x + (x > 2 ? -0.48 : 0),
          y,
          z + (z > 2 ? -0.52 : z < -1 ? 0.44 : 0),
        );
        velocity.setScalar(0);
        focus = seeking || targets.find((o) => o.k === k);
      },
    };
  return { start, resetKeys };
}
