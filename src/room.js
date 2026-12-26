import { motherHand } from "./hand";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import portrait from "./portrait.png";
import { materials, rnd, paint } from "./art.js";
const V = T.Vector3,
  pi = Math.PI;
export function terrain(x, z) {
  return (
    1.06 +
    0.054 * Math.sin(z * 6 + x * 4) +
    0.036 * Math.sin(14 * x + 3 * Math.sin(4 * z)) +
    0.018 * Math.cos(z * 18 + 2 * Math.sin(x * 8)) +
    0.12 * Math.exp(-((z + 0.5 + x * 0.3) ** 2) * 7)
  );
}
export async function room(scene) {
  const tex = materials(),
    photo = await new T.TextureLoader().loadAsync(portrait);
  photo.colorSpace = T.SRGBColorSpace;
  const root = new T.Group();
  scene.add(root);
  const solids = [],
    material = (color, map, opts = {}) =>
      new T.MeshStandardMaterial({
        color,
        map: map || null,
        roughness: 0.78,
        ...opts,
      });
  const walnut = material(0xb6896b, tex.wood),
    oak = material(0xffddac, tex.wood),
    dark = material(0x77472f, tex.wood),
    paper = material(0xffffff, tex.wall),
    brass = material(0xd0a052, null, { roughness: 0.33, metalness: 0.38 }),
    ink = material(0x221913),
    sheet = material(0xfff5ec, tex.cloth),
    red = material(0xa44432, tex.cloth);
  const mats = {},
    cube = new T.BoxGeometry(),
    sphere = new T.SphereGeometry(1, 24, 16),
    flat = new T.PlaneGeometry();
  function add(geo, mat, x, y, z, parent = root) {
    let m = typeof mat === "number" ? (mats[mat] ??= material(mat)) : mat;
    let o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  function group(x, y, z, parent = root) {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  function box(x, y, z, w, h, d, m, p = root, r = 0) {
    let o = add(
      r ? new RoundedBoxGeometry(w, h, d, 3, r) : cube,
      m,
      x,
      y,
      z,
      p,
    );
    if (!r) o.scale.set(w, h, d);
    return o;
  }
  function orb(x, y, z, w, h, d, m, p) {
    let o = add(sphere, m, x, y, z, p);
    o.scale.set(w, h, d);
    return o;
  }
  function cyl(x, y, z, r, h, m, p, b = r) {
    return add(new T.CylinderGeometry(r, b, h, 40), m, x, y, z, p);
  }
  function tor(x, y, z, r, t, m, p) {
    return add(new T.TorusGeometry(r, t, 10, 52), m, x, y, z, p);
  }
  function plane(x, y, z, w, h, m, p) {
    let o = add(flat, m, x, y, z, p);
    o.scale.set(w, h, 1);
    o.castShadow = false;
    return o;
  }
  function block(x, y, z, w, h, d) {
    solids.push(
      new T.Box3(
        new V(x - w / 2, y - h / 2, z - d / 2),
        new V(x + w / 2, y + h / 2, z + d / 2),
      ),
    );
  }
  const spot = paint((c) => {
    const g = c.createRadialGradient(256, 256, 0, 256, 256, 256);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.55, "#ffffff9a");
    g.addColorStop(1, "#fff0");
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
  });
  function shade(x, y, z, w, d) {
    plane(
      x,
      y,
      z,
      w,
      d,
      new T.MeshBasicMaterial({
        map: spot,
        color: 0x130500,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
      }),
    ).rotation.x = -pi / 2;
  }
  for (let i = 0; i < 31; i++)
    box(
      -3.88 + i * 0.259,
      -0.03,
      0,
      0.257,
      0.06,
      6.85,
      i % 3 ? oak : walnut,
    ).rotation.y = 0;
  plane(0.2, 0.008, 0.35, 3.95, 5.2, material(0xffffff, tex.rug)).rotation.x =
    -pi / 2;
  box(0, 4.49, 0, 8.12, 0.12, 6.9, 0xb8a47d);
  for (let x of [-3.93, 3.93])
    for (let z of [-3.33, 3.33]) box(x, 2.2, z, 0.2, 4.4, 0.2, dark);
  for (let j = 0; j < 4; j++) {
    let w = j % 2 ? 6.8 : 8;
    let wall = group([0, 4, 0, -4][j], 0, [-3.4, 0, 3.4, 0][j]);
    wall.rotation.y = (-j * pi) / 2;
    // Leave a full-depth opening in the plaster and woodwork behind the door.
    const spans =
      j === 2
        ? [
            [-2.245, 3.51],
            [2.645, 2.71],
          ]
        : [[0, w]];
    if (j === 2) {
      for (const [x, width] of spans)
        box(x, 2.25, -0.055, width, 4.5, 0.11, paper, wall);
      box(0.4, 3.7, -0.055, 1.78, 1.6, 0.11, paper, wall);
    } else if (j) box(0, 2.25, -0.055, w + 0.2, 4.5, 0.11, paper, wall);
    else {
      for (let [x, y, width, height] of [
        [-1.83, 2.25, 4.34, 4.5],
        [3.65, 2.25, 0.7, 4.5],
        [1.82, 0.62, 2.96, 1.24],
        [1.82, 4.23, 2.96, 0.54],
      ])
        box(x, y, -0.055, width, height, 0.11, paper, wall);
    }
    for (const [x, width] of spans)
      box(x, 0.53, 0, width, 1.06, 0.06, walnut, wall);
    for (let i = -w / 2; i < w / 2; i += 0.58)
      if (j !== 2 || i < -0.49 || i > 1.29)
        box(i, 0.5, 0.04, 0.046, 1, 0.04, dark, wall);
    for (let [y, h, d, m] of [
      [0.12, 0.22, 0.14, dark],
      [1, 0.088, 0.13, oak],
      [1.068, 0.03, 0.14, brass],
      [4.32, 0.18, 0.16, dark],
      [4.2, 0.06, 0.1, oak],
      [4.39, 0.08, 0.29, walnut],
    ])
      for (const [x, width] of y > 3 ? [[0, w]] : spans)
        box(x, y, 0.04, width, h, d, m, wall);
  }
  // Recessed window, trim, panes and pleated curtains
  const view = plane(
    1.7,
    2.4,
    -4.9,
    10,
    5.5,
    new T.MeshBasicMaterial({ map: tex.sky, fog: false, toneMapped: false }),
  );
  view.receiveShadow = false;
  for (let x of [0.32, 1.3, 2.3, 3.32])
    box(x, 2.57, -3.36, 0.083, 2.86, 0.18, oak);
  for (let y of [1.22, 2.18, 3.13, 3.96])
    box(1.82, y, -3.36, 3.16, 0.08, 0.18, oak);
  box(1.82, 1.2, -3.22, 3.5, 0.13, 0.46, oak);
  block(1.82, 1.2, -3.22, 3.5, 0.13, 0.46);
  cyl(1.82, 4.1, -3.02, 0.029, 4.1, brass).rotation.z = pi / 2;
  for (let sign of [-1, 1]) {
    const cloth = new T.PlaneGeometry(1, 1, 96, 50),
      p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let u = p.getX(i),
        t = 0.5 - p.getY(i);
      p.setXYZ(
        i,
        1.82 +
          sign *
            (1.43 +
              0.23 * Math.sin(t * pi) +
              u * (1.03 - 0.46 * Math.sin(t * pi))),
        4.08 - t * 3.78 + 0.035 * Math.sin(u * 21) * t,
        -3.03 + 0.105 * Math.sin(u * 44 + t * 0.8) + 0.09 * Math.sin(t * 6 + u),
      );
    }
    cloth.computeVertexNormals();
    add(
      cloth,
      material(0xf8d7ab, tex.cloth, { side: T.DoubleSide, emissive: 0x5a3318 }),
      0,
      0,
      0,
    );
    for (let i = -4; i < 5; i++)
      tor(
        1.82 + sign * 1.43 + i * 0.115,
        4.09,
        -3.02,
        0.067,
        0.011,
        brass,
      ).rotation.y = pi / 2;
  }
  // Turned bedposts and rippling eiderdown
  let bx = -2.42;
  shade(bx, 0.015, -0.38, 4.55, 6.15);
  box(bx, 0.58, -0.44, 2.56, 0.31, 4.6, dark);
  box(bx, 0.74, -0.44, 2.48, 0.32, 4.54, sheet, root, 0.14);
  block(bx, 0.48, -0.44, 2.5, 0.96, 4.56);
  for (let [z, h] of [
    [-2.8, 2.02],
    [1.88, 1.14],
  ]) {
    for (let x of [bx - 1.27, bx + 1.27]) {
      cyl(x, h / 2, z, 0.064, h, walnut, root, 0.097);
      orb(x, h + 0.05, z, 0.11, 0.13, 0.11, oak);
      for (let y of [h - 0.08, h - 0.14, 0.21, 0.56])
        cyl(x, y, z, 0.103, 0.046, brass);
      block(x, h / 2, z, 0.16, h + 0.2, 0.16);
    }
    box(bx, h - 0.13, z, 2.52, 0.13, 0.16, walnut);
    for (let i = -7; i <= 7; i++)
      cyl(bx + i * 0.154, h / 2 + 0.25, z, 0.035, h - 0.5, oak);
    if (z < 0) block(bx, 1, z, 2.55, 2, 0.13);
  }
  const blanket = new T.PlaneGeometry(2.73, 3.62, 148, 178),
    pos = blanket.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let u = pos.getX(i),
      z = 0.09 - pos.getY(i),
      x = bx + u;
    pos.setXYZ(
      i,
      x,
      terrain(x, z) -
        0.49 * Math.pow(Math.abs(u) / 1.365, 20) -
        0.19 * Math.pow(Math.abs(z - 0.09) / 1.81, 30),
      z,
    );
  }
  blanket.computeVertexNormals();
  const linen = material(0xe4c6b6, tex.cloth, {
    side: T.DoubleSide,
    bumpMap: tex.cloth,
    bumpScale: 0.015,
  });
  add(blanket, linen, 0, 0, 0);
  box(bx, 1.045, -2.17, 2, 0.32, 0.92, sheet, root, 0.22).rotation.x = 0.19;
  block(bx, 1.1, -2.19, 2, 0.34, 0.9);
  // Nightstand, alarm clock
  function chest(x, z, w, h, d, n = 3) {
    shade(x, 0.018, z, 1.68 * w, 1.9 * d);
    block(x, h / 2, z, w, h, d);
    const g = group(x, 0, z);
    box(0, h / 2, 0, w - 0.1, h - 0.08, d - 0.08, walnut, g);
    for (let y of [0.16, h - 0.1, h - 0.04]) box(0, y, 0, w, 0.07, d, oak, g);
    for (let i = 0; i < n; i++) {
      let height = (h - 0.27) / n,
        y = 0.19 + (i + 0.5) * height;
      box(0, y, d * 0.5, w - 0.17, height - 0.033, 0.075, dark, g);
      box(0, y, d * 0.5 + 0.04, w - 0.27, height - 0.103, 0.025, oak, g);
      for (let dx of [-0.25, 0.25])
        orb(dx * w, y, d * 0.5 + 0.09, 0.05, 0.044, 0.045, brass, g);
    }
    return g;
  }
  chest(-0.46, -2.62, 1.16, 1.06, 1);
  const clock = group(-0.51, 1.49, -2.44);
  clock.rotation.y = -0.35;
  shade(-0.51, 1.063, -2.44, 0.9, 0.52);
  cyl(0, 0, 0, 0.343, 0.22, brass, clock).rotation.x = pi / 2;
  let dial = add(
    new T.CircleGeometry(0.314, 64),
    material(0xffffff, tex.face),
    0,
    0,
    0.114,
    clock,
  );
  tor(0, 0, 0.102, 0.327, 0.026, brass, clock);
  tor(0, 0.375, 0, 0.1, 0.015, brass, clock);
  for (let s of [-1, 1]) {
    cyl(s * 0.19, -0.332, 0, 0.027, 0.219, brass, clock).rotation.z = s * 0.48;
    orb(s * 0.227, 0.313, 0, 0.155, 0.086, 0.133, brass, clock).rotation.z =
      -s * 0.68;
    cyl(s * 0.174, 0.26, 0, 0.019, 0.18, ink, clock).rotation.z = -s * 0.6;
  }
  block(-0.51, 1.49, -2.44, 0.74, 0.8, 0.37);
  function book(x, y, z, w, h, d, color, p = root) {
    const g = group(x, y, z, p);
    for (let a of [-1, 1]) box(0, a * h * 0.47, 0, w, 0.016, d, color, g);
    box(0, 0, 0, w * 0.965, h * 0.88, d * 0.93, 0xd4ba8c, g);
    box(0, 0, d * 0.46, w, h, 0.055, color, g, 0.016);
    for (let k of [-0.42, -0.36, 0.36, 0.42])
      box(w * k, 0, d * 0.49, 0.013, h, 0.015, brass, g);
    return g;
  }
  book(-0.41, 1.12, -2.96, 0.78, 0.12, 0.34, red);
  // Desk and personal effects
  const desk = group(3.29, 1.17, -0.25);
  desk.rotation.y = -pi / 2;
  box(0, -0.08, 0, 3.22, 0.16, 1.36, oak, desk, 0.033);
  block(3.29, 0.59, -0.25, 1.36, 1.18, 3.22);
  block(2.36, 0.793, 0.9, 0.56, 0.254, 0.68);
  for (let s of [-1, 1]) {
    box(s * 1.15, -0.66, 0, 0.68, 1, 1.14, walnut, desk);
    for (let i = 0; i < 3; i++) {
      const pull = s === 1 && i === 0 ? 0.59 : 0;
      box(
        1.15 * s,
        -0.37 - i * 0.29,
        0.58 + pull,
        0.61,
        0.255,
        0.04,
        dark,
        desk,
      );
      orb(
        1.15 * s,
        -0.37 - i * 0.29,
        0.64 + pull,
        0.04,
        0.04,
        0.04,
        brass,
        desk,
      );
    }
  }
  shade(3.24, 0.015, -0.25, 2.6, 5.2);
  const frame = group(-0.44, 0.594, 0, desk);
  frame.rotation.x = -0.09;
  box(0, 0, 0, 0.91, 1.17, 0.085, dark, frame);
  box(0, 0, 0.051, 0.87, 1.13, 0.025, brass, frame);
  box(0, 0, 0.068, 0.81, 1.07, 0.02, 0x3e2715, frame);
  plane(0, 0, 0.082, 0.738, 0.985, material(0xffffff, photo), frame);
  block(3.25, 1.76, -0.69, 0.22, 1.18, 0.92);
  // Old correspondence tucked beneath receipts in the half-open drawer.
  const drawer = group(1.15, -0.473, 0.868, desk);
  box(0, 0, 0, 0.594, 0.035, 0.59, walnut, drawer);
  for (const side of [-1, 1])
    box(side * 0.29, 0.108, 0, 0.025, 0.19, 0.59, oak, drawer);
  for (let i = 0; i < 6; i++) {
    box(
      -0.018,
      0.023 + i * 0.009,
      -0.023,
      0.406,
      0.008,
      0.444,
      i % 2 ? 0xb99666 : 0xd6b981,
      drawer,
    ).rotation.y = Math.sin(i * 3.08) * 0.5;
  }
  const letter = plane(
    0.014,
    0.084,
    0.022,
    0.34,
    0.462,
    material(0xffffff, tex.note),
    drawer,
  );
  letter.rotation.set(-pi / 2, -0.159, 0, "YXZ");
  box(-0.139, 0.09, -0.09, 0.156, 0.01, 0.315, 0xa8875d, drawer).rotation.y =
    0.248;
  box(0.038, 0.096, -0.118, 0.279, 0.011, 0.056, red, drawer).rotation.y =
    -0.11;
  cyl(0.095, 0.107, -0.113, 0.038, 0.012, brass, drawer);
  cyl(1.19, 0.12, 0.05, 0.14, 0.22, ink, desk, 0.17);
  cyl(1.19, 0.25, 0.05, 0.08, 0.06, brass, desk);
  cyl(1.24, 0.53, 0.05, 0.015, 0.66, 0xccac70, desk).rotation.z = -0.23;
  for (let i = 0; i < 3; i++)
    book(
      0.48,
      0.087 + i * 0.16,
      -0.41,
      0.74,
      0.16,
      0.45,
      [0x364740, red, 0x5b281a][i],
      desk,
    ).rotation.y = rnd() * 0.26;
  const lamp = group(-1.18, 0, 0.15, desk);
  cyl(0, 0.052, 0, 0.17, 0.104, brass, lamp, 0.24);
  cyl(0, 0.52, 0, 0.034, 0.96, brass, lamp);
  orb(0, 0.24, 0, 0.104, 0.18, 0.104, brass, lamp);
  const silk = material(0xffddb1, tex.cloth, {
    emissive: 0xff9639,
    emissiveIntensity: 1.2,
    side: T.DoubleSide,
  });
  cyl(0, 1, 0, 0.218, 0.49, silk, lamp, 0.392);
  for (let [y, r] of [
    [0.756, 0.393],
    [1.246, 0.217],
  ])
    tor(0, y, 0, r, 0.016, brass, lamp).rotation.x = pi / 2;
  const glow = new T.PointLight(0xffa74a, 3.6, 3.5);
  glow.position.set(0, 0.75, 0.18);
  lamp.add(glow);
  block(3.14, 1.77, -1.43, 0.45, 1.18, 0.49);
  // Bookshelves and wardrobe
  const shelf = group(-3.68, 0, 2.64);
  shelf.rotation.y = pi / 2;
  box(0, 1.59, -0.22, 1.58, 3.18, 0.24, dark, shelf);
  block(-3.68, 1.6, 2.64, 0.74, 3.2, 1.6);
  for (let x of [-0.74, 0.74]) box(x, 1.55, 0, 0.082, 3.1, 0.64, oak, shelf);
  for (let i = 0; i < 6; i++) {
    box(0, 0.15 + i * 0.6, 0, 1.65, 0.092, 0.68, walnut, shelf);
    for (let j = 0; j < 8 && i < 5; j++) {
      let h = 0.36 + rnd() * 0.14;
      book(
        -0.61 + 0.17 * j,
        0.2 + h / 2 + i * 0.6,
        0.03,
        h,
        0.158,
        0.45,
        [0x48311f, 0x344742, 0x78281c, 0x876033][Math.floor(rnd() * 4)],
        shelf,
      ).rotation.z = pi / 2;
    }
  }
  const dresser = chest(2.38, 2.77, 2.61, 1.43, 1.04, 4);
  dresser.rotation.y = pi;
  // Porcelain cup on saucer and cold tea
  const cup = group(1.886, 1.443, 2.94);
  cyl(0, 0.005, 0, 0.278, 0.032, sheet, cup, 0.23);
  cyl(0, 0.162, 0, 0.173, 0.278, 0xe7cda5, cup, 0.108);
  cyl(0, 0.307, 0, 0.157, 0.005, 0x68260a, cup);
  tor(0, 0.309, 0, 0.167, 0.009, brass, cup).rotation.x = pi / 2;
  tor(0.18, 0.178, 0, 0.089, 0.021, 0xf8e4c1, cup);
  for (let i = 0; i < 4; i++)
    book(
      3,
      1.52 + 0.164 * i,
      2.76,
      0.84,
      0.16,
      0.57,
      [red, ink, 0x79402a, red][i],
    ).rotation.y = -0.25 + i * 0.08;
  // Glass transom and paneled bedroom door
  const door = group(-0.4, 0, 3.31);
  door.rotation.y = pi;
  const hinge = group(0.885, 0, 0, door);
  const leaf = group(-0.885, 0, 0, hinge);
  box(0, 1.46, 0, 1.78, 2.88, 0.1, dark, leaf);
  box(0, 3.1, 0, 2.02, 0.4, 0.1, dark, door);
  box(0, 0.01, -0.07, 1.8, 0.03, 0.4, oak, door);
  for (let i of [-1, 1]) {
    box(i * 0.97, 1.62, -0.025, 0.15, 3.24, 0.4, oak, door);
    for (let [y, h] of [
      [0.72, 1.13],
      [2.09, 1.34],
    ]) {
      box(i * 0.418, y, 0.05, 0.74, h, 0.07, oak, leaf);
      box(i * 0.418, y, 0.08, 0.638, h - 0.12, 0.05, walnut, leaf);
    }
  }
  for (let y of [2.92, 3.21, 3.29])
    box(0, y, 0.127, 2.17, 0.07, 0.19, oak, door);
  const lightMat = new T.MeshBasicMaterial({ color: 0xffd48b });
  box(0, 3.06, 0.065, 1.8, 0.223, 0.019, lightMat, door);
  const underDoor = box(0, 0.036, 0.08, 1.78, 0.047, 0.04, lightMat, leaf);
  box(-0.694, 1.28, 0.146, 0.14, 0.47, 0.067, brass, leaf);
  orb(-0.694, 1.36, 0.234, 0.092, 0.092, 0.115, brass, leaf);
  orb(-0.694, 1.17, 0.183, 0.025, 0.041, 0.006, ink, leaf);

  // A shadowed landing beyond the threshold.
  const plaster = material(0x816550, tex.wall);
  box(0, -0.05, 5.5, 8, 0.1, 4.2, walnut);
  box(0, 4.5, 5.5, 8, 0.14, 4.2, dark);
  box(0, 2.25, 7.5, 8, 4.5, 0.16, plaster);
  box(0, 0.55, 7.4, 8, 1.1, 0.14, dark);
  for (let y of [0.13, 1.08, 4.24]) box(0, y, 7.3, 8, 0.12, 0.16, walnut);
  for (let i of [-1, 1]) box(i * 4, 2.25, 5.5, 0.16, 4.5, 4.2, plaster);
  for (let i = -4; i < 4; i += 0.6)
    box(i, 0.55, 7.31, 0.05, 0.96, 0.05, walnut);
  const hallLight = new T.PointLight(0xffb362, 2.3, 3.5);
  hallLight.position.set(-1.65, 2.7, 6.1);
  root.add(hallLight);
  // Bedside spider and its radial web
  const web = group(1.85, 2.31, -2.13);
  const strands = [];
  const at = (i, r) => [
    Math.cos((i * pi) / 9) * r,
    Math.sin((i * pi) / 9) * r,
    0.02 * Math.sin(i * 1.4),
  ];
  for (let i = 0; i < 18; i++) {
    strands.push(0, 0, 0, ...at(i, 1.16 + rnd() * 0.31));
    for (let r = 0.07; r < 0.92; r += 0.087)
      strands.push(...at(i, r), ...at(i + 1, r + 0.005));
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(strands, 3));
  web.add(
    new T.LineSegments(
      geo,
      new T.LineBasicMaterial({
        color: 0xffeab6,
        transparent: true,
        opacity: 0.44,
      }),
    ),
  );
  const spider = group(0, 0, 0.04, web);
  orb(0, 0.051, 0, 0.048, 0.076, 0.049, ink, spider);
  orb(0, -0.026, 0, 0.04, 0.045, 0.042, ink, spider);
  function limb(a, b, r, m, p) {
    let start = new V(...a),
      end = new V(...b),
      d = end.clone().sub(start),
      mid = start.lerp(end, 0.5),
      o = cyl(mid.x, mid.y, mid.z, r, d.length(), m, p, r * 0.63);
    o.quaternion.setFromUnitVectors(new V(0, 1, 0), d.normalize());
    return o;
  }
  for (let s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const knee = [s * (0.08 + 0.02 * Math.sin(i)), (i - 1.5) * 0.069, 0.06];
      limb([0, 0, 0], knee, 0.009, ink, spider);
      limb(knee, [s * 0.145, (i - 1.5) * 0.133, 0], 0.006, ink, spider);
    }
  // Ceiling fan
  const fan = group(0.05, 3.57, 0.2);
  cyl(0.05, 4, 0.2, 0.05, 0.84, brass);
  cyl(0, 0, 0, 0.235, 0.26, walnut, fan, 0.16);
  orb(0, -0.105, 0, 0.17, 0.112, 0.17, brass, fan);
  for (let i = 0; i < 4; i++) {
    let a = group(0, 0, 0, fan);
    a.rotation.y = (i * pi) / 2;
    box(0.94, 0, 0, 1.62, 0.046, 0.3, oak, a, 0.021).rotation.x = 0.14;
  }
  const {
    arm: hand,
    pose,
    keepClear,
    wristPosition,
    hemPosition,
  } = await motherHand(sheet, brass);
  root.add(hand);
  const contact = plane(
    1.43,
    1.428,
    2.436,
    0.656,
    0.45,
    new T.MeshBasicMaterial({
      map: spot,
      color: 0x1b0904,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  contact.rotation.x = -pi / 2;
  const hemShadow = plane(
    0,
    0.019,
    0,
    1.8,
    1.39,
    new T.MeshBasicMaterial({
      map: spot,
      color: 0x170706,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  hemShadow.rotation.x = -pi / 2;
  // Three memories, each attached to a physical object.
  const stool = group(0.5, 0, -0.39);
  cyl(0, 0.69, 0, 0.45, 0.11, oak, stool);
  for (let a = 0; a < 6; a += 2) {
    let x = 0.28 * Math.cos(a),
      z = 0.28 * Math.sin(a);
    cyl(x, 0.35, z, 0.048, 0.7, walnut, stool, 0.029);
    cyl(x, 0.45, z, 0.059, 0.02, brass, stool);
  }
  shade(0.5, 0.013, -0.39, 1.34, 1.34);
  block(0.5, 0.38, -0.39, 0.83, 0.76, 0.83);
  let train = paint(
    (c, w, h) => {
      c.fillStyle = "#f1d29c";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "#51241a";
      c.lineWidth = 7;
      c.strokeRect(13, 13, w - 26, h - 26);
      c.fillStyle = "#3e2013";
      c.textAlign = "center";
      c.font = "bold 44px Georgia";
      c.fillText("PRAHA   —   WIEN", w / 2, 101);
      c.font = "30px Georgia";
      c.fillText("06.45     ·     III. CLASSE", w / 2, 158);
      c.fillStyle = "#953923";
      c.fillText("№   056273", w / 2, 215);
    },
    512,
    256,
  );
  const ticket = plane(
    0,
    0.749,
    0,
    0.66,
    0.33,
    material(0xffffff, train),
    stool,
  );
  ticket.rotation.order = "YXZ";
  ticket.rotation.x = -pi / 2;
  ticket.rotation.y = -0.42;
  const apple = group(2.3, 1.666, 2.53);
  const peel = material(0xba2113, null, { roughness: 0.29 });
  for (let i = 0; i < 5; i++)
    orb(
      0.066 * Math.cos(i * 1.256),
      0,
      0.066 * Math.sin(i * 1.256),
      0.177,
      0.232,
      0.175,
      peel,
      apple,
    );
  cyl(0.035, 0.236, 0, 0.018, 0.177, dark, apple).rotation.z = -0.36;
  orb(-0.056, 0.279, 0.012, 0.125, 0.022, 0.054, 0x4d6229, apple).rotation.z =
    -0.4;
  shade(2.3, 1.432, 2.53, 0.74, 0.62);
  // A violin in its open case at the foot of the bed.
  const caseG = group(-2.15, 0.16, 2.55);
  caseG.rotation.y = -0.12;
  box(0, 0, 0, 1.99, 0.26, 0.75, walnut, caseG, 0.078);
  box(0, 0.125, 0, 1.91, 0.065, 0.67, red, caseG, 0.03);
  box(0, 0.478, 0.34, 1.98, 0.73, 0.097, dark, caseG, 0.05).rotation.x = 0.2;
  box(0, 0.478, 0.277, 1.88, 0.66, 0.075, red, caseG, 0.03).rotation.x = 0.2;
  for (let a of [-1, 1])
    box(a * 0.66, 0.01, -0.38, 0.103, 0.14, 0.015, brass, caseG);
  let violin = group(0.09, 0.22, 0, caseG);
  orb(0.382, 0.026, 0, 0.32, 0.104, 0.297, oak, violin);
  orb(-0.026, 0.023, 0, 0.253, 0.103, 0.238, oak, violin);
  box(-0.522, 0.032, 0, 0.726, 0.108, 0.09, walnut, violin);
  box(-0.46, 0.099, 0, 0.772, 0.053, 0.094, ink, violin);
  box(0.21, 0.125, 0, 0.024, 0.106, 0.175, 0xe3b56e, violin);
  box(0.509, 0.124, 0, 0.251, 0.033, 0.119, ink, violin);
  orb(-0.879, 0.043, 0, 0.098, 0.087, 0.057, oak, violin);
  for (let i = 0; i < 4; i++) {
    let z = (i - 1.5) * 0.021;
    box(-0.13, 0.15, z, 1.36, 0.005, 0.006, brass, violin).rotation.z = 0.024;
    orb(
      -0.823 + i * 0.054,
      0.03,
      i % 2 ? 0.09 : -0.09,
      0.019,
      0.03,
      0.067,
      ink,
      violin,
    );
  }
  block(-2.15, 0.23, 2.55, 2.08, 0.47, 0.9);
  shade(-2.15, 0.016, 2.55, 3.1, 1.7);
  // Batch repeated objects for a single draw per material
  root.updateMatrixWorld();
  const batches = new Map();
  root.traverse((o) => {
    if (!o.isMesh || (o.geometry !== cube && o.geometry !== sphere)) return;
    for (let a = o; a; a = a.parent)
      if ([fan, hand, spider, clock, hinge].includes(a)) return;
    let k = o.material.uuid + o.geometry.uuid;
    if (!batches.has(k)) batches.set(k, []);
    batches.get(k).push(o);
  });
  for (let group of batches.values())
    if (group.length > 1) {
      const mesh = new T.InstancedMesh(
        group[0].geometry,
        group[0].material,
        group.length,
      );
      group.forEach((o, i) => {
        mesh.setMatrixAt(i, o.matrixWorld);
        o.removeFromParent();
      });
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
    }
  const dust = new T.BufferGeometry(),
    points = [];
  for (let i = 0; i < 1700; i++)
    points.push(rnd() * 8 - 4, rnd() * 4.6 - 0.1, rnd() * 6.8 - 3.4);
  dust.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  let motes = new T.Points(
    dust,
    new T.PointsMaterial({
      map: spot,
      size: 0.012,
      color: 0xffde97,
      transparent: true,
      opacity: 0.63,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  scene.add(motes);
  const sun = new T.DirectionalLight(0xffddab, 5.6);
  sun.position.set(5.9, 5.6, -9);
  sun.target.position.set(-1, 1, 1.5);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -5,
    right: 5,
    bottom: -4,
    top: 4,
    near: 0.1,
    far: 24,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.007;
  sun.shadow.bias = -0.00015;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target, new T.HemisphereLight(0xffe5c5, 0xbd785c, 1.04));
  let fill = new T.PointLight(0xffcd91, 10, 8);
  fill.position.set(1.7, 2.5, -2.8);
  scene.add(fill);
  let bounce = new T.PointLight(0xffba73, 4, 5);
  bounce.position.set(-0.45, 2, 2.24);
  scene.add(bounce);
  scene.background = new T.Color(0xffddae);
  scene.fog = new T.FogExp2(0xefbe82, 0.052);
  hand.visible = false;
  return {
    solids,
    keepClear,
    hand,
    hinge,
    fan,
    spider,
    clock,
    web,
    update(t, stage, swat, reduce, signalTime, speech) {
      motes.position.y = 0.12 * Math.sin(t * 0.28);
      motes.position.x = 0.09 * Math.sin(t * 0.34);
      fan.rotation.y = t * 1.42;
      spider.position.x = 0.48 * Math.sin(t * 0.97);
      spider.position.y = 0.31 * Math.cos(t * 0.58);
      hinge.rotation.y = -pose(t, stage, swat, reduce, signalTime, speech);
      const wrist = wristPosition;
      const hem = hemPosition;
      contact.material.opacity = hand.visible
        ? 0.95 * (1 - T.MathUtils.smoothstep(wrist.y, 1.49, 1.75))
        : 0;
      hemShadow.visible = hand.visible;
      hemShadow.position.set(hem.x, 0.019, hem.z);
      underDoor.visible = hinge.rotation.y > -0.08;
      clock.rotation.z = stage === 1 && !reduce ? 0.018 * Math.sin(t * 65) : 0;
    },
  };
}
