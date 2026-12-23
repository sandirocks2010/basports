import * as T from "three";
import source from "./ganguly-reference.webp";
// The supplied photograph is bundled intact. UV landmarks fit its three-quarter
// view to a shaped cranium, jaw, cheekbones, eye sockets and nose bridge.
const photo = new T.TextureLoader().load(source);
photo.colorSpace = T.SRGBColorSpace;
photo.anisotropy = 4;
export function gangulyHead(head, helmet) {
  const rows = [
    [73, 340, 382],
    [77, 322, 397],
    [89, 280, 435],
    [102, 243, 452],
    [120, 219, 466],
    [144, 198, 481],
    [161, 190, 487],
    [177, 189, 488],
    [197, 197, 485],
    [222, 207, 480],
    [242, 211, 474],
    [260, 215, 469],
    [276, 219, 463],
    [285, 221, 458],
    [300, 221, 451],
    [313, 216, 445],
    [331, 212, 444],
    [340, 212, 441],
    [349, 214, 435],
    [359, 218, 433],
    [374, 223, 427],
    [389, 226, 420],
    [402, 230, 412],
    [416, 236, 401],
    [431, 245, 389],
    [448, 256, 368],
    [464, 270, 344],
    [473, 284, 327],
    [477, 294, 314],
  ];
  const xyz = [],
    uv = [],
    idx = [],
    N = 44;
  const bump = (x, y, cx, cy, wx, wy) =>
    Math.exp(-(((x - cx) / wx) ** 2 + ((y - cy) / wy) ** 2));
  rows.forEach(([y, L, R], j) => {
    for (let i = 0; i <= N; i++) {
      const a = (i / N - 0.5) * Math.PI,
        u = Math.sin(a),
        x = L + (u + 1) * 0.5 * (R - L),
        m = (x - 343) * 0.000885;
      const z =
        0.012 +
        Math.cos(a) * (0.117 - 0.046 * Math.max(0, (185 - y) / 115)) +
        0.026 * bump(x, y, 285, 328, 25, 26) +
        0.022 * bump(x, y, 290, 298, 21, 46) +
        0.014 * bump(x, y, 300, 392, 63, 30) +
        0.013 * bump(x, y, 304, 446, 44, 39) -
        0.008 * bump(x, y, 248, 286, 28, 19) -
        0.008 * bump(x, y, 355, 281, 31, 18) +
        0.009 * bump(x, y, 354, 318, 52, 24) +
        0.007 * bump(x, y, 351, 251, 58, 15) +
        0.026 * Math.max(0, (y - 398) / 80) -
        0.011 * u;
      xyz.push(m, 0.049 + (277 - y) * 0.000847, z);
      uv.push(x / 668, 1 - y / 1024);
      if (j && i) {
        const k = j * (N + 1) + i;
        idx.push(k - N - 2, k - 1, k, k - N - 2, k, k - N - 1);
      }
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const face = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      map: photo,
      roughness: 0.94,
      emissiveMap: photo,
      emissive: 0x636363,
      side: T.DoubleSide,
    }),
  );
  head.add(face);
  const shape = (color, x, y, z, rx, ry, rz) => {
    let m = new T.Mesh(
      new T.SphereGeometry(1, 24, 18),
      new T.MeshStandardMaterial({ color, roughness: 0.86 }),
    );
    m.position.set(x, y, z);
    m.scale.set(rx, ry, rz);
    head.add(m);
    return m;
  };
  shape("#995c40", 0.003, 0.045, -0.017, 0.105, 0.147, 0.105);
  shape("#78432f", -0.021, -0.067, 0.047, 0.073, 0.058, 0.069);
  shape("#171313", 0.001, 0.101, -0.044, 0.122, 0.135, 0.104);
  shape("#161416", 0.004, 0.162, 0.006, 0.118, 0.072, 0.104);
  shape("#b37351", 0.111, 0.024, -0.003, 0.02, 0.037, 0.024);
  shape("#904e36", 0.12, 0.024, 0.013, 0.009, 0.023, 0.009);
  shape("#8c4e35", -0.105, 0.018, -0.002, 0.015, 0.039, 0.019);
  if (!helmet) {
    for (let i = 0; i < 23; i++) {
      const u = (i - 11) / 11;
      let lock = shape(
        i % 3 === 0 ? "#211c1b" : "#171514",
        -0.008 + u * 0.095,
        0.195 - 0.044 * u * u + 0.005 * Math.sin(i * 17),
        -0.022,
        0.018,
        0.029,
        0.051,
      );
      lock.rotation.z = -0.63 + 0.12 * Math.sin(i * 3);
    }
  }
}
export const sharedPortrait = photo;

