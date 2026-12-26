import * as T from "three";
let seed = 87123;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export function paint(draw, w = 512, h = w, rx = 1, ry = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d");
  draw(c, w, h);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}
function grain(c, w, h, power) {
  let img = c.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * power;
    for (let k = 0; k < 3; k++) img.data[i + k] += n;
  }
  c.putImageData(img, 0, 0);
}
export function materials() {
  let wood = paint(
    (c, w, h) => {
      c.fillStyle = "#925637";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 3700; i++) {
        let y = rnd() * h,
          l = rnd() * w,
          x = rnd() * w,
          a = rnd() * 3;
        c.strokeStyle = rnd() > 0.45 ? "#240f0940" : "#ffcc871e";
        c.lineWidth = rnd() * 2.6;
        c.beginPath();
        for (let u = x - l; u < x + l; u += 4)
          c.lineTo(u, y + a * Math.sin(u / 48 + y / 20) + 2 * Math.cos(u / 80));
        c.stroke();
      }
      grain(c, w, h, 21);
    },
    1024,
    512,
  );
  let wall = paint(
    (c, w, h) => {
      c.fillStyle = "#77694e";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 128; i++) {
        c.fillStyle = i % 5 ? "#15140c0c" : "#d7c88922";
        c.fillRect(i * 4, 0, 2, 512);
      }
      for (let x = 0; x <= 512; x += 128)
        for (let y = ((x / 128) % 2) * 128; y <= 512; y += 256) {
          c.save();
          c.translate(x, y);
          c.strokeStyle = "#482f2199";
          c.lineWidth = 3;
          for (let j = 0; j < 2; j++) {
            c.scale(-1, 1);
            c.beginPath();
            c.moveTo(0, 104);
            c.bezierCurveTo(0, 65, 98, 30, 34, -25);
            c.bezierCurveTo(-33, -80, 83, -90, 50, -44);
            c.bezierCurveTo(25, -12, 18, -66, 44, -57);
            c.stroke();
            for (let k = 0; k < 6; k++) {
              c.fillStyle = "#46321e96";
              c.beginPath();
              c.ellipse(
                15 + 7 * Math.sin(k),
                50 - 18 * k,
                8,
                21,
                0.35 + k * 0.23,
                0,
                Math.PI * 2,
              );
              c.fill();
            }
          }
          c.restore();
        }
      grain(c, w, h, 32);
    },
    512,
    512,
    6,
    3,
  );
  let cloth = paint(
    (c, w, h) => {
      c.fillStyle = "#d6bd96";
      c.fillRect(0, 0, w, h);
      for (let k = 0; k < 512; k += 4) {
        c.fillStyle = "#3d2a1a3a";
        c.fillRect(k, 0, 1.5, h);
        c.fillRect(0, k, w, 1.5);
        for (let j = 0; j < 512; j += 8) {
          c.fillStyle = "#ffffdd60";
          c.fillRect(j + (k % 8), k, 3, 2);
        }
      }
      grain(c, w, h, 55);
    },
    512,
    512,
    5,
    8,
  );
  let rug = paint(
    (c, w, h) => {
      c.fillStyle = "#752822";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) {
        c.strokeStyle = ["#d4aa66", "#422822", "#3f4946", "#c88650"][i % 4];
        c.lineWidth = 5;
        c.strokeRect(4 * i, 4 * i, w - 8 * i, h - 8 * i);
      }
      for (let y = 32; y < h; y += 64)
        for (let x = 32; x < w; x += 64) {
          c.save();
          c.translate(x, y);
          c.rotate(Math.PI / 4);
          for (let k = 0; k < 4; k++) {
            c.rotate(Math.PI / 2);
            c.fillStyle = "#cd9d61";
            c.fillRect(4, 4, 14, 5);
            c.fillStyle = "#263637";
            c.fillRect(0, 0, 7, 7);
          }
          c.restore();
        }
      grain(c, w, h, 44);
    },
    768,
    1024,
  );
  const face = paint((c, w, h) => {
    c.fillStyle = "#f6dca0";
    c.fillRect(0, 0, w, h);
    c.translate(256, 256);
    c.fillStyle = "#241306";
    c.strokeStyle = "#44220d";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "bold 52px Georgia";
    for (let i = 1; i <= 60; i++) {
      let a = (i * Math.PI) / 30;
      c.save();
      c.rotate(a);
      c.fillRect(-2, -230, 4, i % 5 ? 11 : 22);
      c.restore();
      if (i % 5 === 0) c.fillText(i / 5, 172 * Math.sin(a), -172 * Math.cos(a));
    }
    for (let r of [120, 125, 235, 238]) {
      c.beginPath();
      c.arc(0, 0, r, 0, 7);
      c.stroke();
    }
    c.font = "italic 19px Georgia";
    c.fillText("Praha", 0, -76);
    for (let [a, h, b] of [
      [Math.PI, 205, 10],
      [Math.PI * 1.083, 130, 17],
      [0.75, 228, 3],
    ]) {
      c.save();
      c.rotate(a);
      c.fillStyle = b === 3 ? "#981c11" : "#29170c";
      c.fillRect(-b / 2, -h, b, h + 32);
      c.restore();
    }
    c.beginPath();
    c.arc(0, 0, 12, 0, 7);
    c.fill();
    grain(c, w, h, 28);
  });
  const note = paint(
    (c, w, h) => {
      c.fillStyle = "#ecdaaf";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#4a2a0e";
      c.font = "italic 42px Georgia";
      [
        "My dear Emil,",
        "",
        "The pipes knocked",
        "twice last night,",
        "then once for longer.",
        "I went to let you in",
        "before I remembered",
        "you were in Vienna.",
        "",
        "    Mother",
      ].forEach((s, i) => c.fillText(s, 42, 110 + i * 66));
      grain(c, w, h, 28);
    },
    512,
    768,
  );
  const sky = paint(
    (c, w, h) => {
      let g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#d29863");
      g.addColorStop(0.53, "#fff5bf");
      g.addColorStop(1, "#b46b3d");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < w; i += 34) {
          let y = 470 + rnd() * 98 + j * 85,
            x = i + rnd() * 15;
          c.fillStyle = ["#e1ac70", "#c08a54", "#835031"][j];
          c.fillRect(x, y, 66, 700);
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + 33, y - 28 - (rnd() < 0.08 ? 135 : 0));
          c.lineTo(x + 66, y);
          c.fill();
          c.fillRect(x + 45, y - 50, 7, 44);
          for (let k = 0; k < 4; k++)
            for (let l = 0; l < 2; l++) {
              c.fillStyle = "#ffdd9550";
              c.fillRect(x + 8 + l * 17, y + 14 + k * 23, 9, 13);
            }
        }
    },
    1536,
    768,
  );
  return { wood, wall, cloth, rug, face, note, sky };
}
