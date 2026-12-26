import { mother } from "./mother";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import * as T from "three";
import meshUrl from "./hand.bin?url";
import digits from "./hand.json";

const V = T.Vector3,
  from = (a) => new V(...a),
  smooth = T.MathUtils.smoothstep;

// Bind the continuous surface to the forearm, wrist, and three joints per digit.
function bindSurface(buffer) {
  const [count, faces] = new Uint32Array(buffer, 0, 2);
  const xyz = new Int16Array(buffer, 8, count * 3),
    indices = new Uint16Array(buffer, 8 + count * 6, faces * 3);
  const bytes = new Uint8Array(buffer, 8 + (count + faces) * 6);
  const geo = new T.BufferGeometry(),
    col = new T.Color();
  const pos = Float32Array.from(xyz, (v) => v / 30000),
    colors = new Float32Array(count * 3);
  const ids = new Uint16Array(count * 4),
    weights = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    let j = i * 3,
      x = pos[j],
      y = pos[j + 1];
    col
      .setRGB(
        bytes[j] / 255,
        bytes[j + 1] / 255,
        bytes[j + 2] / 255,
        T.SRGBColorSpace,
      )
      .toArray(colors, j);
    let a = 0,
      b = 1,
      f = smooth(y, -0.105, 0.09);
    if (y > 0.08) {
      let d = 4;
      if (x > -0.184 - 0.077 * smooth(y, 0.17, 0.44) || y > 0.59) {
        d = 0;
        for (let k = 1; k < 4; k++) {
          const axis = (m) => {
            const p = digits[m],
              base = p.joints[0];
            return (
              base[0] + (p.tip[0] - base[0]) * smooth(y, base[1], p.tip[1])
            );
          };
          if (x > (axis(k) + axis(k - 1)) * 0.5) d = k;
        }
      }
      const js = digits[d].joints;
      for (let k = 0; k < 3; k++) {
        const size = k === 0 ? 0.068 : 0.035;
        if (y < js[k][1] - size) break;
        b = 2 + d * 3 + k;
        a = k === 0 ? 1 : b - 1;
        f = smooth(y, js[k][1] - size, js[k][1] + size);
        if (d === 4 && k === 0) f *= smooth(-x, 0.115, 0.216);
      }
    }
    ids[4 * i] = a;
    ids[4 * i + 1] = b;
    weights[4 * i] = 1 - f;
    weights[4 * i + 1] = f;
  }
  geo.setIndex(new T.BufferAttribute(indices, 1));
  for (let [key, data, size] of [
    ["position", pos, 3],
    ["color", colors, 3],
    ["skinIndex", ids, 4],
    ["skinWeight", weights, 4],
  ])
    geo.setAttribute(key, new T.BufferAttribute(data, size));
  geo.computeVertexNormals();
  return geo;
}
function detail(parent, geo, mat, x = 0, y = 0, z = 0) {
  const obj = new T.Mesh(geo, mat);
  obj.position.set(x, y, z);
  parent.add(obj);
  obj.receiveShadow = true;
  return obj;
}
// Curved nail plate fitted to the distal phalanx, with a narrow ivory free edge.
function nail(tip, digit, i) {
  const thumb = i === 4,
    r = digit.radius;
  const p = from(digit.nail),
    axis = from(digit.tip).sub(p).normalize();
  const side = new V(1, 0, thumb ? -0.46 : 0);
  side.addScaledVector(axis, -side.dot(axis)).normalize();
  const front = new V().crossVectors(axis, side);
  const patch = new T.PlaneGeometry(1, 1, 18, 20);
  const a = patch.attributes.position,
    colors = [];
  for (let k = 0; k < a.count; k++) {
    let u = a.getX(k) * 2,
      v = a.getY(k) * 2;
    let x = u * (0.53 - 0.14 * v ** 4),
      y = v * 0.785 + 0.06 - 0.15 * u * u * v;
    let h = (thumb ? 0.812 : 0.754) - 0.235 * u * u - 0.087 * v * v;
    a.setXYZ(k, x * r, y * r, -h * r);
    const color = new T.Color(0xc17c6f).lerp(
      new T.Color(0xf2ccac),
      smooth(v, 0.69, 0.86) * 0.82 +
        0.4 * smooth(-v - u * u * 0.51, 0.48, 0.88),
    );
    colors.push(...color.toArray());
  }
  patch.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  patch.computeVertexNormals();
  const nail = detail(
    tip,
    patch,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.36,
      side: T.DoubleSide,
    }),
  );
  nail.position.copy(p).sub(from(digit.joints[2]));
  nail.quaternion.setFromRotationMatrix(
    new T.Matrix4().makeBasis(side, axis, front.clone().negate()),
  );
}
export async function motherHand(sheet, brass) {
  const buffer = await (await fetch(meshUrl)).arrayBuffer();
  const arm = new T.Group();
  const skin = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.6,
  });
  // Microtexture in rest-space avoids stretching the pores when fingers flex.
  skin.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 rest;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nrest=position;",
      );
    shader.fragmentShader =
      "varying vec3 rest;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
  float pore = fract(sin(dot(floor(rest*880.), vec3(10.13,83.71,17.9)))*1568.1);
  diffuseColor.rgb *= .94+.12*pore;`,
      );
  };
  const mesh = new T.SkinnedMesh(bindSurface(buffer), skin);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  arm.add(mesh);
  const fore = new T.Bone(),
    wrist = new T.Bone();
  mesh.add(fore);
  fore.add(wrist);
  const bones = [fore, wrist];
  const joints = digits.map((digit, i) => {
    let parent = wrist;
    const chain = digit.joints.map((p, k) => {
      const bone = new T.Bone();
      parent.add(bone);
      bones.push(bone);
      bone.position.fromArray(p);
      if (k) bone.position.sub(from(digit.joints[k - 1]));
      parent = bone;
      return bone;
    });
    nail(chain[2], digit, i);
    if (i === 2) {
      const mount = new T.Group();
      chain[0].add(mount);
      const line = from(digit.joints[1]).sub(from(digit.joints[0]));
      mount.position.copy(line).multiplyScalar(0.365);
      mount.quaternion.setFromUnitVectors(new V(0, 0, 1), line.normalize());
      const gold = brass.clone();
      gold.color.set(0xf0bd68);
      gold.roughness = 0.23;
      detail(mount, new T.TorusGeometry(0.047, 0.006, 12, 54), gold);
      detail(
        mount,
        new T.TorusGeometry(0.047, 0.003, 10, 54),
        gold,
        0,
        0,
        0.006,
      );
    }
    return chain;
  });
  mesh.bind(new T.Skeleton(bones));
  const coat = new T.MeshStandardMaterial({ color: 0x2a1c1b, roughness: 0.84 });
  function cuff(y, h, r1, r2, mat, fabric = false) {
    const geo = new T.CylinderGeometry(r1, r2, h, 80, 12);
    if (fabric) {
      const a = geo.attributes.position;
      for (let k = 0; k < a.count; k++) {
        let x = a.getX(k),
          z = a.getZ(k),
          v = a.getY(k),
          theta = Math.atan2(z, x);
        let s =
          1 +
          0.036 * Math.sin(theta * 15 + v * 2) +
          0.023 * Math.sin(theta * 9 - v * 4);
        a.setXYZ(k, x * s, v, z * s);
      }
      geo.computeVertexNormals();
    }
    return detail(arm, geo, mat, 0, y, 0);
  }
  cuff(-0.868, 1.025, 0.174, 0.262, coat, true);
  cuff(-0.306, 0.157, 0.165, 0.193, sheet);
  cuff(-0.234, 0.012, 0.168, 0.168, sheet);
  cuff(-0.38, 0.015, 0.194, 0.194, brass);
  for (let i = 0; i < 3; i++)
    detail(
      arm,
      new T.SphereGeometry(0.015, 12, 8),
      brass,
      -0.046,
      -0.44 - i * 0.068,
      -0.18 - i * 0.005,
    );
  const figure = new T.Group();
  const other = clone(arm);
  const otherBones = other.getObjectByProperty("isSkinnedMesh", true).skeleton
    .bones;
  otherBones[1].rotation.x = 0.02;
  otherBones.slice(2).forEach((b, i) => {
    b.rotation.x = i % 3 === 1 ? 0.23 : 0.14;
  });
  const scale = 0.386;
  // Keep the sleeve long enough to cover the forearm at the smaller hand scale.
  for (const hand of [arm, other]) {
    const sleeve = hand.children[1];
    sleeve.scale.set(1.21, 1.35, 1.21);
    sleeve.position.y -= 0.175;
  }
  arm.scale.set(-scale, scale, scale);
  other.scale.setScalar(scale);
  figure.add(arm, other);
  const { body, step, head } = mother(figure, coat, brass, sheet);
  const warmth = new T.PointLight(0xff6545, 0, 0.64);
  warmth.position.set(-0.17, 0, -0.34);
  arm.add(warmth);
  const upperLength = 0.591,
    foreLength = 1.7 * scale;
  const up = new V(0, 1, 0);
  function sleeve(hand) {
    const upper = detail(
      figure,
      new T.CylinderGeometry(0.142, 0.128, upperLength, 40),
      coat,
    );
    const seam = detail(figure, new T.SphereGeometry(0.135, 32, 24), coat);
    const puff = detail(figure, new T.SphereGeometry(0.164, 32, 24), coat);
    puff.scale.y = 1.16;
    const elbow = new V(),
      axis = new V(),
      lateral = new V(),
      basis = new T.Matrix4();
    function reach(shoulder, bend, palm) {
      axis.subVectors(hand.position, shoulder);
      const length = axis.length();
      const distance = Math.min(length, upperLength + foreLength - 0.001);
      axis.normalize();
      if (length > distance)
        hand.position.copy(shoulder).addScaledVector(axis, distance);
      const offset =
        (distance * distance + upperLength ** 2 - foreLength ** 2) /
        (2 * distance);
      bend.addScaledVector(axis, -axis.dot(bend)).normalize();
      elbow
        .copy(shoulder)
        .addScaledVector(axis, offset)
        .addScaledVector(
          bend,
          Math.sqrt(Math.max(0, upperLength ** 2 - offset ** 2)),
        );
      seam.position.copy(elbow);
      puff.position.copy(shoulder);
      upper.position.lerpVectors(shoulder, elbow, 0.5);
      upper.quaternion.setFromUnitVectors(
        up,
        axis.subVectors(shoulder, elbow).normalize(),
      );
      axis.subVectors(hand.position, elbow).normalize();
      lateral.crossVectors(axis, palm).normalize();
      palm.crossVectors(lateral, axis);
      hand.quaternion.setFromRotationMatrix(
        basis.makeBasis(lateral, axis, palm),
      );
    }
    return { reach, upper };
  }
  const left = sleeve(arm),
    right = sleeve(other);
  const bend = new V(),
    palm = new V(),
    desired = new T.Quaternion(),
    handFrame = new T.Matrix4();
  const restAxis = new V(0.54, -0.075, -0.838).normalize(),
    across = new V().crossVectors(restAxis, new V(0, -1, 0)).normalize();
  const rest = new T.Quaternion().setFromRotationMatrix(
    handFrame.makeBasis(
      across,
      restAxis,
      new V().crossVectors(across, restAxis),
    ),
  );
  // Reflection is on the forearm group. Reverse the two reflected rotation axes for the wrist.
  function settleWrist(amount) {
    desired.copy(arm.quaternion).invert().multiply(rest);
    desired.y *= -1;
    desired.z *= -1;
    wrist.quaternion.slerp(desired, amount);
  }
  let enter = null;
  function pose(t, stage, phase, reduce, signalTime = -1, speech = 0) {
    figure.visible = stage >= 5;
    if (!figure.visible) {
      enter = null;
      return 0;
    }
    enter ??= stage === 5 && !reduce ? t : t - 5;
    const age = reduce || stage !== 5 ? 5 : t - enter;
    const opening = smooth(age, 0, 0.83) * (1 - smooth(age, 2.19, 3.09));
    const progress = smooth(age, 0.54, 2.38);
    const walk = Math.sin(progress * Math.PI);
    const approach = smooth(age, 2.05, 3.16);
    const plant = smooth(age, 3.05, 3.82);
    const signal = smooth(signalTime, 0, 0.78);
    const anticipation =
      smooth(phase, 0, 0.24) * (1 - smooth(phase, 0.24, 0.46));
    const strike = smooth(phase, 0.235, 0.61) * (1 - smooth(phase, 0.62, 1.48));
    const move = reduce ? strike * 0.53 : strike;
    const lift =
      smooth(phase, 0.005, 0.3) *
      (1 - smooth(phase, 0.85, 1.53)) *
      (reduce ? 0.42 : 1);
    const breath = reduce ? 0 : Math.sin(t * 1.64) * 0.005;
    const [a, b] = step(
      reduce ? 0 : t,
      progress,
      walk,
      move,
      breath,
      signal,
      speech,
    );
    // Keep the hands in front of the skirt until both shoulders pass the jamb.
    arm.position
      .set(a.x + 0.118, a.y - 1.174 + 0.044 * walk, a.z - 0.29 + 0.11 * walk)
      .lerp(
        new V(
          1.308 - 0.18 * move + 0.064 * anticipation,
          1.479 + 0.362 * (1 - plant) + 0.269 * lift - 0.15 * move,
          2.408 - 0.65 * move - 0.22 * (1 - plant),
        ),
        approach,
      );
    left.reach(
      a,
      bend.set(-0.035 - 0.45 * approach, -1, 0.45),
      palm.set(-1 + 1.2 * approach, -approach, 0.24 * (1 - approach)),
    );
    wrist.rotation.set(0.126 + 0.17 * move, -0.09, 0.035 - 0.21 * move);
    settleWrist(approach * (1 - lift));
    other.position.set(b.x - 0.162, b.y - 1.16, b.z - 0.267 - 0.094 * walk);
    const closing = smooth(age, 2.12, 2.7) * (1 - smooth(age, 3.02, 3.86));
    const answer =
      smooth(signalTime, 0.7, 0.94) -
      smooth(signalTime, 0.955, 1.11) +
      smooth(signalTime, 1.12, 1.32) -
      smooth(signalTime, 1.335, 1.51) +
      smooth(signalTime, 1.54, 1.86);
    other.position
      .lerp(new V(0.185, 1.45, 3.002), closing)
      .lerp(new V(-0.619, 1.68, 2.832 + 0.097 * answer), signal);
    right.reach(
      b,
      bend.set(-0.6, -0.6, 0.56 - 1.2 * signal),
      palm.set(1, -0.15, 0.12),
    );
    if (signal > 0) {
      const direction = new V(-0.65, -0.34, 0.68).normalize();
      const cross = new V()
        .crossVectors(direction, new V(0.63, 0, 0.78))
        .normalize();
      desired.setFromRotationMatrix(
        handFrame.makeBasis(
          cross,
          direction,
          new V().crossVectors(cross, direction),
        ),
      );
      desired.premultiply(other.quaternion.clone().invert());
      otherBones[1].quaternion.slerp(desired, signal);
    } else otherBones[1].rotation.set(0.02, 0, 0);
    joints.forEach(([base, mid, end], i) => {
      const curl =
        (0.16 * (1 - plant) +
          0.08 +
          0.063 * anticipation +
          0.017 * Math.sin(t * 1.85 + i * 0.57) * !reduce) *
        (i === 4 ? 0.28 : 0.68 + 0.083 * i);
      base.rotation.x = curl - 0.048 * move;
      base.rotation.z = (1.4 - i) * 0.05 * move;
      mid.rotation.x = curl * 1.48 + 0.15 * plant - 0.33 * lift;
      end.rotation.x = curl * 0.81 + 0.12 * plant - 0.19 * lift;
    });
    warmth.intensity = stage >= 6 ? 0.039 + 0.018 * Math.sin(t * 6) : 0;
    return opening * 1.565;
  }
  // Keep the eye outside the moving hand, including when the player hovers
  // very close to a fingertip. Samples are attached to the same rig as the skin.
  const pads = [];
  function pad(bone, x, y, z, r) {
    pads.push([bone, new V(x, y, z), r * scale]);
    pads.push([otherBones[bones.indexOf(bone)], new V(x, y, z), r * scale]);
  }
  for (let i = 0; i < 12; i++)
    pad(fore, 0, -i * 0.15, 0, i < 2 ? 0.18 : 0.21 + 0.008 * i);
  for (let x of [-0.093, 0.064])
    for (let y of [0.12, 0.23, 0.35]) pad(wrist, x, y, 0, 0.161);
  for (let [i, chain] of joints.entries()) {
    for (let k = 0; k < 3; k++) {
      const next =
        k === 2
          ? from(digits[i].tip).sub(from(digits[i].joints[2]))
          : chain[k + 1].position;
      for (let frac of [0, 0.5, 1])
        pad(
          chain[k],
          ...next.clone().multiplyScalar(frac).toArray(),
          k === 0 ? 0.105 : 0.087,
        );
    }
  }
  for (const s of [left, right])
    for (let i = -2; i <= 2; i++)
      pads.push([s.upper, new V(0, 0.148 * i, 0), 0.195]);
  for (let y = 0.1; y <= 2.23; y += 0.19)
    pads.push([body, new V(0, y, 0), Math.max(0.339, 0.575 - y * 0.149)]);
  pads.push([head, new V(0, 0, 0.04), 0.34]);
  const c = new V();
  function keepClear(player) {
    if (!figure.visible || player.z < 0.64) return;
    figure.updateMatrixWorld(true);
    for (let pass = 0; pass < 2; pass++)
      for (let [bone, p, r] of pads) {
        c.copy(p).applyMatrix4(bone.matrixWorld);
        const d = r * r - (player.x - c.x) ** 2 - (player.y - c.y) ** 2;
        if (d > 0 && player.z > c.z - Math.sqrt(d) && player.z < c.z + r + 0.13)
          player.z = c.z - Math.sqrt(d);
      }
  }
  return {
    arm: figure,
    pose,
    keepClear,
    wristPosition: arm.position,
    hemPosition: body.position,
  };
}