import virat from "./kohli-reference.webp";
export const kohliTexture = new T.TextureLoader().load(virat);
kohliTexture.colorSpace = T.SRGBColorSpace;
kohliTexture.anisotropy = 4;
// Sections of the frontal photograph in source pixels, with depth in metres.
// Separate meshes close the sides and back of the head for the rotating camera.
export function kohliHead(head, helmet) {
  const rows = [
    [1, 241, 453, 0.061],
    [14, 223, 474, 0.079],
    [30, 198, 495, 0.088],
    [52, 166, 533, 0.099],
    [86, 127, 555, 0.107],
    [118, 102, 575, 0.115],
    [163, 110, 594, 0.123],
    [202, 104, 604, 0.129],
    [240, 99, 611, 0.129],
    [288, 100, 614, 0.129],
    [326, 105, 613, 0.126],
    [362, 111, 610, 0.127],
    [395, 113, 609, 0.129],
    [415, 115, 610, 0.123],
    [441, 116, 609, 0.12],
    [456, 116, 609, 0.12],
    [482, 116, 610, 0.122],
    [502, 118, 610, 0.124],
    [531, 118, 610, 0.124],
    [559, 120, 610, 0.121],
    [575, 120, 609, 0.119],
    [595, 124, 607, 0.116],
    [615, 128, 604, 0.116],
    [647, 134, 594, 0.113],
    [680, 145, 585, 0.109],
    [711, 154, 578, 0.108],
    [745, 169, 563, 0.102],
    [776, 184, 545, 0.099],
    [805, 208, 521, 0.097],
    [834, 259, 474, 0.09],
    [866, 288, 439, 0.084],
    [891, 314, 417, 0.079],
    [908, 344, 397, 0.072],
    [916, 361, 385, 0.068],
  ];
  const positions = [],
    uv = [],
    indices = [],
    n = 52;
  rows.forEach(([y, l, r, depth], j) => {
    for (let i = 0; i <= n; i++) {
      const a = (i / n - 0.5) * Math.PI,
        x = l + (Math.sin(a) + 1) * (r - l) * 0.5;
      const bump = (cx, cy, w, h) =>
        Math.exp(-(((x - cx) / w) ** 2 + ((y - cy) / h) ** 2));
      const z =
        0.006 +
        depth * Math.cos(a) +
        0.019 * bump(370, 503, 39, 91) +
        0.031 * bump(372, 561, 54, 37) +
        0.012 * bump(370, 592, 78, 29) +
        0.015 * bump(372, 689, 100, 53) +
        0.015 * bump(372, 796, 98, 80) +
        0.051 * Math.max(0, (y - 727) / 190) -
        0.009 * (bump(256, 452, 63, 30) + bump(480, 452, 63, 30)) +
        0.008 * (bump(242, 393, 86, 34) + bump(483, 390, 86, 34)) +
        0.013 * (bump(233, 522, 70, 52) + bump(493, 522, 70, 52));
      positions.push((x - 362) * 0.000443, 0.05 + (452 - y) * 0.00037, z);
      uv.push(x / 720, 1 - y / 1280);
      if (i && j) {
        const k = j * (n + 1) + i;
        indices.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1);
      }
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  head.add(
    new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        map: kohliTexture,
        roughness: 0.94,
        emissiveMap: kohliTexture,
        emissive: 0x606060,
        side: T.DoubleSide,
      }),
    ),
  );
  const volume = (color, x, y, z, rx, ry, rz) => {
    const m = new T.Mesh(
      new T.SphereGeometry(1, 24, 18),
      new T.MeshStandardMaterial({ color, roughness: 0.88 }),
    );
    m.position.set(x, y, z);
    m.scale.set(rx, ry, rz);
    head.add(m);
    return m;
  };
  volume("#b37152", 0, 0.047, -0.012, 0.109, 0.136, 0.104);
  volume("#1b1310", 0, -0.027, 0.014, 0.098, 0.069, 0.077);
  volume("#1c1313", 0.004, -0.071, 0.063, 0.069, 0.047, 0.053);
  volume("#160f11", 0, 0.105, -0.041, 0.114, 0.125, 0.099);
  volume("#161113", 0, 0.177, 0.007, 0.104, 0.062, 0.089);
  for (const side of [-1, 1]) {
    volume("#ac6045", side * 0.115, 0.022, 0, 0.021, 0.041, 0.023);
    volume("#874732", side * 0.124, 0.023, 0.016, 0.009, 0.023, 0.011);
  }
  if (!helmet)
    for (let j = 0; j < 22; j++) {
      const u = (j - 10.5) / 10.5;
      volume(
        j % 4 === 1 ? "#20191b" : "#120f0f",
        u * 0.086,
        0.201 - 0.04 * u * u + 0.006 * Math.sin(j * 27),
        0.033,
        0.017,
        0.04,
        0.057,
      ).rotation.z = 0.74;
    }
}

