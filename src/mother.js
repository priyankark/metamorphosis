import * as T from "three";
const V = T.Vector3;
const smooth = T.MathUtils.smoothstep;
const fabric = (color) =>
  new T.MeshStandardMaterial({ color, roughness: 0.84 });
function part(parent, geo, mat, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
const ball = new T.SphereGeometry(1, 32, 24);
function oval(parent, mat, x, y, z, w, h, d) {
  const o = part(parent, ball, mat, x, y, z);
  o.scale.set(w, h, d);
  return o;
}
function line(parent, mat, r, pts) {
  return part(
    parent,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(pts.map((p) => new V(...p))),
      24,
      r,
      7,
    ),
    mat,
  );
}
function turned(parent, mat, rows, depth, folds = 0) {
  const geo = new T.LatheGeometry(
    rows.map(([y, r]) => new T.Vector2(r, y)),
    96,
  );
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      theta = Math.atan2(z, x);
    const pleat =
      1 +
      folds *
        (Math.cos(17 * theta + y * 0.4) + 0.45 * Math.sin(27 * theta - y)) *
        (1 - smooth(y, 0.14, 1.67));
    p.setXYZ(i, x * pleat, y, z * pleat * depth);
  }
  geo.computeVertexNormals();
  return part(parent, geo, mat);
}
function portrait(parent, brass) {
  const head = new T.Group();
  parent.add(head);
  head.position.set(0, 2.54, -0.055);
  const hair = fabric(0x39221f),
    silver = fabric(0x63463a),
    skin = fabric(0xca866a),
    iris = fabric(0x301c19);
  const jaw = (y) => 0.186 * (1 - 0.152 * smooth(-y, 0.014, 0.192));
  function relief(x, y) {
    const dx = Math.abs(x);
    const g = (a, b, w, h) =>
      Math.exp(-(((dx - a) / w) ** 2 + ((y - b) / h) ** 2));
    return (
      0.021 * g(0, -0.029, 0.021, 0.073) +
      0.029 * g(0, -0.067, 0.024, 0.025) +
      0.016 * g(0.021, -0.074, 0.014, 0.013) +
      0.016 * g(0.085, -0.058, 0.055, 0.054) -
      0.009 * g(0.068, -0.006, 0.043, 0.027) +
      0.008 * g(0.066, 0.028, 0.061, 0.025) +
      0.025 * g(0, -0.119, 0.082, 0.048) +
      0.04 * g(0, -0.187, 0.063, 0.035) +
      0.006 * g(0, -0.128, 0.04, 0.009) +
      0.006 * g(0.013, -0.112, 0.029, 0.007)
    );
  }
  function surface(x, y) {
    return (
      -0.199 *
        Math.sqrt(Math.max(0, 1 - (x / jaw(y)) ** 2 - (y / 0.242) ** 2)) -
      relief(x, y)
    );
  }
  const geo = new T.SphereGeometry(1, 160, 112),
    p = geo.attributes.position;
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) * 0.242,
      x = p.getX(i) * jaw(y),
      z = p.getZ(i) * 0.199;
    const dx = Math.abs(x);
    const g = (a, b, w, h) =>
      Math.exp(-(((dx - a) / w) ** 2 + ((y - b) / h) ** 2));
    const front = smooth(-z, 0.015, 0.08);
    p.setXYZ(i, x, y, z - relief(x, y) * front);
    const tone = new T.Color(0xdfa584)
      .lerp(
        new T.Color(0xb55645),
        (0.43 * g(0.096, -0.068, 0.052, 0.033) +
          0.28 * g(0, -0.068, 0.032, 0.03)) *
          front,
      )
      .multiplyScalar(
        1 -
          front *
            (0.34 * g(0.07, -0.001, 0.058, 0.035) +
              0.57 * g(0.018, -0.079, 0.008, 0.004) +
              0.22 * g(0, -0.083, 0.033, 0.008)) -
          0.38 * smooth(y, 0.071, 0.19),
      );
    colors.push(tone.r, tone.g, tone.b);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  part(
    head,
    geo,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.77 }),
  );
  // Fit each feature to the same curved surface as the skin.
  const features = [];
  function patch(mat, point, shade) {
    const grid = new T.PlaneGeometry(1, 1, 56, 16),
      p = grid.attributes.position,
      colors = [];
    for (let i = 0; i < p.count; i++) {
      const u = 2 * p.getX(i),
        v = p.getY(i) + 0.5;
      const [x, y, h] = point(u, v);
      p.setXYZ(i, x, y, surface(x, y) - h);
      if (shade) colors.push(...shade(x, y, u, v).toArray());
    }
    if (shade) {
      grid.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      mat.vertexColors = true;
    }
    grid.computeVertexNormals();
    mat.side = T.DoubleSide;
    features.push({ p, rest: p.array.slice() });
    return part(head, grid, mat);
  }
  const lips = (u) => -0.12 + 0.002 * Math.cos(2 * u) - 0.003 * u ** 4;
  patch(fabric(0x9e473e), (u, v) => [
    0.052 * u,
    lips(u) +
      (1 - u * u) *
        v *
        (0.008 + 0.004 * Math.sin(Math.abs(u) * Math.PI * 1.75)),
    0.001,
  ]);
  patch(fabric(0xbe6454), (u, v) => [
    0.052 * u,
    lips(u) - 0.012 * (1 - u * u) * v,
    0.001,
  ]);
  patch(iris, (u, v) => [
    0.052 * u,
    lips(u) + 0.002 * (v - 0.5) * (1 - u * u),
    0.0016,
  ]);
  oval(head, hair, 0, 0.047, 0.075, 0.206, 0.218, 0.202);
  oval(head, hair, 0, 0.038, 0.246, 0.134, 0.126, 0.114);
  for (const s of [-1, 1]) {
    oval(head, skin, s * 0.169, -0.046, 0.013, 0.028, 0.052, 0.032);
    oval(head, brass, s * 0.175, -0.095, 0.008, 0.012, 0.017, 0.013);
    oval(head, hair, 0.077 * s, 0.152, -0.031, 0.129, 0.103, 0.16).rotation.z =
      -s * 0.51;
    oval(head, hair, 0.173 * s, 0.059, 0.033, 0.031, 0.124, 0.129).rotation.x =
      0.32;
    for (let i = 0; i < 10; i++) {
      const h = i * 0.006;
      line(head, i % 4 === 1 ? silver : hair, 0.0017, [
        [s * 0.002, 0.15 + h, -0.145 + h * 0.8],
        [s * 0.071, 0.105 + h, -0.178 + h * 0.18],
        [s * 0.151, 0.073 + h, -0.129 + h * 0.23],
        [s * 0.193, 0.04 + h, -0.042],
        [s * 0.191, 0.038 + h, 0.109],
        [s * 0.099, 0.051 + h, 0.25],
      ]);
    }
    patch(hair, (u, v) => [
      s * (0.072 + 0.047 * u),
      0.034 +
        0.009 * (1 - u * u) -
        0.004 * u +
        0.011 * (v - 0.5) * Math.pow(1 - u * u, 0.35) * (1 - 0.46 * u),
      0.001,
    ]);
    const lid = (u) => -0.011 + 0.003 * u;
    patch(
      fabric(0xffffff),
      (u, v) => [
        s * (0.067 + 0.037 * u),
        lid(u) + (v - 0.47) * 0.028 * (1 - u * u),
        0.001 + 0.005 * (1 - u * u) * Math.sin(v * Math.PI),
      ],
      (x, y, u, v) => {
        const r = Math.hypot(Math.abs(x) - 0.065, y + 0.013);
        const col = new T.Color(
          r < 0.007
            ? 0x150f0c
            : r < 0.012
              ? 0x583629
              : r < 0.014
                ? 0x291f16
                : 0xecd6bd,
        );
        return col
          .multiplyScalar(0.98 - 0.6 * v ** 3)
          .lerp(
            new T.Color(0xffefcd),
            1 -
              smooth(
                Math.hypot(x - s * 0.065 + 0.004, y + 0.009),
                0.001,
                0.0036,
              ),
          );
      },
    );
    patch(iris, (u, v) => [
      s * (0.067 + 0.037 * u),
      lid(u) + (0.014 + 0.004 * (v - 0.55)) * (1 - u * u),
      0.002,
    ]);
    patch(fabric(0x9d5742), (u, v) => [
      s * (0.067 + 0.037 * u),
      lid(u) - (0.013 + 0.002 * (v - 0.5)) * (1 - u * u),
      0.002,
    ]);
  }
  let jawOpen = 0;
  function express(t, speech) {
    jawOpen += 0.38 * (speech - jawOpen);
    const blink = 1 - smooth(Math.abs((t % 3.72) - 2.16), 0.015, 0.113);
    features.forEach(({ p, rest }, k) => {
      if (k === 0 || k === 3 || k === 7) return;
      const mouth = k < 3;
      if (!mouth && !blink && !p.blinking) return;
      p.blinking = blink > 0;
      for (let i = 0; i < p.count; i++) {
        const x = rest[3 * i],
          y = rest[3 * i + 1];
        const next = mouth
          ? y -
            jawOpen *
              0.021 *
              (1 - (x / 0.052) ** 2) *
              (k === 1 ? 1 : Math.floor(i / 57) / 16)
          : y +
            blink *
              (-0.014 + (0.003 * (Math.abs(x) - 0.067)) / 0.037 - y) *
              0.98;
        p.setY(i, next);
        p.setZ(i, rest[3 * i + 2] + surface(x, next) - surface(x, y));
      }
      p.needsUpdate = true;
    });
  }
  return { head, express };
}
export function mother(figure, coat, brass, sheet) {
  const body = new T.Group();
  figure.add(body);
  const waist = fabric(0x170f10),
    piping = fabric(0x664439);
  const upper = new T.Group();
  body.add(upper);
  const skirt = turned(
    body,
    coat,
    [
      [0.07, 0.53],
      [0.09, 0.53],
      [0.16, 0.52],
      [0.42, 0.481],
      [0.84, 0.397],
      [1.24, 0.33],
      [1.42, 0.305],
      [1.58, 0.25],
      [1.69, 0.24],
    ],
    0.82,
    0.065,
  );
  turned(
    body,
    piping,
    [
      [0.113, 0.53],
      [0.129, 0.53],
    ],
    0.82,
    0.065,
  );
  const shoes = [-1, 1].map((s) =>
    oval(body, waist, s * 0.147, 0.064, -0.102, 0.1, 0.069, 0.251),
  );
  turned(
    upper,
    coat,
    [
      [1.55, 0.253],
      [1.66, 0.244],
      [1.79, 0.261],
      [1.96, 0.318],
      [2.04, 0.333],
      [2.15, 0.321],
      [2.215, 0.31],
      [2.27, 0.143],
      [2.29, 0.102],
      [2.29, 0],
    ],
    0.72,
  );
  turned(
    upper,
    waist,
    [
      [1.56, 0.259],
      [1.655, 0.249],
    ],
    0.74,
  );
  turned(
    upper,
    sheet,
    [
      [2.219, 0.283],
      [2.27, 0.138],
      [2.329, 0.121],
      [2.338, 0.124],
      [2.341, 0.102],
    ],
    0.75,
  );
  oval(upper, fabric(0xc38964), 0, 2.338, -0.024, 0.099, 0.168, 0.095);
  oval(upper, brass, 0, 2.22, -0.218, 0.041, 0.053, 0.014);
  oval(upper, fabric(0x294039), 0, 2.22, -0.231, 0.031, 0.04, 0.01);
  for (let i = 0; i < 6; i++)
    oval(
      upper,
      brass,
      0,
      1.726 + 0.079 * i,
      -0.19 - 0.05 * Math.sin(i * 0.47),
      0.011,
      0.011,
      0.009,
    );
  const { head, express } = portrait(upper, brass);
  const shoulders = [new V(), new V()];
  function step(t, progress, walk, move, breath, signal, speech) {
    express(t, speech);
    const stride = walk * Math.sin(progress * Math.PI * 6);
    body.position.set(
      -0.334 + 0.9 * smooth(progress, 0.8, 1) + 0.024 * stride,
      0,
      5.98 - 3.32 * smooth(progress, 0, 0.91),
    );
    body.rotation.y = -0.06 - 0.28 * smooth(progress, 0.8, 1) + 0.46 * signal;
    for (let i = 0; i < 2; i++) {
      const strideSide = stride * (2 * i - 1);
      shoes[i].position.z = -0.112 + strideSide * 0.21;
      shoes[i].position.y = 0.064 + Math.max(0, strideSide) * 0.064;
    }
    skirt.rotation.y = 0.083 * stride;
    upper.position.y = breath - 0.046 * move + 0.018 * Math.abs(stride);
    upper.rotation.x = -0.016 - 0.06 * move;
    upper.rotation.z = 0.014 * stride + 0.018 * signal;
    head.rotation.set(
      -0.26 - 0.22 * move - 0.15 * signal + breath * 1.8,
      0.26 * Math.sin(progress * 5) +
        0.42 * smooth(progress, 0.68, 1) +
        0.62 * signal +
        0.28 * move +
        breath * 4,
      -0.058 - 0.12 * signal,
    );
    body.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++)
      shoulders[i]
        .set((1 - 2 * i) * 0.316, 2.163, 0)
        .applyMatrix4(upper.matrixWorld);
    return shoulders;
  }
  return { body, step, head };
}
