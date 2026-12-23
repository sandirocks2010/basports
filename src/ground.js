import * as T from "three";
import squareURL from "./wicket-square.webp";
import { clamp } from "./common.js";
import { texture } from "./stadium.js";

// All paint, wear and cut lengths are measured in metres, independent of quality.
export const squareWidth = 13.5,
  squareLength = 23.8;
export const outfieldRadius = 84;
function seeded(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function noise(random) {
  const table = Float32Array.from({ length: 65536 }, () => random() - 0.5);
  const sample = (x, y) => table[(x & 255) + ((y & 255) << 8)];
  return (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y);
    x -= i;
    y -= j;
    return (
      (sample(i, j) * (1 - x) + sample(i + 1, j) * x) * (1 - y) +
      (sample(i, j + 1) * (1 - x) + sample(i + 1, j + 1) * x) * y
    );
  };
}
const edge = (a, b, x) => T.MathUtils.smoothstep(x, a, b);

// Alternating roller passes on the oval, shorter parallel cuts on the square.
// Cache one map per quality, with no procedural work in the frame loop.
export function mow(c, w, h) {
  const rand = seeded(3421),
    field = noise(rand);
  const image = c.createImageData(w, h),
    data = image.data;
  const span = 2 * outfieldRadius;
  const stripes = new Float32Array(w),
    lanes = new Float32Array(w);
  for (let x = 0; x < w; x++) {
    const u = ((x + 0.5) / w - 0.5) * span;
    stripes[x] = Math.tanh(Math.cos((u * Math.PI) / 6.25) * 7);
    lanes[x] = Math.tanh(Math.cos((u * Math.PI) / 3.25) * 13);
  }
  for (let y = 0; y < h; y++) {
    const v = ((y + 0.5) / h - 0.5) * span,
      z = Math.abs(v);
    const cross = Math.tanh(Math.cos((v * Math.PI) / 7.5) * 5);
    const ends = 1 - edge(0.2, 2.15, Math.abs(z - 9.7));
    for (let x = 0; x < w; x++) {
      const u = ((x + 0.5) / w - 0.5) * span,
        a = Math.abs(u);
      const i = (y * w + x) * 4;
      const growth = field(u * 0.19, v * 0.22),
        patch = field(u * 1.13, v * 1.21);
      const grain = field(u * 5.3, v * 4.7);
      const local =
        (1 - edge(10.4, 11.6, a + patch * 0.42)) *
        (1 - edge(11.2, 12.1, z + patch * 0.57));
      const pass =
        (stripes[x] * 7.2 + cross * 1.6) * (1 - local) +
        (lanes[x] * 10 + 5) * local;
      const flecks = (rand() - 0.5) * 15 + grain * 14;
      const k = pass + growth * 20 + patch * 11 + flecks;
      // The flanking, rested wickets retain scuffing around their old creases.
      const wear =
        local *
        edge(1.75, 2.7, a) *
        clamp(
          ends * (0.32 + growth * 0.32 + patch * 0.46 + grain * 0.42) +
            (lanes[x] + 1) * 0.045,
          0,
          0.62,
        );
      data[i] = 84 + k + growth * 14 + wear * 124;
      data[i + 1] = 127 + k + wear * 42;
      data[i + 2] = 54 + k * 0.61 - growth * 6 + wear * 62;
      data[i + 3] = 255;
    }
  }
  c.putImageData(image, 0, 0);
}

function paintCreases(c, w, h) {
  const r = seeded(7481);
  c.save();
  c.translate(w / 2, h / 2);
  c.scale(w / squareWidth, h / squareLength);
  // A chalk core with thin powder along its edge. Painted into the receiving
  // surface so shadows cross the lines and there are no floating white boxes.
  function line(x, z, dx, dz, width, color = "#fffdf4") {
    const length = Math.hypot(dx, dz);
    c.save();
    c.translate(x, z);
    c.rotate(Math.atan2(dz, dx));
    c.fillStyle = color;
    c.globalAlpha = 0.18;
    c.fillRect(0, -0.75 * width, length, width * 1.5);
    c.globalAlpha = 0.95;
    c.fillRect(0, -width * 0.5, length, width);
    for (let i = 0; i < length * 62; i++) {
      c.globalAlpha = r() * 0.46;
      c.fillStyle = r() < 0.57 ? color : "#ad8b59";
      c.fillRect(
        r() * length,
        (r() - 0.5) * width * 1.62,
        0.006 + r() * 0.028,
        0.005 + r() * 0.012,
      );
    }
    c.restore();
  }
  for (const end of [-1, 1]) {
    line(-4.3, end * 8.84, 8.6, 0, 0.059);
    line(-1.74, end * 10.06, 3.48, 0, 0.055);
    for (const side of [-1, 1]) {
      line(1.74 * side, 8.84 * end, 0, 2.24 * end, 0.049);
      line(1.13 * side, 8.86 * end, 0, 0.52 * end, 0.046, "#425ce8");
      line(2.07 * side - 0.15, 7.8 * end, 0.3, 0, 0.055);
    }
  }
  c.restore();
}

