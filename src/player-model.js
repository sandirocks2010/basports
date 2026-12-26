import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { jerseyPanel } from "./fabric.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { makeSalute } from "./salute.js";
import { kohliHead } from "./portrait.js";
const { sin, cos, PI, abs, exp, pow } = Math,
  TAU = PI * 2,
  V = (...a) => new T.Vector3(...a);
// Build the approved studio meshes and the jointed match meshes from the same sections.
// Keep all palette and material state local so opponents can draft the same player independently.
export function playerModel(
  parent,
  kit,
  name,
  number,
  mode,
  skin,
  bowler,
  rosterFace,
) {
  const studio = mode === "studio",
    keeper = mode === "keep",
    salute = mode === "salute",
    raising = mode === "dhoni",
    bare = mode === "lords",
    waving = mode === "wave" || bare,
    official = mode === "official",
    batting = mode === "bat" || mode === "hero" || salute || raising,
    protectedHead = (batting && !salute) || keeper,
    outfield = mode === "field" && name !== "KOHLI",
    kohli = name === "KOHLI";
  const ink = kit.code === "RCB" ? "#0a1530" : kit.shoulder,
    piping = kit.code === "RCB" ? "#e3b35e" : kit.trim,
    red = kit.code === "RCB" ? "#cd112c" : kit.pants,
    white = "#faf8f3",
    grey = "#bbc3cd";
  let seed = 754365;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const matCache = new Map();
  function mat(m) {
    if (m.isMaterial) return m;
    if (!matCache.has(m))
      matCache.set(
        m,
        new T.MeshStandardMaterial({
          color: m,
          roughness: m === skin ? 0.61 : 0.76,
          metalness: m === piping ? 0.37 : 0,
          side: T.DoubleSide,
        }),
      );
    return matCache.get(m);
  }
  function group(p, x = 0, y = 0, z = 0) {
    let g = new T.Group();
    p.add(g);
    g.position.set(x, y, z);
    return g;
  }
  function mesh(p, geo, m, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(geo, mat(m));
    o.position.set(x, y, z);
    p.add(o);
    o.castShadow = o.receiveShadow = true;
    return o;
  }
  function oval(p, m, x, y, z, w, h, d) {
    const o = mesh(
      p,
      new T.SphereGeometry(
        1,
        studio ? 24 : kohli ? 16 : outfield ? 9 : 14,
        studio ? 16 : kohli ? 10 : outfield ? 6 : 9,
      ),
      m,
      x,
      y,
      z,
    );
    o.scale.set(w, h, d);
    return o;
  }
  function round(p, m, x, y, z, w, h, d, r = 0.005) {
    return mesh(
      p,
      new RoundedBoxGeometry(w, h, d, studio || kohli ? 2 : 1, r),
      m,
      x,
      y,
      z,
    );
  }
  function tube(p, m, points, r = 0.002, closed = false, N = 28) {
    const curve = new T.CatmullRomCurve3(
      points.map((a) => V(...a)),
      closed,
    );
    return mesh(
      p,
      new T.TubeGeometry(
        curve,
        studio
          ? N
          : Math.max(6, Math.round(N * (kohli ? 0.65 : outfield ? 0.32 : 0.6))),
        r,
        studio ? 7 : outfield ? 4 : 5,
        closed,
      ),
      m,
    );
  }
  const gauss = (x, w) => exp(-((x / w) ** 2));
  const sp = (x, a) => Math.sign(x) * pow(abs(x), a);
  function tex(w, h, fn) {
    let c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    fn(c.getContext("2d"), w, h);
    let map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    return new T.MeshStandardMaterial({
      map,
      roughness: 0.8,
      side: T.DoubleSide,
    });
  }
  // Cubic sections in [height, center x, center z, half width, half depth] order
  function row(r, t) {
    let k = 0;
    while (k < r.length - 2 && t > r[k + 1][0]) k++;
    let a = r[Math.max(k - 1, 0)],
      b = r[k],
      c = r[k + 1],
      d = r[Math.min(k + 2, r.length - 1)];
    let u = (t - b[0]) / (c[0] - b[0]),
      s = u * u,
      v = s * u;
    return b.map((x, i) =>
      i === 0
        ? t
        : (2 * v - 3 * s + 1) * x +
          (-2 * v + 3 * s) * c[i] +
          ((v - 2 * s + u) * (c[i] - a[i]) * (c[0] - b[0])) / (c[0] - a[0]) +
          ((v - s) * (d[i] - x) * (c[0] - b[0])) / (d[0] - b[0]),
    );
  }
  function surface(
    p,
    m,
    point,
    n,
    h,
    uv = (u, v) => [u, v],
    wrap = true,
    shade,
  ) {
    if (!studio) {
      n = Math.max(6, Math.round(n * (kohli ? 0.67 : outfield ? 0.29 : 0.54)));
      h = Math.max(5, Math.round(h * (kohli ? 0.72 : outfield ? 0.31 : 0.59)));
    }
    let vs = [],
      tones = [],
      ts = [],
      ids = [];
    for (let j = 0; j <= h; j++)
      for (let i = 0; i <= n; i++) {
        let u = i / n,
          v = j / h;
        const pos = point(u, v);
        vs.push(...pos);
        if (shade) {
          const value = shade(...pos, TAU * (u - 0.25));
          tones.push(value, value, value);
        }
        ts.push(...uv(u, v));
        if (i * j) {
          let k = j * (n + 1) + i;
          ids.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
        }
      }
    let geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vs, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(ts, 2));
    geo.setIndex(ids);
    geo.computeVertexNormals();
    if (wrap) {
      let nor = geo.attributes.normal;
      for (let j = 0; j <= h; j++) {
        let i = j * (n + 1),
          a = V()
            .fromBufferAttribute(nor, i)
            .add(V().fromBufferAttribute(nor, i + n))
            .normalize();
        nor.setXYZ(i, ...a);
        nor.setXYZ(i + n, ...a);
      }
    }
    const obj = mesh(p, geo, m);
    // Bake the shadow of cloth folds once. Only printed meshes keep their
    // own material, the others are combined into the existing vertex batch.
    if (shade) {
      geo.setAttribute("color", new T.Float32BufferAttribute(tones, 3));
      if (obj.material.map) obj.material.vertexColors = true;
    }
    return obj;
  }
  function loft(
    p,
    m,
    rows,
    detail = (x, y, z) => [x, y, z],
    res = 64,
    steps = 60,
    shape = 0.96,
    uv,
    shade,
  ) {
    const y0 = rows[0][0],
      y1 = rows.at(-1)[0];
    const pt = (u, v) => {
      const a = TAU * (u - 0.25),
        [y, x, z, rx, rz] = row(rows, y0 + v * (y1 - y0));
      return detail(
        x + sp(sin(a), shape) * rx,
        y,
        z + sp(cos(a), shape) * rz,
        a,
        v,
      );
    };
    surface(p, m, pt, res, steps, uv, true, shade);
    return pt;
  }
  function frame(p, a, b) {
    let g = group(p, ...a),
      v = V(...b).sub(V(...a));
    g.quaternion.setFromUnitVectors(V(0, 1, 0), v.clone().normalize());
    g.L = v.length();
    return g;
  }
  function body(p) {
    const ratio = studio ? 2 : outfield ? 0.5 : 1;
    const paint = official
      ? kit.color
      : waving
        ? white
        : tex(1024 * ratio, 512 * ratio, (c) => {
            c.scale(ratio, ratio);
            jerseyPanel(c, kit);
            c.translate(512, 0);
            jerseyPanel(c, kit, name, number);
          });
    const rows = [
      // Let the jersey hang over the waistband, with room at the hem.
      [0.955, 0, -0.002, 0.175, 0.128],
      [0.968, 0, -0.002, 0.175, 0.128],
      [1.002, 0, 0, 0.168, 0.12],
      [1.047, 0, 0, 0.159, 0.112],
      [1.116, 0, 0, 0.145, 0.105],
      [1.196, 0, 0.001, 0.15, 0.109],
      [1.27, 0, 0.002, 0.165, 0.116],
      [1.345, 0, 0.005, 0.182, 0.126],
      [1.396, 0, 0.005, 0.192, 0.126],
      [1.448, 0, 0, 0.202, 0.115],
      [1.468, 0, -0.001, 0.198, 0.109],
      [1.49, 0, -0.002, 0.188, 0.098],
      [1.511, 0, -0.003, 0.15, 0.087],
      [1.536, 0, -0.004, 0.092, 0.074],
      [1.55, 0, 0, 0.062, 0.062],
    ];
    if (bare) {
      // Stylised athletic chest for the celebration rig only.
      loft(
        p,
        skin,
        rows.map(([y, x, z, w, d]) => [
          y,
          x,
          z,
          w * (1 - 0.09 * gauss(y - 1.15, 0.13)),
          d * 0.92,
        ]),
        (x, y, z, a) => [
          x,
          y,
          z +
            Math.max(0, cos(a)) *
              (0.012 * gauss(y - 1.37, 0.062) * gauss(abs(x) - 0.078, 0.062) +
                0.006 * gauss(y - 1.19, 0.14) -
                0.003 * gauss(x, 0.015)),
        ],
        56,
        48,
      );
      loft(p, skin, [
        [1.48, 0, 0, 0.104, 0.082],
        [1.56, 0, 0, 0.065, 0.061],
        [1.67, 0, 0, 0.066, 0.067],
      ]);
      for (let s of [-1, 1])
        oval(p, skin, s * 0.174, 1.459, 0, 0.073, 0.072, 0.086);
      return;
    }
    const pt = loft(
      p,
      paint,
      rows,
      (x, y, z, a, v) => {
        let f = sin(a),
          k = cos(a),
          w = abs(f),
          d = 0;
        // Uneven cloth tension at the side seams and above the waistband.
        let t = y + 0.017 * sin(a * 3 + 0.8) + 0.055 * x + 0.006 * sin(7 * a);
        d += 0.0042 * gauss(t - 1.05, 0.013) - 0.0031 * gauss(t - 1.067, 0.012);
        d += 0.005 * sin(73 * t + 3 * sin(2 * a)) * gauss(y - 1.12, 0.12);
        d += 0.0035 * sin(a * 14 + y * 4) * gauss(y - 1.04, 0.14);
        d +=
          (0.0028 * sin(62 * y - 9 * f) + 0.0022 * cos(79 * y + 16 * f)) *
          w ** 3;
        d += 0.0033 * sin(22 * a - 11 * y) * gauss(y - 1.25, 0.19) * w;
        d +=
          0.007 *
          Math.max(0, k) *
          gauss(y - 1.367, 0.051) *
          gauss(abs(x) - 0.075, 0.053);
        d += 0.003 * sin(a * 12 + 6 * y) * gauss(y - 1.5, 0.044);
        return [
          x + d * f,
          y + 0.005 * sin(3 * a + 1) * gauss(y - 0.955, 0.035) - 0.012 * x,
          z + d * k + 0.005 * sin(a * 2) * gauss(y - 1.34, 0.15),
        ];
      },
      112,
      112,
      0.92,
      (u, v) => [u, Math.pow(v, 1.25)],
      (x, y, z, a) => {
        const seam = abs(sin(a));
        const fold =
          y + 0.017 * sin(3 * a + 0.8) + 0.055 * x + 0.006 * sin(7 * a);
        return (
          1 -
          0.24 * seam ** 4 -
          0.23 * gauss(fold - 1.066, 0.011) -
          0.19 * gauss(fold - 0.989, 0.009) -
          0.19 * gauss(y - 1.31, 0.09) * seam ** 2 -
          0.18 * gauss(y - 1.525, 0.04) +
          0.13 * sin(73 * fold + 3 * sin(2 * a)) * gauss(y - 1.08, 0.12)
        );
      },
    );
    for (let v of [0.011, 0.017])
      tube(
        p,
        red,
        Array.from({ length: 80 }, (_, i) => pt(i / 80, v)),
        0.0013,
        true,
        92,
      );
    for (let side of [-1, 1]) {
      for (let j of [0, 0.01]) {
        const line = Array.from({ length: 30 }, (_, i) => {
          let v = 0.02 + i * 0.029,
            a = side * (1.16 + j + 0.09 * sin(i * 0.14));
          let [x, y, z] = pt(a / TAU + 0.25, v);
          return [x + side * 0.0007, y, z + 0.0006];
        });
        tube(p, j ? ink : piping, line, j ? 0.0021 : 0.0013);
      }
    }
    loft(
      p,
      skin,
      [
        [1.485, 0, 0, 0.105, 0.078],
        [1.537, 0, 0.002, 0.069, 0.066],
        [1.582, 0, 0.004, 0.058, 0.059],
        [1.635, 0, 0.006, 0.061, 0.062],
        [1.684, 0, 0.002, 0.067, 0.075],
      ],
      undefined,
      52,
      30,
    );
    // standing two-piece collar
    const ring = (u, v) => {
      let a = (u - 0.5) * TAU,
        k = cos(a),
        f = sin(a);
      return [
        f * (0.095 - 0.015 * v),
        1.533 + 0.027 * v - 0.061 * Math.max(k, 0) ** 4,
        k * (0.084 - 0.012 * v + 0.026 * Math.max(k, 0) ** 3) - 0.005,
      ];
    };
    surface(p, ink, ring, 72, 8, undefined, false);
    for (let v of [0.82, 0.93])
      tube(
        p,
        piping,
        Array.from({ length: 60 }, (_, i) => ring(i / 59, v)),
        0.00125,
        false,
        68,
      );
    for (let s of [-1, 1]) {
      let tip = (u, v) => [
        s * (0.014 + 0.07 * u + v * 0.014),
        1.505 + 0.039 * u - 0.046 * v + 0.006 * u * v,
        0.103 - 0.063 * u + 0.031 * v + 0.006 * sin(u * PI),
      ];
      surface(p, ink, tip, 16, 10, undefined, false);
      tube(
        p,
        piping,
        Array.from({ length: 10 }, (_, i) => tip(i / 9, 0.98)),
        0.0014,
      );
      tube(
        p,
        ink,
        [
          [0, 1.425, 0.132],
          [s * 0.005, 1.452, 0.121],
          [s * 0.014, 1.49, 0.105],
        ],
        0.003,
      );
    }
    round(p, piping, 0, 1.443, 0.128, 0.009, 0.016, 0.004, 0.001);
  }
  function trousers(p, rig) {
    // The inner leg seam converges into the seat, hiding the split at the hips.
    const hipRows = [
      [0.852, 0, -0.002, 0.054, 0.018],
      [0.88, 0, -0.006, 0.108, 0.069],
      [0.915, 0, -0.006, 0.146, 0.092],
      [0.95, 0, -0.006, 0.16, 0.11],
      [0.996, 0, 0, 0.158, 0.111],
      [1.012, 0, 0, 0.145, 0.102],
    ];
    const seat = rig ? group(rig.hips, 0, -0.89, 0) : p;
    loft(
      seat,
      red,
      hipRows,
      (x, y, z, a) => [x, y, z + 0.002 * cos(8 * a - 46 * y)],
      64,
      24,
      0.91,
    );
    for (let s of [-1, 1]) {
      const cloth = rig ? new T.Group() : p;
      const legRows = [
        // Keep the centreline used for skinning. Taper the ankle below the
        // calf, relax over the kneecap and widen into the quadriceps.
        [0.119, 0.221, 0, 0.065, 0.08],
        [0.127, 0.218, 0, 0.067, 0.081],
        [0.146, 0.218, 0, 0.064, 0.072],
        [0.175, 0.216, -0.004, 0.062, 0.068],
        [0.218, 0.21, -0.003, 0.052, 0.057],
        [0.281, 0.201, -0.007, 0.056, 0.065],
        [0.358, 0.19, -0.01, 0.066, 0.077],
        [0.405, 0.179, -0.006, 0.065, 0.073],
        [0.467, 0.163, 0.011, 0.058, 0.064],
        [0.519, 0.154, 0.024, 0.065, 0.073],
        [0.558, 0.149, 0.019, 0.067, 0.074],
        [0.647, 0.133, 0.013, 0.077, 0.087],
        [0.751, 0.112, 0.011, 0.09, 0.099],
        [0.829, 0.096, 0.004, 0.092, 0.106],
        [0.88, 0.081, -0.003, 0.101, 0.113],
        [0.925, 0.068, -0.004, 0.109, 0.114],
        [0.966, 0.05, -0.004, 0.116, 0.107],
        [0.995, 0.032, 0, 0.12, 0.103],
      ];
      const leg = loft(
        cloth,
        red,
        legRows,
        (x, y, z, a, v) => {
          const b = sin(a),
            k = cos(a),
            yy = y + 0.018 * cos(a * 2 + s * 1.8) + 0.017 * b;
          let d =
            0.0025 * sin(8 * a + y * 8 + s * 1.2) +
            0.0017 * cos(13 * a - 6 * y);
          d +=
            (0.0048 * sin(130 * yy + 0.7 * s) +
              0.003 * cos(184 * y - 5 * b + 1.2 * s)) *
            gauss(y - 0.168, 0.073);
          d += 0.0057 * sin(87 * yy - s + 2 * sin(a)) * gauss(y - 0.51, 0.079);
          d += 0.0045 * sin(81 * y + 6 * b + 0.6 * s) * gauss(y - 0.849, 0.06);
          d += 0.002 * sin(5 * a + 20 * y);
          const out = x + d * b;
          const v0 = Math.max(0, Math.min(1, (y - 0.838) / 0.107));
          const w0 = v0 * v0 * (3 - 2 * v0);
          const h = Math.max(0, Math.min(1, (y - 0.741) / 0.105));
          const x0 = (1 - h) * out + h * Math.max(0.00001, out);
          const z0 = (z + 0.004) * (1 + 0.095 * w0 * gauss(x0, 0.05)) - 0.004;
          return [
            s * x0,
            y + 0.006 * sin(4 * a) * gauss(y - 0.114, 0.04),
            z0 + d * k + 0.036 * gauss(y - 0.135, 0.04) * Math.max(k, 0),
          ];
        },
        68,
        112,
        0.88,
        undefined,
        (x, y, z, a) => {
          const crease = y + 0.018 * cos(2 * a + 1.8 * s) + 0.017 * sin(a);
          return (
            0.94 -
            0.34 * gauss(x, 0.068) * gauss(y - 0.816, 0.12) -
            0.34 * gauss(y - 0.952, 0.022) +
            0.17 * sin(87 * crease - s + 2 * sin(a)) * gauss(y - 0.51, 0.079) +
            0.16 * sin(130 * crease + 0.7 * s) * gauss(y - 0.168, 0.073)
          );
        },
      );
      for (let i of [0, 0.013, -0.013]) {
        tube(
          cloth,
          i ? piping : ink,
          Array.from({ length: 55 }, (_, j) => {
            const v = 0.012 + j * 0.0175,
              [x, y, z] = leg(0.48 + i, v);
            return [x + s * 0.0004, y, z];
          }),
          i ? 0.00155 : 0.006,
          false,
          78,
        );
      }
      tube(
        cloth,
        red,
        Array.from({ length: 60 }, (_, i) => leg(i / 60, 0.008)),
        0.0016,
        true,
        76,
      );
      if (rig) bindLeg(rig, cloth, s);
      else shoe(p, s);
    }
  }
  function shoe(p, s) {
    const g = group(p, s * 0.219, 0, 0.008);
    g.rotation.y = s * 0.23;
    g.scale.set(0.94, 1, 0.96);
    const sole = [
      [0.009, 0, 0.065, 0.054, 0.128],
      [0.022, 0, 0.06, 0.061, 0.145],
      [0.036, 0, 0.06, 0.062, 0.147],
      [0.05, 0, 0.062, 0.063, 0.145],
      [0.056, 0, 0.06, 0.061, 0.143],
    ];
    loft(
      g,
      white,
      sole,
      (x, y, z) => [
        x * (1 + 0.11 * sin(z * 18)),
        y + 0.018 * gauss(z - 0.207, 0.042),
        z,
      ],
      50,
      16,
      0.73,
    );
    loft(
      g,
      ink,
      sole.slice(0, 3),
      (x, y, z) => [
        x * 1.02 * (1 + 0.11 * sin(z * 18)),
        y * 0.66 + 0.018 * gauss(z - 0.207, 0.042),
        z * 1.009,
      ],
      48,
      9,
      0.73,
    );
    loft(
      g,
      white,
      [
        [0.046, 0, 0.061, 0.061, 0.145],
        [0.075, 0, 0.062, 0.06, 0.14],
        [0.092, 0, 0.057, 0.059, 0.128],
        [0.111, 0, 0.031, 0.057, 0.104],
        [0.137, 0, 0.005, 0.059, 0.08],
        [0.156, 0, -0.012, 0.055, 0.065],
        [0.17, 0, -0.01, 0.053, 0.051],
      ],
      (x, y, z) => [x * (1 + 0.11 * sin(z * 18)), y, z],
      52,
      22,
      0.79,
    );
    for (let d of [-1, 1]) {
      for (let n = 0; n < 3; n++)
        tube(
          g,
          n === 0 ? red : ink,
          [
            [d * (0.053 + n * 0.002), 0.048, -0.043 + n * 0.025],
            [d * (0.06 + n * 0.001), 0.074, -0.002 + n * 0.024],
            [d * (0.055 - n * 0.001), 0.105, 0.041 + n * 0.023],
          ],
          0.005,
        );
      tube(
        g,
        grey,
        [
          [d * 0.064, 0.06, 0.073],
          [d * 0.06, 0.089, 0.092],
          [d * 0.038, 0.098, 0.16],
          [0, 0.091, 0.186],
        ],
        0.002,
      );
      for (let j = 0; j < 6; j++) {
        let z = 0.148 - j * 0.014,
          y = 0.109 + j * 0.009;
        tube(
          g,
          "#ced3df",
          [
            [d * 0.032, y - 0.006, z],
            [0, y + 0.005, z - 0.005],
            [-d * 0.032, y + 0.001, z - 0.014],
          ],
          0.0035,
          false,
          10,
        );
      }
      for (let j = 0; j < 6; j++)
        oval(g, grey, d * 0.039, 0.009, -0.042 + j * 0.042, 0.01, 0.009, 0.011);
    }
    round(g, red, 0, 0.147, 0.084, 0.026, 0.014, 0.007, 0.002);
  }
  function bat(p) {
    const g = group(p, -0.209, 1.109, 0.339);
    g.rotation.set(-0.428, -0.115, -0.05, "ZXY");
    const wood = tex(256, 1024, (c, w, h) => {
      c.fillStyle = "#eac48a";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 170; i++) {
        let x = rand() * w;
        c.strokeStyle = rand() > 0.5 ? "#8343102a" : "#fff6ca50";
        c.lineWidth = rand() * 1.3;
        c.beginPath();
        c.moveTo(x, 0);
        c.bezierCurveTo(
          x + rand() * 8,
          350,
          x - rand() * 6,
          780,
          x + rand() * 4,
          1024,
        );
        c.stroke();
      }
      for (let i = 0; i < 10; i++) c.fillRect(i * 26, 0, 0.85, h);
    });
    const decal = tex(256, 700, (c, w, h) => {
      c.fillStyle = ink;
      c.fillRect(0, 0, w, h);
      const stripe = (y, col, th) => {
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(w, y - 90);
        c.lineTo(w, y - 90 + th);
        c.lineTo(0, y + th);
        c.fill();
      };
      stripe(95, red, 83);
      stripe(192, piping, 9);
      stripe(581, red, 79);
      stripe(550, piping, 11);
      stripe(680, "#b30621", 20);
      c.translate(128, 349);
      c.rotate(-PI / 2);
      c.textAlign = "center";
      c.fillStyle = "white";
      c.font = "italic 900 175px Arial";
      c.fillText("BA", 0, 40, 265);
      c.fillStyle = piping;
      c.font = "bold 29px Arial";
      c.fillText("S P O R T S", 0, 87);
    });
    round(g, wood, 0, 0.57, 0, 0.11, 0.598, 0.052, 0.01);
    mesh(g, new T.PlaneGeometry(0.096, 0.245), decal, 0, 0.424, 0.0264);
    round(g, ink, 0, 0.855, 0, 0.108, 0.012, 0.051, 0.004);
    round(g, piping, 0, 0.847, 0, 0.109, 0.004, 0.052, 0.001);
    round(g, red, 0, 0.303, -0.027, 0.09, 0.018, 0.003, 0.001);
    round(g, ink, 0, 0.664, 0.026, 0.046, 0.014, 0.002, 0.001);
    round(g, piping, 0, 0.675, 0.026, 0.046, 0.004, 0.002, 0.001);
    mesh(g, new T.CylinderGeometry(0.017, 0.016, 0.29, 24), ink, 0, 0.145, 0);
    for (let i = 0; i < 52; i++) {
      const b = mesh(
        g,
        new T.TorusGeometry(0.0169, 0.0013, 6, 18),
        i % 9 === 0 ? piping : "#333b4c",
        0,
        0.004 + i * 0.0051,
        0,
      );
      b.rotation.x = PI / 2;
    }
    for (const y of [0.004, 0.011, 0.247, 0.262])
      mesh(g, new T.CylinderGeometry(0.019, 0.019, 0.009, 28), red, 0, y, 0);
    return g;
  }
  function glove(bat, s, rigged = false) {
    const g = group(bat, 0, rigged ? 0 : s === -1 ? 0.192 : 0.083, 0);
    // Padded palms and four independently wrapped finger rolls encircling the grip.
    const side = s === 1 ? 1 : -1;
    oval(g, "#e0dcd7", 0.012 * side, 0, 0, 0.045, 0.052, 0.04);
    round(g, ink, 0.03 * side, 0.001, 0.001, 0.036, 0.094, 0.081, 0.016);
    for (let j = 0; j < 4; j++) {
      const y = (j - 1.5) * 0.023;
      let t = group(g, 0, y, 0);
      t.rotation.z = side * 0.073;
      for (let k = 0; k < 3; k++) {
        const a = (k - 1) * 0.76;
        const pad = round(
          t,
          white,
          side * (0.01 + 0.044 * sin(a)),
          0,
          0.009 + 0.035 * cos(a),
          0.035,
          0.0226,
          0.026,
          0.01,
        );
        pad.rotation.y = side * a;
        if (k === 1)
          round(
            t,
            j === 0 ? red : ink,
            side * 0.012,
            0,
            0.058,
            0.015,
            0.003,
            0.0015,
            0.0007,
          );
      }
      round(t, white, side * 0.052, 0, 0.004, 0.021, 0.021, 0.035, 0.007);
    }
    oval(
      g,
      white,
      -0.021 * side,
      0.017,
      0.031,
      0.021,
      0.038,
      0.017,
    ).rotation.z = -0.69 * side;
    round(g, red, -side * 0.031, 0.03, 0.043, 0.014, 0.005, 0.003, 0.001);
  }
  function arm(p, s, bat, rig) {
    const left = s === -1;
    const a = [s * 0.184, 1.457, left ? 0.01 : 0.012],
      b = left ? [-0.305, 1.144, 0.102] : [0.21, 1.135, 0.17];
    const target = rig
      ? V(0, -0.32, 0)
      : bat.localToWorld(V(s * 0.014, left ? 0.19 : 0.084, 0.004));
    const elbow = rig ? [0, 0, 0] : b;
    if (rig) target.copy(rig.wristRest);
    const d = target
        .clone()
        .sub(V(...elbow))
        .normalize(),
      wrist = target.clone().addScaledVector(d, -0.082).toArray();
    const shoulder = rig ? group(p, a[0], a[1] - 0.91, a[2]) : p;
    const hinge = rig ? group(shoulder, ...rig.elbowRest) : p;
    const forearm = rig ? group(hinge) : p;
    let u = rig
        ? frame(shoulder, [0, 0, 0], rig.elbowRest.toArray())
        : frame(p, a, b),
      l = u.L;
    loft(
      u,
      skin,
      [
        [0.04, 0, 0, 0.054, 0.055],
        [l * 0.43, 0, 0, 0.051, 0.053],
        [l * 0.59, 0, 0.003, 0.052, 0.057],
        [l * 0.72, 0, 0.003, 0.048, 0.051],
        [l * 0.89, 0, 0, 0.039, 0.041],
        [l, 0, 0, 0.038, 0.037],
      ],
      undefined,
      40,
      30,
    );
    oval(hinge, skin, ...elbow, 0.039, 0.04, 0.04);
    // A rounded sleeve cap follows the deltoid into a fitted cuff.
    const sleeveRows = [
      [-0.038, 0, 0, 0.016, 0.025],
      [-0.032, 0, 0, 0.036, 0.049],
      [-0.014, 0, 0, 0.052, 0.059],
      [0.015, 0, 0, 0.064, 0.071],
      [0.053, 0, 0, 0.067, 0.073],
      [0.098, 0, 0, 0.062, 0.065],
      [0.137, 0, 0, 0.06, 0.062],
      [0.15, 0, 0, 0.06, 0.061],
      [0.156, 0, 0, 0.058, 0.06],
    ];
    if (bare) oval(shoulder, skin, 0, -0.048, 0, 0.069, 0.102, 0.074);
    else {
      const sleeve = loft(
        u,
        waving ? white : kit.shoulder,
        sleeveRows,
        (x, y, z, a) => {
          const d =
            0.0026 * sin(7 * a + 9 * y) +
            0.0023 * cos(a * 4 + 74 * y) * gauss(y - 0.12, 0.04);
          return [x + d * sin(a), y, z + d * cos(a)];
        },
        56,
        41,
      );
      for (let [k, v] of [
        [0.84, 0.0014],
        [0.9, 0.0055],
        [0.962, 0.002],
      ])
        tube(
          u,
          k === 0.9 ? red : piping,
          Array.from({ length: 48 }, (_, j) => sleeve(j / 48, k)),
          v,
          true,
          60,
        );
    }
    let f = frame(forearm, elbow, wrist);
    loft(
      f,
      skin,
      [
        [0, 0, 0, 0.038, 0.037],
        [f.L * 0.13, 0, 0, 0.042, 0.04],
        [f.L * 0.28, 0, 0.002, 0.045, 0.044],
        [f.L * 0.43, 0, 0.002, 0.042, 0.04],
        [f.L * 0.71, 0, 0, 0.033, 0.03],
        [f.L, 0, 0, 0.029, 0.026],
      ],
      undefined,
      42,
      34,
    );
    const g = frame(
      forearm,
      V(...wrist)
        .addScaledVector(d, -0.033)
        .toArray(),
      target.toArray(),
    );
    loft(
      g,
      ink,
      [
        [0, 0, 0, 0.035, 0.035],
        [0.006, 0, 0, 0.042, 0.042],
        [0.058, 0, 0, 0.042, 0.042],
        [0.072, 0, 0, 0.04, 0.042],
        [0.1, 0, 0, 0.032, 0.031],
      ],
      undefined,
      32,
      17,
    );
    g.scale.set(0.86, 1, 0.86);
    for (let [y, h, m] of [
      [0.008, 0.006, piping],
      [0.024, 0.016, red],
      [0.041, 0.007, white],
      [0.065, 0.02, white],
    ])
      mesh(g, new T.CylinderGeometry(0.045, 0.045, h, 36), m, 0, y, 0);
    if (!rig) {
      glove(bat, s);
      return;
    }
    const hand = group(hinge, ...rig.wristRest);
    if ((batting || keeper) && !(salute && left)) glove(hand, s, true);
    else if (
      official ||
      (name === "BUMRAH" && (mode === "bowl" || mode === "bumrah"))
    ) {
      // Spread the fingers slightly so the palms read clearly in the cutaway.
      oval(hand, skin, 0, -0.012, 0, 0.042, 0.058, 0.025);
      oval(
        hand,
        skin,
        -s * 0.036,
        -0.015,
        0.011,
        0.015,
        0.036,
        0.016,
      ).rotation.z = -s * 0.53;
      for (let i = 0; i < 4; i++) {
        const h = [0.035, 0.04, 0.037, 0.03][i],
          x = (i - 1.5) * s * 0.019;
        const finger = oval(
          hand,
          skin,
          x,
          -0.039 - h * 0.8,
          0.007,
          0.0097,
          h,
          0.011,
        );
        finger.rotation.set(-0.21, 0, x * 4);
      }
    } else {
      oval(hand, skin, 0, -0.006, 0, 0.038, 0.055, 0.03);
      oval(hand, skin, -s * 0.032, -0.008, 0.011, 0.017, 0.032, 0.016);
      for (let i = 0; i < 4; i++)
        oval(
          hand,
          skin,
          (i - 1.5) * 0.016,
          -0.046,
          0.01,
          0.009,
          0.033 - 0.003 * abs(i - 1),
          0.013,
        ).rotation.x = -0.38;
    }
    rig.arms.push(shoulder);
    rig.elbows.push(hinge);
    rig.forearms.push(forearm);
    rig.gloves.push(hand);
    pack(u);
    pack(forearm);
    pack(hand);
  }
  // Alternate hands are built once, on the first wicket. The delivery
  // keeps its original packed hands and fingertip attachment unchanged.
  function pumpHand(hand, i) {
    const s = i ? 1 : -1,
      rest = hand.children[0],
      palm = group(hand);
    oval(palm, skin, 0, -0.01, 0, 0.043, 0.052, 0.028);
    const thumb = group(palm, -s * 0.032, -0.008, 0.014);
    oval(palm, skin, -s * 0.024, -0.009, 0.013, 0.019, 0.026, 0.019);
    oval(thumb, skin, 0, -0.021, 0.006, 0.015, 0.033, 0.016);
    const fingers = [];
    for (let j = 0; j < 4; j++) {
      const knuckle = group(palm, (j - 1.5) * 0.018, -0.045, 0.003);
      const len = [0.032, 0.038, 0.036, 0.028][j];
      oval(knuckle, skin, 0, -len * 0.5, 0, 0.0105, len * 0.63, 0.012);
      const tip = group(knuckle, 0, -len, 0);
      oval(tip, skin, 0, -len * 0.42, 0, 0.009, len * 0.55, 0.011);
      fingers.push({ knuckle, tip });
    }
    return { rest, palm, thumb, fingers };
  }
  function portrait(p) {
    const h = group(p, 0, 1.651, 0.022);
    h.rotation.y = 0.28;
    h.rotation.x = 0.022;
    const face = group(h);
    face.scale.set(0.692, 0.678, 0.768);
    kohliHead(face, true);
    const front = face.children[0];
    front.material.emissive.set("#454545");
    const verts = front.geometry.attributes.position;
    for (let i = 0; i < verts.count; i++) {
      const z = verts.getZ(i),
        y = verts.getY(i);
      const amount = Math.max(0, z - 0.129);
      verts.setZ(i, z - amount * 0.23);
    }
    front.geometry.computeVertexNormals();
    // Reduce the forehead cap on the old mesh and add swept, tapered locks.
    face.children[4].scale.set(0.099, 0.053, 0.077);
    face.children[3].scale.set(0.116, 0.144, 0.11);
    face.children[3].position.set(0, 0.087, -0.038);
    loft(
      face,
      "#171214",
      [
        [-0.044, 0, -0.061, 0.05, 0.026],
        [-0.035, 0, -0.065, 0.067, 0.042],
        [0.008, 0, -0.068, 0.089, 0.066],
        [0.05, 0, -0.056, 0.1, 0.09],
        [0.12, 0, -0.047, 0.112, 0.103],
        [0.16, 0, -0.04, 0.097, 0.094],
      ],
      undefined,
      48,
      38,
    );
    if (!protectedHead && mode !== "field")
      for (let i = 0; i < 50; i++) {
        let a = (i / 49) * 2.76 - 1.38;
        let line = [];
        for (let j = 0; j <= 8; j++) {
          let y = 0.01 + j * 0.022,
            u = a + 0.07 * j;
          let w = Math.sqrt(1 - ((y - 0.087) / 0.144) ** 2);
          line.push([0.1165 * w * sin(u), y, -0.038 - 0.1105 * w * cos(u)]);
        }
        tube(face, i % 2 ? "#211916" : "#0e0d0e", line, 0.0016, false, 10);
      }
    for (let s of [-1, 1]) {
      const ear = group(face, s * 0.117, 0.025, 0.001);
      let edge = [];
      for (let i = 0; i < 30; i++) {
        let a = (i / 30) * TAU;
        edge.push([s * 0.015 * cos(a), 0.034 * sin(a), 0.013]);
      }
      tube(ear, "#bc7854", edge, 0.0035, true, 30);
      oval(ear, "#995339", s * 0.005, 0, 0.005, 0.008, 0.019, 0.012);
    }
    if (!protectedHead && mode !== "field")
      for (let j = 0; j < 165; j++) {
        const x = (rand() * 2 - 1) * 0.088,
          r = rand(),
          z = 0.016 + r * 0.065,
          base = 0.177 - 0.036 * (x / 0.098) ** 2;
        const len = 0.026 + rand() * 0.018;
        let a = V(x, base, z),
          b = V(x - 0.009, base + len * 0.82, z - 0.004),
          d = V(x - 0.018, base + len, z - 0.045),
          e = V(x - 0.022, base + len * 0.64, z - 0.085);
        let curve = new T.CubicBezierCurve3(a, b, d, e);
        const radius = 0.002 + rand() * 0.005;
        surface(
          face,
          ["#110e0c", "#1b1411", "#271c16", "#1b1614"][j % 4],
          (u, v) => {
            const t = curve.getPoint(v),
              w = radius * (1 - 0.96 * v * v);
            return [
              t.x + w * cos(TAU * u),
              t.y + w * sin(TAU * u),
              t.z + 0.5 * w * sin(TAU * u),
            ];
          },
          6,
          8,
        );
      }
    return h;
  }
  // Bake decorative geometry into one vertex-coloured surface per rigid part.
  // Preserve photo, printed jersey, willow and bat label maps as separate draws.
  function pack(p) {
    p.updateWorldMatrix(true, true);
    const inverse = p.matrixWorld.clone().invert();
    const pieces = [],
      printed = [];
    p.traverse((o) => {
      if (!o.isMesh) return;
      const geo = o.geometry;
      geo.applyMatrix4(
        new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld),
      );
      if (o.material.map) {
        printed.push([geo, o.material]);
        return;
      }
      if (!geo.index)
        geo.setIndex(
          Array.from({ length: geo.attributes.position.count }, (_, i) => i),
        );
      const colors = new Float32Array(3 * geo.attributes.position.count);
      const shade = geo.attributes.color;
      for (let j = 0; j < colors.length; j += 3) {
        o.material.color.toArray(colors, j);
        if (shade) {
          const tone = shade.getX(j / 3);
          colors[j] *= tone;
          colors[j + 1] *= tone;
          colors[j + 2] *= tone;
        }
      }
      geo.setAttribute("color", new T.BufferAttribute(colors, 3));
      geo.deleteAttribute("uv");
      pieces.push(geo);
    });
    p.clear();
    for (const [geo, m] of printed) mesh(p, geo, m);
    if (!pieces.length) return;
    const joined = mergeGeometries(pieces);
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.75,
      side: T.DoubleSide,
    });
    return mesh(p, joined, material);
  }
  function joint(p, ...xyz) {
    const node = new T.Bone();
    node.position.set(...xyz);
    p.add(node);
    return node;
  }
  function pads(knee, s) {
    const p = group(knee, 0, 0, -0.013);
    p.name = "Shin guard";
    p.rotation.x = 0.133;
    // The guard and buckles share the shin transform. Recess the channels
    // between the rolls and curve the edges around the calf.
    round(p, grey, 0, -0.164, 0.084, 0.139, 0.428, 0.057, 0.026);
    for (let j = -3; j <= 3; j++) {
      const z = 0.119 - 0.002 * j * j;
      const height = 0.325 - 0.003 * abs(j);
      const roll = round(
        p,
        white,
        j * 0.02,
        -0.208,
        z,
        0.021,
        height,
        0.036,
        0.01,
      );
      roll.rotation.y = j * 0.15;
      const cap = round(
        p,
        white,
        j * 0.021,
        0.056,
        z,
        0.022,
        0.126 - 0.004 * j * j,
        0.039,
        0.01,
      );
      cap.rotation.y = j * 0.15;
    }
    for (let j = 0; j < 3; j++)
      round(
        p,
        white,
        0,
        0.009 - 0.033 * j,
        0.124,
        0.158 - 0.004 * j,
        0.034,
        0.05,
        0.016,
      );
    round(p, ink, 0, 0.064, 0.14, 0.054, 0.021, 0.005, 0.002);
    round(p, piping, 0, 0.064, 0.143, 0.034, 0.005, 0.002, 0.001);
    for (let y of [-0.093, -0.268]) {
      const r = y > -0.15 ? 0.072 : 0.059;
      const pts = Array.from({ length: 32 }, (_, i) => [
        r * sin((TAU * i) / 32),
        y,
        (r + 0.01) * cos((TAU * i) / 32),
      ]);
      tube(p, white, pts, 0.01, true, 36);
      round(p, grey, s * (r + 0.009), y, 0, 0.01, 0.028, 0.055, 0.005);
    }
    pack(p);
  }
  function bindLeg(rig, cloth, s) {
    // Smooth the fabric across each knee while the shin guard stays rigid.
    const thigh = joint(rig.root, s * rig.hipWidth, 0.91, 0);
    const knee = joint(thigh, 0, -0.43, 0.052);
    const boot = joint(knee, 0, -0.384, -0.052);
    rig.legs.push(thigh);
    rig.knees.push(knee);
    rig.boots.push(boot);
    const src = pack(cloth),
      geo = src.geometry;
    const pos = geo.attributes.position,
      indices = [],
      weights = [];
    const blend = (x, a, b) => T.MathUtils.smoothstep(x, a, b);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const cuff = blend(y, 0.11, 0.5),
        waist = blend(y, 0.53, 0.92);
      const shift =
        (0.221 - 0.154) * (1 - cuff) + (0.154 - rig.hipWidth) * (1 - waist);
      pos.setXYZ(
        i,
        x - s * shift,
        y - 0.034 * gauss(y - 0.525, 0.18),
        z + 0.029 * gauss(y - 0.515, 0.18),
      );
      const ankle = 1 - blend(y, 0.125, 0.22),
        bend = blend(y, 0.445, 0.585),
        hip = blend(y, 0.765, 0.938);
      indices.push(0, 1, 2, 3);
      weights.push(ankle, 1 - ankle - bend, bend - hip, hip);
    }
    geo.computeVertexNormals();
    geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
    geo.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
    const pants = new T.SkinnedMesh(geo, src.material);
    rig.root.add(pants);
    rig.root.updateMatrixWorld(true);
    pants.bind(new T.Skeleton([boot, knee, thigh, rig.hips]));
    pants.frustumCulled = false;
    pants.castShadow = true;
    const sole = group(boot, -s * 0.219, -0.1, -0.008);
    shoe(sole, s);
    pack(sole);
    if (batting || keeper) pads(knee, s);
  }
  // Leave hair untouched. Square off the shell slightly over fuller hairstyles.
  function crown(segments, extent) {
    const geo = new T.SphereGeometry(1, 32, segments, 0, TAU, 0, PI * extent);
    if (kohli) return geo;
    const a = geo.attributes.position;
    for (let i = 0; i < a.count; i++) {
      a.setXYZ(i, sp(a.getX(i), 0.7), sp(a.getY(i), 0.72), sp(a.getZ(i), 0.7));
    }
    geo.computeVertexNormals();
    return geo;
  }
  function helmet(h) {
    const shell = new T.MeshStandardMaterial({
      color: kit.helmet,
      metalness: 0.29,
      roughness: 0.33,
    });
    mesh(h, crown(16, 0.55), shell, 0, 0.08, -0.006).scale.set(
      0.107,
      0.121,
      0.127,
    );
    round(h, shell, 0, 0.074, 0.091, 0.204, 0.016, 0.17, 0.008);
    for (let s of [-1, 1]) {
      round(h, shell, s * 0.092, 0.042, -0.008, 0.035, 0.115, 0.115, 0.014);
      for (let y of [0.011, 0.058])
        oval(h, grey, s * 0.112, y, -0.014, 0.004, 0.007, 0.007);
      tube(
        h,
        "#53637d",
        [
          [s * 0.106, 0.029, 0.005],
          [s * 0.102, -0.012, 0.06],
          [s * 0.072, -0.066, 0.133],
        ],
        0.005,
      );
      tube(
        h,
        "#6a7590",
        [
          [s * 0.06, -0.068, 0.144],
          [s * 0.065, -0.004, 0.146],
        ],
        0.0025,
      );
    }
    for (let y of [-0.066, -0.035, -0.004]) {
      tube(
        h,
        "#526179",
        [
          [-0.104, y, 0.032],
          [-0.092, y, 0.106],
          [-0.061, y, 0.142],
          [0, y, 0.148],
          [0.061, y, 0.142],
          [0.092, y, 0.106],
          [0.104, y, 0.032],
        ],
        0.0035,
      );
    }
    oval(h, piping, 0, 0.113, 0.116, 0.013, 0.013, 0.002);
  }
  function attachFace(head) {
    const face = rosterFace(head, name, number, skin, protectedHead, mode);
    // Fit the whole head as a unit. Leave the original facial geometry intact.
    face.scale.setScalar(
      name === "BUMRAH"
        ? 1
        : name === "DHONI"
          ? 0.706
          : name === "GANGULY"
            ? 0.71
            : 0.69,
    );
    return face;
  }
  const root = new T.Group();
  root.name = name + " " + number + " / " + mode;
  // The approved pose is a two-handed bat hold. Bowlers use the same
  // articulated body with a cricket ball in the studio.
  if (studio && !bowler) {
    trousers(root);
    body(root);
    if (kohli) portrait(root);
    const stick = bat(root);
    root.updateMatrixWorld(true);
    for (const s of [-1, 1]) arm(root, s, stick);
    pack(root);
    if (!kohli) {
      const head = group(root, 0, 1.651, 0.022);
      head.rotation.set(0.022, 0.22, 0);
      attachFace(head);
    }
    parent.add(root);
    return { root, studioFit: true };
  }
  const torso = joint(root, 0, 0.91, 0),
    hip = joint(root, 0, 0.89, 0);
  const rig = {
    root,
    body: torso,
    hips: hip,
    arms: [],
    elbows: [],
    forearms: [],
    gloves: [],
    legs: [],
    knees: [],
    boots: [],
    hand: 1,
    hipWidth: 0.096,
    elbowRest: V(0, -0.296, 0.018),
    wristRest: V(0, -0.296, 0.14),
    detailed: true,
    raising,
    waving,
  };
  const top = group(torso, 0, -0.91, 0);
  body(top);
  pack(top);
  const head = kohli ? portrait(torso) : group(torso, 0, 1.651, 0.022);
  head.position.y -= 0.91;
  head.rotation.set(0, 0, 0);
  rig.head = head;
  if (protectedHead) helmet(head);
  else if (mode === "field") {
    mesh(head, crown(14, 0.51), kit.helmet, 0, 0.073, -0.009).scale.set(
      kohli ? 0.098 : 0.104,
      kohli ? 0.106 : 0.111,
      0.119,
    );
    round(head, piping, 0, 0.076, 0.098, 0.154, 0.012, 0.12, 0.006);
  }
  pack(head);
  const face = !kohli && attachFace(head);
  if (face && (mode === "bowl" || mode === "pump")) {
    rig.preparePump = () => {
      rig.pumpHands = rig.gloves.map(pumpHand);
      const mouth = group(face, 0, -0.037, 0.15);
      oval(mouth, "#6e3027", 0, 0, 0, 0.039, 0.031, 0.008);
      oval(mouth, "#2b1116", 0, 0, 0.004, 0.034, 0.025, 0.007);
      oval(mouth, "#e3d5bd", 0, 0.015, 0.009, 0.025, 0.005, 0.003);
      oval(mouth, "#ae5553", 0, -0.015, 0.009, 0.021, 0.006, 0.003);
      pack(mouth);
      rig.shout = mouth;
    };
  }
  trousers(root, rig);
  loft(
    hip,
    red,
    [
      [0.016, 0, 0, 0.157, 0.107],
      [0.068, 0, 0, 0.16, 0.108],
      [0.103, 0, 0.006, 0.143, 0.094],
      [0.135, 0, 0.011, 0.116, 0.073],
    ],
    undefined,
    44,
    14,
  );
  pack(hip);
  for (let s of [-1, 1]) arm(torso, s, null, rig);
  if (batting) {
    rig.blade = group(torso);
    const stick = bat(rig.blade);
    // Preserve the match pivot and the existing scoring surface along the blade.
    stick.position.set(0, -0.137, 0);
    stick.quaternion.identity();
    stick.scale.y = 1.064;
    pack(rig.blade);
  }
  if (salute) rig.salute = makeSalute(torso);
  for (let i = 0; i < 2; i++) rig.legs[i].rotation.z = (i ? 1 : -1) * 0.13;
  if (studio && bowler) {
    rig.studioFit = true;
    rig.head.rotation.y = 0.18;
    rig.arms[0].rotation.z = -0.15;
    rig.arms[1].rotation.set(-0.36, 0, 0.22);
    rig.elbows[1].rotation.x = -1.15;
    const ball = group(rig.gloves[1], 0, -0.015, 0.046);
    oval(ball, white, 0, 0, 0, 0.037, 0.037, 0.037);
    for (const offset of [-0.003, 0, 0.003])
      mesh(
        ball,
        new T.TorusGeometry(0.037, 0.001, 5, 32),
        "#9e7264",
        offset,
        0,
        0,
      ).rotation.y = PI / 2;
    pack(ball);
  }
  const shadow = mesh(
    root,
    new T.CircleGeometry(1, 24),
    new T.MeshBasicMaterial({
      color: 0x061518,
      transparent: true,
      opacity: 0.33,
    }),
    0,
    0.018,
    0,
  );
  shadow.rotation.x = -PI / 2;
  shadow.scale.set(0.37, 0.29, 1);
  shadow.castShadow = false;
  parent.add(root);
  return rig;
}