import msd from "./dhoni-reference.webp";
export const dhoniTexture = new T.TextureLoader().load(msd);
dhoniTexture.colorSpace = T.SRGBColorSpace;
dhoniTexture.anisotropy = 4;
export function dhoniHead(head) {
  // Image coordinates trace the contour inside the hairline and jaw.
  // Row-specific depth keeps the forehead and jaw rounded at oblique angles.
  const rows = [
    [6, 776, 812, 0.042],
    [13, 744, 844, 0.066],
    [22, 713, 867, 0.083],
    [39, 685, 891, 0.095],
    [66, 660, 916, 0.106],
    [90, 647, 934, 0.116],
    [118, 640, 948, 0.124],
    [145, 632, 954, 0.129],
    [180, 626, 957, 0.131],
    [205, 625, 953, 0.13],
    [224, 628, 952, 0.127],
    [237, 632, 949, 0.128],
    [255, 636, 947, 0.129],
    [274, 638, 943, 0.128],
    [290, 642, 938, 0.127],
    [300, 644, 932, 0.127],
    [311, 644, 925, 0.125],
    [328, 650, 920, 0.123],
    [348, 659, 911, 0.121],
    [360, 662, 906, 0.119],
    [370, 666, 902, 0.118],
    [390, 677, 893, 0.114],
    [410, 693, 879, 0.109],
    [430, 711, 861, 0.098],
    [448, 730, 841, 0.085],
    [460, 755, 820, 0.072],
    [466, 777, 802, 0.059],
  ];
  const xyz = [],
    uv = [],
    idx = [],
    n = 48;
  rows.forEach(([y, l, r, d], j) => {
    for (let i = 0; i <= n; i++) {
      const a = (i / n - 0.5) * Math.PI,
        x = l + (0.5 + 0.5 * Math.sin(a)) * (r - l);
      const relief = (u, v, w, h) =>
        Math.exp(-(((x - u) / w) ** 2 + ((y - v) / h) ** 2));
      const z =
        0.007 +
        d * Math.cos(a) +
        0.018 * relief(754, 267, 19, 48) +
        0.032 * relief(745, 300, 29, 19) +
        0.008 * relief(754, 312, 44, 19) +
        0.016 * relief(760, 358, 67, 29) +
        0.014 * relief(769, 421, 47, 32) -
        0.008 * (relief(708, 239, 30, 16) + relief(813, 236, 33, 16)) +
        0.011 * (relief(698, 281, 32, 32) + relief(836, 279, 45, 30)) +
        0.047 * Math.max(0, (y - 374) / 92) -
        0.007 * Math.sin(a);
      xyz.push((x - 790) * 0.000745, 0.046 + (236 - y) * 0.00072, z);
      uv.push(x / 1280, 1 - y / 720);
      if (i && j) {
        const k = j * (n + 1) + i;
        idx.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1);
      }
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  head.add(
    new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        map: dhoniTexture,
        roughness: 0.95,
        emissiveMap: dhoniTexture,
        emissive: 0x626262,
        side: T.DoubleSide,
      }),
    ),
  );
  function shape(color, x, y, z, rx, ry, rz) {
    const m = new T.Mesh(
      new T.SphereGeometry(1, 24, 18),
      new T.MeshStandardMaterial({ color, roughness: 0.85 }),
    );
    m.position.set(x, y, z);
    m.scale.set(rx, ry, rz);
    head.add(m);
    return m;
  }
  shape("#a06144", 0, 0.027, -0.009, 0.102, 0.133, 0.099);
  shape("#804732", -0.009, -0.064, 0.041, 0.071, 0.057, 0.06);
  shape("#141a22", 0, 0.085, -0.044, 0.134, 0.145, 0.114);
  shape("#1d232a", 0.002, 0.159, 0.011, 0.111, 0.065, 0.084);
  shape("#121720", 0, -0.02, -0.084, 0.131, 0.178, 0.066);
  // A swept curtain of tapered, curved locks running from temple to nape.
  for (let i = 0; i <= 32; i++) {
    const a = (i * Math.PI) / 32,
      x = Math.cos(a),
      z = -Math.sin(a),
      f = Math.sin(i * 13);
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(0.062 * x, 0.193, 0.062 * z),
      new T.Vector3(0.116 * x + 0.007 * f, 0.102, 0.139 * z + 0.011),
      new T.Vector3(0.122 * x - 0.006 * f, -0.021, 0.135 * z - 0.012),
      new T.Vector3(0.127 * x + 0.008 * f, -0.118, 0.129 * z - 0.024),
      new T.Vector3(
        (0.147 + 0.013 * f) * x,
        -0.221 + 0.024 * Math.sin(7 * i),
        0.128 * z - 0.008 + 0.026 * f,
      ),
    ]);
    const g = new T.TubeGeometry(curve, 12, 0.021, 7, false),
      pos = g.attributes.position;
    for (let j = 0; j <= 12; j++) {
      const u = j / 12,
        center = curve.getPointAt(u);
      for (let k = 0; k <= 7; k++) {
        const m = j * 8 + k,
          q = new T.Vector3()
            .fromBufferAttribute(pos, m)
            .lerp(center, 0.995 * u ** 5);
        pos.setXYZ(m, q.x, q.y, q.z);
      }
    }
    g.computeVertexNormals();
    head.add(
      new T.Mesh(
        g,
        new T.MeshStandardMaterial({
          color: ["#151c26", "#1b232e", "#161e25", "#101822"][i % 4],
          roughness: 0.75,
        }),
      ),
    );
  }
}