export function squareMap(c, w, h, photo) {
  const rand = seeded(8188),
    field = noise(rand);
  if (photo) c.drawImage(photo, 0, 0, w, h);
  const image = photo ? c.getImageData(0, 0, w, h) : c.createImageData(w, h),
    d = image.data;
  // Feather the grass apron into the oval. Leave the natural clay/grass
  // boundary intact and carry the neighbouring mowing lanes through the blend.
  for (let y = 0; y < h; y++) {
    const v = ((y + 0.5) / h - 0.5) * squareLength,
      z = Math.abs(v);
    const fadeZ = 1 - edge(11.18, 11.89, z);
    for (let x = 0; x < w; x++) {
      const u = ((x + 0.5) / w - 0.5) * squareWidth,
        a = Math.abs(u),
        i = (y * w + x) * 4;
      const grain = rand() - 0.5;
      const patch = field(u * 2.6, v * 3.7);
      const blend = fadeZ * (1 - edge(3.4, 6.73, a + patch * 0.28));
      const clay = photo
        ? edge(-12, 41, d[i] - d[i + 1])
        : 1 - edge(1.44, 1.62, a + patch * 0.16 + grain * 0.05);
      const lane = 1 - edge(4.83, 4.94, a);
      const track =
        (1 - edge(0.4, 2.0, Math.abs(z - 9.5))) * edge(1.45, 1.9, a);
      const dust =
        track === 0
          ? 0
          : track *
            clamp(
              0.24 + field(u * 1.6, v * 2) * 0.5 + patch * 0.48 + grain * 0.23,
              0,
              0.72,
            );
      const grainLight = patch * 9 + grain * 12;
      if (!photo) {
        const wear = (1 - edge(0, 1.5, Math.abs(z - 9.4))) * (24 + patch * 25);
        const lum = field(u * 7, v * 6) * 25 + grain * 20 - wear;
        d[i] = 77 + 120 * clay + lum;
        d[i + 1] = 116 + 47 * clay + lum;
        d[i + 2] = 34 + 80 * clay + lum;
      }
      const grass = 1 - clay;
      d[i] += grass * (9 - 9 * lane + dust * 109) + clay * 6 + grainLight;
      d[i + 1] += grass * (22 - 12 * lane + dust * 41) + clay * 5 + grainLight;
      d[i + 2] +=
        grass * (32 - 7 * lane + dust * 63) + clay * 10 + grainLight * 0.75;
      d[i + 3] = 255 * blend;
    }
  }
  c.putImageData(image, 0, 0);
  paintCreases(c, w, h);
}

// A 5.25 m fine-grain repeat shades gaps between blades separately from the
// much wider mowing pattern. One byte per texel. Mipmaps suppress distant shimmer.
export function bladeDetail(hi) {
  const size = hi ? 512 : 256,
    rand = seeded(9281),
    data = new Uint8Array(size * size);
  const shade = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) shade[i] = Math.round(255 * rand());
  for (let i = 0; i < data.length; i++) {
    const prev = (i - size + data.length) % data.length;
    const v = shade[i] * 0.67 + shade[prev] * 0.33;
    data[i] = Math.min(255, Math.round(38 + v * 1.17));
  }
  const tile = new T.DataTexture(data, size, size, T.RedFormat);
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.magFilter = T.LinearFilter;
  tile.minFilter = T.LinearMipmapLinearFilter;
  tile.generateMipmaps = true;
  tile.anisotropy = hi ? 4 : 2;
  tile.repeat.set(32, 32);
  tile.needsUpdate = true;
  return tile;
}

export function groundMaterials(hi) {
  const size = hi ? 1536 : 896;
  const grass = texture(size, size, mow);
  const square = texture(hi ? 1152 : 648, hi ? 2048 : 1152, (c, w, h) => {
    // The small undercoat also keeps the pitch playable if image decoding
    // fails on an older browser. The detailed layer is embedded offline.
    c.fillStyle = "#c6a679";
    c.fillRect(w * 0.387, 0, w * 0.226, h);
    paintCreases(c, w, h);
  });
  const refresh = (photo) => {
    const el = square.image;
    squareMap(el.getContext("2d"), el.width, el.height, photo);
    square.needsUpdate = true;
  };
  new T.ImageLoader().load(squareURL, refresh, undefined, () => refresh(null));
  grass.anisotropy = square.anisotropy = hi ? 8 : 4;
  const blades = bladeDetail(hi);
  return [
    new T.MeshStandardMaterial({
      map: grass,
      aoMap: blades,
      aoMapIntensity: 0.63,
      bumpMap: hi ? blades : null,
      bumpScale: 0.13,
      roughness: 1,
    }),
    new T.MeshStandardMaterial({
      map: square,
      transparent: true,
      depthWrite: false,
      bumpMap: hi ? square : null,
      bumpScale: 0.1,
      roughness: 0.98,
    }),
  ];
}
