import * as T from "three";
const pi = Math.PI;
import { venues } from "./common.js";
export function texture(w, h, fn) {
  let el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  fn(el.getContext("2d"), w, h);
  let m = new T.CanvasTexture(el);
  m.colorSpace = T.SRGBColorSpace;
  m.anisotropy = 4;
  return m;
}
const tau = Math.PI * 2;
function rng() {
  let s = 719;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function fans(hi) {
  const n = hi ? 8 : 4,
    size = hi ? 128 : 64,
    r = rng();
  return texture(n * size, n * size, (c) => {
    for (let k = 0; k < n * n; k++) {
      c.save();
      c.translate((k % n) * size, Math.floor(k / n) * size);
      c.scale(size / 128, size / 128);
      const pick = (a) => a[Math.floor(r() * a.length)],
        skin = pick([
          "#a85c3b",
          "#e4a173",
          "#915438",
          "#6b392a",
          "#b6794e",
          "#d38d56",
          "#955637",
          "#ffd2a6",
        ]),
        shirt = pick([
          "#2879ff",
          "#fcc936",
          "#fc565a",
          "#c1457b",
          "#44bdb1",
          "#e0ecff",
          "#394fa5",
          "#704cdc",
          "#e57537",
        ]),
        hair = pick(["#211625", "#221e20", "#513425", "#281f1c"]),
        long = r() > 0.5;
      const oval = (x, y, a, b, col) => {
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(x, y, a, b, 0, 0, tau);
        c.fill();
      };
      const line = (x, y, a, b, col, w) => {
        c.strokeStyle = col;
        c.lineCap = "round";
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(a, b);
        c.stroke();
      };
      oval(64, 117, 58, 8, "#04112470");
      if (long) oval(64, 55, 24, 37, hair);
      for (let s of [-1, 1]) {
        let high = r() > 0.35,
          hand = high ? 6 + 32 * r() : 99,
          ex = 64 + s * 44;
        line(64 + s * 22, 70, ex, high ? 52 : 95, shirt, 17);
        line(ex, high ? 52 : 95, 64 + s * 51, hand, skin, 11);
        oval(64 + s * 51, hand, 7, 9, skin);
        if (hi && high)
          line(64 + s * 46, hand + 14, 64 + s * 55, hand + 14, "#f9faf0", 4);
      }
      line(64, 78, 64, 104, shirt, 60);
      line(64, 48, 64, 61, skin, 15);
      oval(64, 34, 20, 21, hair);
      oval(64, 38, 17, 20, skin);
      oval(62, 23, 18, 8, hair);
      if (long) {
        oval(47, 47, 5, 22, hair);
        oval(81, 51, 6, 24, hair);
      }
      if (hi) {
        for (let x of [57, 71]) {
          oval(x, 38, 2, 2.6, "#281d23");
          line(x - 3, 33, x + 3, 32, hair, 1.7);
        }
        oval(64, 48, 6, 3, "#7f393a");
        line(61, 47, 67, 47, "white", 2);
        if (!long && r() > 0.46) {
          c.strokeStyle = hair;
          c.lineWidth = 5;
          c.beginPath();
          c.arc(64, 41, 15, 0.12, 3.02);
          c.stroke();
        }
        if (r() < 0.34) {
          oval(64, 22, 21, 10, shirt);
          line(50, 26, 88, 26, shirt, 6);
        }
        for (let s of [-1, 1]) line(64 + s * 10, 62, 64, 72, "#fff9", 3);
        oval(80, 78, 4, 5, "#ffecae");
        if (k % 3 === 0) {
          c.fillStyle = "#fff";
          c.font = "bold 19px Arial";
          c.textAlign = "center";
          c.fillText(k + 1, 64, 100);
        }
      }
      c.fillStyle = "#06173435";
      c.fillRect(36, 108, 56, 20);
      c.restore();
    }
  });
}
export function venue(id) {
  const p = new T.Group();
  const cube = new T.BoxGeometry(1, 1, 1),
    o = new T.Object3D(),
    inst = new T.InstancedMesh(
      cube,
      new T.MeshStandardMaterial({ roughness: 0.63 }),
      1300,
    );
  let k = 0;
  const box = (a, r, y, w, h, d, color, pitch = 0) => {
    o.position.set(r * Math.sin(a), y, r * Math.cos(a));
    o.rotation.set(pitch, a, 0, "YXZ");
    o.scale.set(w, h, d);
    o.updateMatrix();
    inst.setMatrixAt(k, o.matrix);
    inst.setColorAt(k, new T.Color(color));
    k++;
  };
  for (let i = 0; i < 56; i++) {
    let a = (i * tau) / 56;
    if (i % [7, 14, 14, 8][id] !== 0) {
      box(
        a,
        95,
        26.7,
        10.48,
        0.63,
        [15, 20, 21, 17][id],
        ["#e0ecfb", "#cae1ff", "#e3ecf1", "#f1eacc"][id],
        0.12,
      );
      box(a, 84.6, 28, 9.47, 0.76, 0.57, i % 7 ? "#d7e5f0" : "#bf2d46");
      box(a, 91, 25.8, 0.46, 0.8, 17, "#b8c6db", 0.12);
      if (id === 2)
        for (let l = 0; l < 5; l++)
          box(a + (l - 2) * 0.019, 95, 27.2, 1.68, 0.16, 16, "#193562", 0.12);
      if (id === 2)
        for (let l = -3; l <= 3; l++)
          box(a, 95 + 2.1 * l, 27.3 - 0.25 * l, 9.2, 0.09, 0.09, "#82a2bd");
    }
    box(
      a,
      90,
      10.6,
      10,
      0.6,
      0.35,
      i % 2 ? ["#672e7c", "#1c65b3", "#cc273a", "#efad23"][id] : "#efc257",
    );
  }
  for (let j = 0; j < 3; j++) {
    box(0, 87, 7 + 4 * j, 42, 4.3, 11, "#b6c9db");
    box(0, 81.2, 7 + 4 * j, 41, 2.9, 0.5, "#0d325d");
    for (let i = -8; i <= 8; i++)
      box(i * 0.029, 81, 7 + 4 * j, 0.14, 2.9, 2, "#e3e7ee");
  }
  box(0, 86, 18, 45, 0.75, 16, "#d9e1e8");
  for (let i = 0; i < 75; i++)
    box(
      (i * tau) / 75,
      132 + (i % 6) * 5,
      0,
      10,
      32 + 31 * (Math.sin(i * 65) + 1),
      8,
      "#354d6b",
    );
  inst.count = k;
  inst.castShadow = inst.receiveShadow = true;
  p.add(inst);
  const logo = texture(1024, 96, (c) => {
    c.fillStyle = "#9f1c35";
    c.fillRect(0, 0, 1024, 96);
    c.font = "bold 51px Arial";
    c.textAlign = "center";
    c.fillStyle = "#ffe3ac";
    c.fillText(
      (venues[id][0] + (id === 2 ? " Stadium" : "")).toUpperCase(),
      512,
      65,
    );
  });
  let m = new T.Mesh(
    new T.PlaneGeometry(36, 3.2),
    new T.MeshBasicMaterial({ map: logo }),
  );
  m.rotation.y = pi;
  m.position.set(0, 18, 80);
  p.add(m);
  return p;
}
