import * as T from "three";
import portrait from "./bumrah-reference.webp";
export const bumrahTexture = new T.TextureLoader().load(portrait);
bumrahTexture.colorSpace = T.SRGBColorSpace;
bumrahTexture.anisotropy = 8;

// Horizontal sections measured on the supplied 1178 × 690 photograph.
// Row, left and right landmarks in pixels, then front, side and back in mm.
// The jaw draws forward as it narrows, leaving room for the existing neck.
// prettier-ignore
const sections=[
 [37,590,590,-3,-3,-3],[38,570,604,4,0,-10],[42,553,622,27,-3,-34],[49,533,639,42,-6,-53],
 [59,521,657,56,-9,-70],[76,508,674,69,-12,-87],[96,497,691,78,-14,-99],
 [119,489,702,82,-16,-109],[138,487,706,78,-17,-114],
 [157,488,705,76,-18,-116],[175,490,701,76,-18,-116],
 [187,493,698,76,-18,-115],[198,497,694,74,-18,-113],
 [209,498,689,72,-17,-110],[221,498,687,73,-16,-107],
 [235,498,686,74,-14,-102],[250,497,685,74,-11,-96],
 [264,497,684,75,-9,-90],[277,499,681,76,-7,-84],
 [293,504,676,76,-4,-75],[303.9,509,672,76,-1,-65],[304.1,509,672,76,-1,-65],[308,511,670,76,0,-62],
 [324,520,660,75,6,-44],[339,530,649,75,15,-23],
 [350,537,639,74,23,-7],[362,547,626,73,34,11],
 [371,558,614,70,45,24],[377,572,605,65,53,43],[379,583,595,60,56,52],[380,589,589,56,56,56]
];
const bell = (x, y, cx, cy, w, h) =>
  Math.exp(-(((x - cx) / w) ** 2 + ((y - cy) / h) ** 2));
function relief(x, y) {
  const d = Math.abs(x - 592);
  return (
    15 * bell(x, y, 591, 234, 16, 43) +
    12 * bell(x, y, 591, 259, 22, 16) +
    7 * bell(d, y, 20, 263, 12, 11) +
    5 * bell(d, y, 45, 186, 36, 14) -
    6 * bell(d, y, 43, 210, 26, 13) +
    6 * bell(d, y, 57, 239, 30, 23) +
    7 * bell(x, y, 590, 290, 45, 15) +
    4 * bell(x, y, 590, 317, 36, 9) +
    6 * bell(x, y, 589, 351, 38, 18)
  );
}
function surface(parent, name, across, down, sample, tint = 0xffffff) {
  const xyz = [],
    tex = [],
    index = [],
    rgb = [];
  for (let j = 0; j <= down; j++)
    for (let i = 0; i <= across; i++) {
      const [x, y, z, u, v, shade = 1] = sample(i / across, j / down);
      xyz.push(x * 0.001, y * 0.001, z * 0.001);
      rgb.push(shade, shade, shade);
      tex.push(u / 1178, 1 - v / 690);
      if (i && j) {
        const k = j * (across + 1) + i;
        index.push(k - across - 2, k - 1, k, k - across - 2, k, k - across - 1);
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(tex, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const m = new T.MeshStandardMaterial({
    vertexColors: true,
    map: bumrahTexture,
    color: tint,
    roughness: 0.87,
    emissiveMap: bumrahTexture,
    emissive: 0x424242,
    side: T.DoubleSide,
  });
  const mesh = new T.Mesh(g, m);
  mesh.name = name;
  parent.add(mesh);
}
export function bumrahHead(head, field = false, match = false) {
  const detail = field ? 1 : 3;
  function ring(j) {
    const k = j * (sections.length - 1),
      i = Math.min(Math.floor(k), sections.length - 2);
    return sections[i].map((v, l) =>
      T.MathUtils.lerp(v, sections[i + 1][l], k - i),
    );
  }
  const border = (y) =>
    1.18 +
    0.215 * (1 - T.MathUtils.smoothstep(y, 118, 184)) +
    0.11 * T.MathUtils.smoothstep(y, 180, 227) +
    0.045 * Math.sin(y * 0.062);

  // The photograph stops near the temples. Map the rest of each section
  // by arc length so the short hair continues around the sides of the head.
  const height = (y) =>
    26 + (209 - y) * 0.702 - (field ? Math.max(0, 147 - y) * 0.38 : 0);
  surface(
    head,
    "Bumrah portrait",
    field ? 32 : 82,
    (sections.length - 1) * detail,
    (i, j) => {
      const [y, l, r, front, side] = ring(j),
        edge = border(y),
        a = (i - 0.5) * 2 * edge;
      const x = l + (r - l) * (0.5 + 0.5 * Math.sin(a)),
        c = Math.max(0, Math.cos(a));
      const z =
        side +
        (front - side) * Math.pow(c, 0.79) +
        relief(x, y) * c * T.MathUtils.smoothstep(r - l, 0, 28);
      // Close the photographed smile for the bowler's focused match expression.
      let v = y;
      if (match && y > 272 && y < 348) {
        const weight = T.MathUtils.smoothstep(50 - Math.abs(x - 590), 0, 14);
        const lip = y < 304 ? 272 + (y - 272) * 0.51 : 315 + (y - 304) * 0.75;
        v += (lip - y) * weight;
      }
      const f = Math.pow(Math.abs(a) / edge, 3.5);
      const u = x + Math.sign(a) * f * (r - l) * (0.496 - 0.5 * Math.sin(edge));
      const hair = 1 - T.MathUtils.smoothstep(y, 105, 148);
      return [
        (x - 591) * 0.736,
        height(y),
        z,
        u,
        v,
        (1 - 0.88 * f) * (1 - 0.58 * hair),
      ];
    },
    0xe5deda,
  );
  // Extend the cropped hair around the occiput using the texture at the
  // crown. Keep it clear of the collar and taper towards the beard below.
  const fold = (n) => Math.abs((n % 2) - 1);
  surface(
    head,
    "Bumrah hair and nape",
    field ? 32 : 84,
    (sections.length - 1) * detail,
    (i, j) => {
      const [y, l, r, front, side, back] = ring(j),
        edge = border(y),
        a = edge + (2 * Math.PI - 2 * edge) * i,
        c = Math.cos(a);
      const x = l + (r - l) * (0.5 + 0.5 * Math.sin(a));
      const z =
        side +
        (c > 0
          ? (front - side) * Math.pow(c, 0.79) +
            relief(x, y) * c * T.MathUtils.smoothstep(r - l, 0, 28)
          : (side - back) * c);
      const u = 538 + 110 * fold(i * 4 + 0.08 * Math.sin(y * 0.046 + 5 * a));
      const v =
        61 +
        48 *
          fold(
            1 + y * 0.018 + 0.17 * Math.sin(a * 4) + 0.05 * Math.sin(y * 0.11),
          );
      const fade =
        T.MathUtils.smoothstep(y, 118, 202) *
        (1 - T.MathUtils.smoothstep(y, 202, 250));
      const shade = 0.22 + 0.19 * fade + 0.06 * Math.sin(6 * a + y * 0.07) ** 2;
      return [(x - 591) * 0.736, height(y), z, u, v, shade];
    },
    0xb8ada9,
  );
  for (const s of [-1, 1]) {
    surface(
      head,
      "Bumrah ear",
      field ? 10 : 24,
      field ? 10 : 20,
      (i, j) => {
        const a = (i - 0.5) * Math.PI * 2,
          b = j * Math.PI;
        const u = Math.sin(a) * Math.sin(b),
          v = Math.cos(b);
        return [
          s * (73 + v * 2) + u * 11,
          9 + v * 25,
          -9 + 10 * Math.cos(a) * Math.sin(b) - s * u * 5,
          (s < 0 ? 486 : 694) + u * (s < 0 ? 9 : 6) + s * 4 * v,
          (s < 0 ? 230 : 240) - v * 30,
        ];
      },
      0xb89d90,
    );
  }
}
