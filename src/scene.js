import {
  groundMaterials,
  squareWidth,
  squareLength,
  outfieldRadius,
} from "./ground.js";
import { venue, fans, texture } from "./stadium.js";
import { fieldPlay, fieldBall, keeperPose, smooth } from "./fielding.js";
import { movement, runUpMs } from "./bowling.js";
import { fistPump, pumpCamera } from "./wicket.js";
import { bumrahWicket } from "./bumrah.js";
import { bumrahHead, bumrahTexture } from "./bumrah-head.js";
import { deliveryPose, inHand, studioRun } from "./delivery.js";
import { playerModel } from "./player-model.js";
import {
  gangulyHead,
  sharedPortrait,
  kohliTexture,
  dhoniTexture,
  dhoniHead,
} from "./portrait.js";
import { makeWave, wave } from "./wave.js";
import { batRaise } from "./dhoni.js";
import {
  isDhoni,
  isSalute,
  isJerseyWave,
  wicketAnimation,
} from "./celebrations.js";
import { celebration, celebrations } from "./celebrations.js";
import { divePose, bowledBall, wicketPose } from "./crease.js";
import { advance, runLength, byeProgress } from "./running.js";
import { guard, stance } from "./stance.js";
import { pose, signal, grip } from "./animation.js";
import { cameraPose, pitchMarker, highlightCamera } from "./camera.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  bat,
  field,
  player,
  bowler,
  striker,
  teams,
  venues,
  clamp,
  ballAt,
  arrival,
  ov,
} from "./game.js";
const pi = Math.PI,
  V = (...a) => new T.Vector3(...a),
  group = (p, x = 0, y = 0, z = 0) => {
    let o = new T.Group();
    p.add(o);
    o.position.set(x, y, z);
    return o;
  };
const mats = new Map();
function mat(c) {
  if (c.isMaterial) return c;
  if (!mats.has(c))
    mats.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.63 }));
  return mats.get(c);
}
const flat = (c) =>
  new T.MeshBasicMaterial(typeof c === "string" ? { color: c } : { map: c });
const cube = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(1, 16, 10),
  cylinder = new T.CylinderGeometry(1, 1, 1, 12);
function obj(p, g, c, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1) {
  let o = new T.Mesh(g, mat(c));
  o.position.set(x, y, z);
  o.scale.set(w, h, d);
  p.add(o);
  return o;
}
const box = (p, c, ...v) => obj(p, cube, c, ...v),
  oval = (p, c, ...v) => obj(p, sphere, c, ...v),
  cyl = (p, c, x, y, z, r, h) => obj(p, cylinder, c, x, y, z, r, h, r);
function round(p, c, x, y, z, w, h, d, r = 0.025) {
  return obj(p, new RoundedBoxGeometry(w, h, d, 1, r), c, x, y, z);
}
function rod(p, c, a, b, r, r2 = r) {
  let v = V(...b).sub(V(...a)),
    o = obj(
      p,
      new T.CylinderGeometry(r2, r, v.length(), 12),
      c,
      ...V(...a)
        .addScaledVector(v, 0.5)
        .toArray(),
    );
  o.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize());
  return o;
}
function ring(p, c, r, y, w) {
  let o = obj(p, new T.RingGeometry(r - w, r, 160), c, 0, y);
  o.rotation.x = -pi / 2;
  return o;
}
const uniform = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.69,
});
function batch(root) {
  const list = new Map();
  for (let o of [...root.children])
    if (o.isMesh && !o.material.transparent) {
      o.updateMatrix();
      let geo = o.geometry.index
        ? o.geometry.toNonIndexed()
        : o.geometry.clone();
      geo.applyMatrix4(o.matrix);
      let m = o.material;
      if (
        m.isMeshStandardMaterial &&
        !m.map &&
        m.metalness === 0 &&
        m.side === T.FrontSide
      ) {
        const colors = new Float32Array(geo.attributes.position.count * 3);
        for (let i = 0; i < colors.length; i += 3) m.color.toArray(colors, i);
        geo.setAttribute("color", new T.BufferAttribute(colors, 3));
        m = uniform;
      }
      let ar = list.get(m) || [];
      ar.push(geo);
      list.set(m, ar);
      root.remove(o);
      if (![cube, sphere, cylinder].includes(o.geometry)) o.geometry.dispose();
    }
  list.forEach((ar, m) => obj(root, mergeGeometries(ar), m));
}
const official = { color: "#5539ab", trim: "#ffffff" };
const white = "#f8fafb",
  ink = "#091630",
  gold = "#ffba32",
  skin = "#a45734";
// Keep the original faces independent from the body mesh. Preserve their
// individual vertex colours, photo UVs, hair, beards and shirt-number variants.
function rosterFace(head, name, num, skin, helmet, mode) {
  let face = group(head);
  if (name === "BUMRAH") bumrahHead(face, mode === "field", mode !== "studio");
  else if (name === "DHONI") {
    dhoniHead(face);
    batch(face);
  } else if (name === "GANGULY") gangulyHead(face, helmet);
  else {
    const hair = ["#191318", "#34201c", "#20181b", "#342621"][num % 4],
      beard = num % 3;
    const skull = new T.SphereGeometry(1, 38, 30),
      arr = skull.attributes.position;
    for (let i = 0; i < arr.count; i++) {
      let x = arr.getX(i),
        y = arr.getY(i),
        z = arr.getZ(i);
      let jaw = 1 - 0.13 * Math.max(0, -y),
        depth = z > 0 ? 0.132 : 0.137;
      arr.setXYZ(
        i,
        x * (0.12 + 0.003 * (num % 4)) * jaw,
        0.04 + y * 0.177,
        depth * z +
          0.038 * Math.max(0, -y) +
          0.014 * Math.exp(-((y + 0.55) ** 2) / 0.1) * Math.max(0, z),
      );
    }
    skull.computeVertexNormals();
    obj(face, skull, skin);
    const hairstyle = num % 4;
    oval(face, hair, 0, 0.105, -0.036, 0.129, 0.121, 0.124);
    oval(face, hair, 0, 0.163, 0.004, 0.117, 0.066 + 0.005 * hairstyle, 0.118);
    for (let j = -6; j <= 6; j++) {
      const tuft = oval(
        face,
        hair,
        j * 0.016,
        0.181 - j * j * 0.0009,
        0.065,
        0.027,
        0.032 + 0.005 * hairstyle,
        0.055,
      );
      tuft.rotation.z = 0.43 * (hairstyle > 1 ? 1 : -1);
    }
    const mouth = beard === 0 ? "#6b3e31" : "#733d2e";
    oval(face, mouth, 0, -0.037, 0.144, 0.034, 0.007, 0.006);
    oval(face, "#49261f", 0, -0.036, 0.149, 0.03, 0.002, 0.0025);
    oval(face, skin, 0, 0.032, 0.131, 0.014, 0.039, 0.015);
    oval(face, skin, 0, 0.007, 0.144, 0.019, 0.015, 0.018);
    for (let i of [-1, 1]) {
      oval(face, skin, i * 0.121, 0.035, -0.009, 0.017, 0.037, 0.021);
      oval(face, "#88492e", i * 0.132, 0.037, 0, 0.006, 0.023, 0.011);
      oval(face, "#e0c8b3", i * 0.044, 0.055, 0.124, 0.022, 0.008, 0.008);
      oval(face, "#2f1d14", i * 0.044, 0.055, 0.13, 0.008, 0.008, 0.005);
      oval(
        face,
        "#f9feff",
        i * 0.044 - 0.002,
        0.057,
        0.135,
        0.002,
        0.002,
        0.002,
      );
      rod(
        face,
        hair,
        [i * 0.021, 0.073, 0.133],
        [i * 0.051, 0.079, 0.124],
        0.004,
        0.005,
      );
      rod(
        face,
        hair,
        [i * 0.05, 0.079, 0.124],
        [i * 0.072, 0.071, 0.108],
        0.005,
        0.0025,
      );
      oval(face, skin, i * 0.013, 0.003, 0.14, 0.01, 0.007, 0.009);
      if (beard) {
        rod(
          face,
          hair,
          [0, -0.019, 0.145],
          [i * 0.036, -0.026, 0.135],
          0.005,
          0.004,
        );
        rod(
          face,
          hair,
          [i * 0.112, 0.035, 0.048],
          [i * 0.087, -0.05, 0.075],
          0.007,
          0.017,
        );
        rod(
          face,
          hair,
          [i * 0.087, -0.05, 0.076],
          [i * 0.053, -0.091, 0.096],
          0.017,
          0.02,
        );
        rod(
          face,
          hair,
          [i * 0.053, -0.091, 0.096],
          [0, -0.104, 0.108],
          0.02,
          0.026,
        );
      }
    }
    batch(face);
  }

  face.name = name + " face";
  face.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return face;
}
export function person(parent, kit, name, num, mode) {
  if (mode === "ump") return umpire(parent);
  const tone =
    name === "BUMRAH"
      ? "#b96f49"
      : name === "KOHLI"
        ? "#b56b49"
        : name === "DHONI"
          ? "#aa6749"
          : name === "GANGULY"
            ? "#aa6443"
            : ["#945433", "#9e6040", "#a35b36", "#b47150"][Number(num) % 4];
  const bowler =
    mode === "studio" &&
    kit.players.some((card) => card.jersey === name && card.role === "BWL");
  const rig = playerModel(
    parent,
    kit,
    name,
    num,
    mode,
    tone,
    bowler,
    rosterFace,
  );
  if (rig.waving) rig.wave = makeWave(rig.root, kit, texture);
  return rig;
}
// Keep the official's existing face, brim and uniform on the player skeleton.
function umpire(parent) {
  const kit = {
    ...teams[2],
    color: official.color,
    shoulder: official.color,
    trim: official.trim,
    pants: ink,
    helmet: ink,
  };
  const p = playerModel(
    parent,
    kit,
    "",
    0,
    "official",
    skin,
    false,
    () => new T.Group(),
  );
  const head = p.head;
  head.clear();
  head.position.y = 0.742;
  head.scale.setScalar(0.7);
  rosterFace(head, "", 0, skin, false);
  oval(head, ink, 0, 0.166, -0.008, 0.145, 0.092, 0.152);
  cyl(head, ink, 0, 0.124, 0, 0.228, 0.023);
  batch(head);
  head.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return p;
}
export function world(canvas, initialLow = innerWidth < 900) {
  let renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    }),
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(42, 1, 0.045, 480);
  let hemi = new T.HemisphereLight(0xe3ecff, 0xb6c195, 1.69),
    sun = new T.DirectionalLight(0xfff2d6, 2.05);
  sun.position.set(37, 25, 8);
  Object.assign(sun.shadow.camera, {
    left: -27,
    right: 27,
    top: 27,
    bottom: -27,
    near: 0.1,
    far: 110,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00016;
  sun.shadow.normalBias = 0.008;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  sun.castShadow = true;
  renderer.shadowMap.enabled = true;
  scene.add(hemi, sun);
  scene.fog = new T.FogExp2(0x7899c8, 0.0047);
  const sky = obj(
    scene,
    new T.SphereGeometry(280, 36, 26),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: {
        top: { value: new T.Color("#030923") },
        bottom: { value: new T.Color("#375c9b") },
      },
      vertexShader:
        "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec3 v; uniform vec3 top,bottom;void main(){float a=clamp(normalize(v).y*1.9,0.,1.);gl_FragColor=vec4(mix(bottom,top,pow(a,.72)),1.);\n#include <colorspace_fragment>\n}",
    }),
  );
  const pitch = group(scene),
    stands = group(scene);
  const surfaces = new Map(),
    standsByVenue = new Map();
  function maps(low) {
    if (!surfaces.has(low))
      surfaces.set(low, [...groundMaterials(!low), fans(!low)]);
    return surfaces.get(low);
  }
  const firstMaps = maps(initialLow);
  let out = obj(pitch, new T.CircleGeometry(outfieldRadius, 150), firstMaps[0]);
  out.rotation.x = -pi / 2;
  out.receiveShadow = true;
  let strip = obj(
    pitch,
    new T.PlaneGeometry(squareWidth, squareLength),
    firstMaps[1],
    0,
    0.009,
  );
  strip.rotation.x = -pi / 2;
  strip.receiveShadow = true;
  strip.renderOrder = -1;
  const stencil = texture(768, 224, (c, w, h) => {
    c.fillStyle = "#17293555";
    c.fillRect(0, 0, w, h);
    c.textAlign = "center";
    c.fillStyle = "#fffacfcc";
    c.font = "italic 900 126px Arial";
    c.fillText("BA SPORTS", w / 2, 155, 712);
  });
  for (const side of [-1, 1]) {
    const sign = obj(
      pitch,
      new T.PlaneGeometry(5.8, 8.8),
      new T.MeshBasicMaterial({
        map: stencil,
        transparent: true,
        depthWrite: false,
      }),
      0,
      0.012,
      side * 35,
    );
    sign.rotation.x = -pi / 2;
    if (side === 1) sign.rotateZ(pi);
  }
  let rope = ring(pitch, flat("#fff6c1"), 67, 0.04, 0.19);
  for (let i = 0; i < 80; i++) {
    let a = (i * pi) / 40;
    box(
      pitch,
      white,
      Math.sin(a) * 27.4,
      0.02,
      Math.cos(a) * 27.4,
      0.59,
      0.009,
      0.07,
    ).rotation.y = a;
  }
  let sticks = [];
  for (let i of [-1, 1]) {
    const st = group(pitch, 0, 0, i * 10.06);
    sticks.push(st);
    st.userData.posts = [];
    st.userData.bails = [];
    for (let x of [-0.105, 0, 0.105]) {
      const post = group(st, x, 0, 0);
      st.userData.posts.push(post);
      cyl(post, "#211953", 0, 0.366, 0, 0.021, 0.732).castShadow = true;
      for (const y of [0.08, 0.39, 0.595, 0.693])
        cyl(post, white, 0, y, 0, 0.022, 0.013);
    }
    for (const x of [-0.056, 0.056]) {
      const bail = box(st, white, x, 0.746, 0, 0.115, 0.025, 0.024);
      bail.castShadow = true;
      st.userData.bails.push(bail);
    }
  }
  const ad = texture(1024, 64, (c) => {
    c.fillStyle = "#1e22a6";
    c.fillRect(0, 0, 1024, 64);
    c.fillStyle = "#ffa523";
    c.fillRect(512, 0, 512, 64);
    c.font = "italic 1000 49px Arial";
    c.textAlign = "center";
    c.fillStyle = white;
    c.fillText("BA SPORTS", 256, 50);
    c.fillStyle = ink;
    c.fillText("SUPER LEAGUE", 768, 50);
  });
  ad.wrapS = T.RepeatWrapping;
  ad.repeat.x = -18;
  function tier(r1, r2, h, y, c) {
    let m = typeof c === "string" ? mat(c) : c;
    m.side = T.DoubleSide;
    return obj(
      stands,
      new T.CylinderGeometry(r1, r2, h, 128, 1, true),
      m,
      0,
      y,
    );
  }
  tier(77, 77, 1.7, 0.85, flat(ad));
  tier(92, 79, 10, 6, "#16284b");
  tier(93, 93, 2, 11.9, flat(ad));
  tier(105, 93, 10, 18, "#263655");
  tier(105, 105, 1.4, 23.5, "#131b35");
  const shine = flat("#beddff");
  for (let y of [1.76, 10.92, 13, 23.86])
    tier(
      y < 2 ? 77 : y < 16 ? 92 : 105,
      y < 2 ? 77 : y < 16 ? 92 : 105,
      0.19,
      y,
      shine,
    );
  for (let j = 0; j < 42; j++) {
    const a = (2 * pi * j) / 42;
    for (let k = 0; k < 2; k++) {
      let r = k ? 99 : 85,
        m = group(stands, Math.sin(a) * r, k ? 17.5 : 6.2, Math.cos(a) * r);
      m.rotation.y = a;
      box(m, "#8295ad", 0, 0, 0, 0.62, 0.14, 16).rotation.x = -0.6;
      box(m, ink, 0, -1.4, -2.5, 3, 2.5, 2);
      box(m, "#b5c5db", 0, -0.12, -2.45, 3.4, 0.13, 2.3);
    }
    const mast = group(stands, Math.sin(a) * 99, 26, Math.cos(a) * 99);
    mast.rotation.y = a;
    cyl(mast, "#c9d1eb", 0, 1.4, 0, 0.048, 4);
    box(mast, j % 2 ? "#2364de" : "#d63554", 1.7, 2.6, 0, 3.4, 1.55, 0.09);
  }
  const people = [],
    cells = [];
  // Two interleaved passes let low detail halve the crowd without losing a tier.
  for (let pass = 0; pass < 2; pass++)
    for (let j = 0; j < 30; j++)
      for (let i = (pass + j) % 2; i < 690; i += 2) {
        if (i % 30 < 2) continue;
        const a = ((i + Math.random() * 0.36) * pi) / 345,
          r = 79 + j * 0.83;
        people.push(
          Math.sin(a) * r,
          1.94 + j * 0.66 + (j >= 15 ? 2 : 0) + Math.random() * 0.27,
          r * Math.cos(a),
        );
        cells.push(Math.floor(Math.random() * 64));
      }
  const buf = new T.BufferGeometry();
  buf.setAttribute("position", new T.Float32BufferAttribute(people, 3));
  buf.setAttribute("fanIndex", new T.Float32BufferAttribute(cells, 1));
  const crowd = new T.Points(
    buf,
    new T.PointsMaterial({ size: 1.43, alphaTest: 0.46, map: firstMaps[2] }),
  );
  const motion = { value: 0 },
    energy = { value: 0 },
    tiles = { value: 8 };
  crowd.material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { motion, energy, tiles });
    shader.vertexShader =
      "attribute float fanIndex; uniform float tiles, motion, energy; varying vec2 fanCell;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
     fanCell=vec2(mod(fanIndex,tiles), mod(floor(fanIndex/tiles),tiles));
     transformed.y+=abs(sin(motion*3.+position.x+position.z))*.09+energy*(.24+.41*abs(sin(motion*6.+position.x*.52)));
     transformed.x+=.06*sin(position.y+motion*3.5);`,
      );
    shader.fragmentShader =
      "varying vec2 fanCell; uniform float tiles;\n" +
      shader.fragmentShader.replace(
        "#include <map_particle_fragment>",
        T.ShaderChunk.map_particle_fragment.replace(
          "texture2D( map, uv )",
          "texture2D( map, (clamp(uv,0.012,0.988)+fanCell)/tiles )",
        ),
      );
  };
  stands.add(crowd);
  const flashes = Array.from({ length: 22 }, () => {
    const o = new T.Sprite(
      new T.SpriteMaterial({
        map: null,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    stands.add(o);
    return o;
  });

  const glow = texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let [a, b] of [
      [0, "#ffffff"],
      [0.12, "#acdfffbd"],
      [0.39, "#579aff50"],
      [1, "#366fff00"],
    ])
      g.addColorStop(a, b);
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  flashes.forEach((o, i) => {
    let j = Math.floor((Math.random() * people.length) / 3) * 3;
    o.position.set(
      0.99 * people[j],
      people[j + 1] + 0.45,
      0.99 * people[j + 2],
    );
    o.material.map = glow;
    o.scale.setScalar(6);
  });
  for (let i = 0; i < 8; i++) {
    let a = (i * pi) / 4 + 0.34,
      m = group(stands, Math.sin(a) * 99, 0, Math.cos(a) * 99);
    m.rotation.y = a;
    for (let j of [-1, 1]) box(m, "#8995bb", j * 1.4, 26, 0, 0.54, 43, 0.51);
    box(m, ink, 0, 46, 0, 16, 6, 1);
    for (let j = -6; j <= 6; j++)
      for (let k = -2; k <= 2; k++)
        box(m, flatLight, j * 1.17, 46 + k * 1.1, -0.57, 0.97, 0.88, 0.23);
    let sp = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        blending: T.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    sp.scale.set(61, 49, 1);
    sp.position.set(0, 46, -2);
    m.add(sp);
    batch(m);
  }
  for (let i = 0; i < 36; i++) {
    let a = (i * pi) / 18,
      m = group(stands, Math.sin(a) * 99, 24, Math.cos(a) * 99);
    m.rotation.y = a;
    box(m, "#283654", 0, 1, 0, 16.9, 0.38, 15).rotation.x = 0.15;
    box(m, shine, 0, 2.1, -7.5, 16.9, 0.1, 0.16);
    box(m, ink, 0, -16, 1, 0.74, 32, 0.65);
  }
  for (let i of [-1, 1]) {
    box(stands, ink, i * 73, 1.3, 0, 3, 2.6, 13);
    box(stands, "#2b64a9", i * 73, 2.62, 0, 4, 0.2, 14);
    box(stands, ink, i * 31, 2.2, -72, 7, 4.4, 6);
  }
  const board = texture(768, 260, () => {}),
    screen = group(stands, 0, 15, -85);
  box(screen, ink, 0, 0, 0, 26, 9.7, 0.5);
  obj(screen, new T.PlaneGeometry(25, 8.8), flat(board), 0, 0, 0.3);
  const architecture = group(stands);
  stands.updateMatrixWorld(true);
  for (const block of [...stands.children])
    if (block.isGroup && block !== architecture && block !== screen) {
      for (const part of [...block.children])
        if (part.isMesh) architecture.attach(part);
    }
  batch(architecture);
  batch(stands);
  let lastBoard = "";
  const bounceLight = new T.DirectionalLight(0xc4d9ff, 0.45);
  bounceLight.position.set(-24, 16, -10);
  scene.add(bounceLight);
  architecture.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  let previousStand = null;
  const hero = person(scene, teams[1], "GANGULY", 99, "hero");
  hero.root.position.set(0, 0, 1);
  hero.root.rotation.y = pi - 0.14;
  hero.arms[1].rotation.set(-2.13, 0, 0.15);
  hero.arms[0].rotation.z = -0.15;
  hero.blade.position.set(0.34, 0.838, 0.35);
  hero.blade.rotation.set(-0.49, 0.11, -1.14);
  grip(hero, true);
  const rim = new T.PointLight(0x76daff, 4, 4);
  rim.position.set(0.9, 2.22, -0.1);
  scene.add(rim);
  const fill = new T.PointLight(0xb4cfff, 1.9, 4);
  fill.position.set(0.28, 2.35, 2.45);
  scene.add(fill);
  const warm = new T.PointLight(0xff9f38, 2.2, 3);
  warm.position.set(-1.2, 1.67, 0.57);
  scene.add(warm);
  const square = person(scene, official, "", 0, "ump");
  square.root.position.set(19, 0, 9);
  square.root.rotation.y = -pi / 2;
  const game = group(scene),
    ball = oval(
      game,
      new T.MeshStandardMaterial({
        color: "#dc001f",
        emissive: "#720010",
        roughness: 0.32,
      }),
      0,
      0,
      0,
      0.055,
      0.055,
      0.055,
    ),
    target = group(game),
    aim = group(game);
  ring(target, flat("#0b1331"), 0.58, 0.012, 0.57);
  ring(target, flat("#efff38"), 0.49, 0.025, 0.152);
  ring(target, flat("#ffffff"), 0.16, 0.04, 0.15);
  const guide = new T.Line(
    new T.BufferGeometry().setFromPoints(Array.from({ length: 33 }, () => V())),
    new T.LineBasicMaterial({
      color: 0x77f6ff,
      transparent: true,
      opacity: 0.87,
    }),
  );
  guide.frustumCulled = false;
  game.add(guide);
  const pin = group(target, 0, 0.44, 0);
  const mark = oval(pin, flat("#d2ff3e"), 0, 0, 0, 0.125, 0.125, 0.125);
  cyl(pin, flat("#10153a"), 0, -0.25, 0, 0.029, 0.36);
  const arrow = new T.ArrowHelper(
    V(0, 0, -1),
    V(0, 0.045, 0),
    2.6,
    0xffd240,
    0.6,
    0.42,
  );
  aim.add(arrow);
  box(aim, flat("#ffd03f"), 0, 0.04, -1.1, 0.065, 0.01, 2.21);
  const seam = obj(ball, new T.TorusGeometry(1, 0.033, 6, 32), white);
  const studioBall = ball.clone();
  studioBall.scale.setScalar(0.042);
  scene.add(studioBall);
  const trail = Array.from({ length: 14 }, (_, i) =>
    obj(
      game,
      cylinder,
      new T.MeshBasicMaterial({
        color: i < 7 ? 0xff3522 : 0xff842f,
        transparent: true,
        depthWrite: false,
        opacity: 0.89 - i * 0.056,
      }),
    ),
  );
  const selected = ring(game, flat("#d2ff3e"), 0.51, 0.039, 0.045);
  selected.visible = false;
  const bs = oval(game, "#203414", 0, 0.028, 0, 0.1, 0.006, 0.1);
  let squadGroup,
    players = [],
    key = "",
    prev = "",
    look = V(),
    preview,
    previewKey;
  let star = null,
    starClub = null;
  const cache = new Map();
  let feet = null;
  function model(s, id, mode, custom) {
    let team = teams[s.team],
      p = player(s, id),
      kit = custom[team.code] ? { ...team, ...custom[team.code] } : team;
    const ref = s.team + "." + id + "." + mode;
    if (cache.has(ref)) {
      const o = cache.get(ref);
      o.root.visible = true;
      return o;
    }
    let o = person(squadGroup, kit, p.jersey, p.num, mode);
    o.hand = p.hand;
    cache.set(ref, o);
    return o;
  }
  function draw(t, g, now, view, side, custom, show, low) {
    let aspect = innerWidth / innerHeight;
    selected.visible = false;
    if (star) star.root.visible = false;
    if (
      cam.aspect !== aspect ||
      renderer.renderWidth !== innerWidth ||
      renderer.renderHeight !== innerHeight ||
      renderer.domElement.height !==
        Math.floor(innerHeight * renderer.getPixelRatio()) ||
      low !== renderer.low
    ) {
      renderer.renderWidth = innerWidth;
      renderer.renderHeight = innerHeight;
      renderer.low = low;
      renderer.setPixelRatio(
        low
          ? Math.min(0.86, 1260 / innerWidth)
          : Math.min(devicePixelRatio, 1.4, 2200 / innerWidth),
      );
      renderer.setSize(innerWidth, innerHeight, false);
      cam.aspect = aspect;
      const resolution = low ? 1024 : 2048;
      if (sun.shadow.mapSize.x !== resolution) {
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
        sun.shadow.mapSize.set(resolution, resolution);
      }
    }
    const chosenVenue = g?.opts.venue ?? 2;
    if (!standsByVenue.has(chosenVenue)) {
      let section = venue(chosenVenue);
      standsByVenue.set(chosenVenue, section);
      stands.add(section);
    }
    if (previousStand) previousStand.visible = false;
    previousStand = standsByVenue.get(chosenVenue);
    previousStand.visible = true;
    const [grass, clay, supporters] = maps(low);
    out.material = grass;
    strip.material = clay;
    crowd.material.map = supporters;
    tiles.value = low ? 4 : 8;
    buf.setDrawRange(0, low ? Math.floor(cells.length / 2) : cells.length);
    crowd.material.size = low ? 1.57 : 1.45;
    const introducing =
      !!g?.introAt &&
      g.phase === "ready" &&
      !g.paused &&
      now - g.introAt < 15000;
    let isDay = g?.opts.day,
      txt = g
        ? teams[bat(g).team].code +
          "   " +
          g.runs +
          " / " +
          g.w +
          "     " +
          ov(g.balls)
        : "BA SPORTS";
    if (txt !== lastBoard) {
      let c = board.image.getContext("2d");
      c.fillStyle = "#0a1740";
      c.fillRect(0, 0, 768, 260);
      c.fillStyle = white;
      c.font = "italic 900 82px Arial";
      c.textAlign = "center";
      c.fillText(txt, 384, 142, 735);
      c.fillStyle = gold;
      c.font = "bold 33px Arial";
      c.fillText("B A K L O L   A R T S   S P O R T S", 384, 204);
      board.needsUpdate = true;
      lastBoard = txt;
    }
    sky.material.uniforms.top.value.set(isDay ? "#3698f4" : "#030824");
    sky.material.uniforms.bottom.value.set(isDay ? "#e3f6ff" : "#435ca3");
    scene.fog.color.set(isDay ? "#cce7ff" : "#49619b");
    sun.intensity = isDay ? 2.43 : 1.88;
    bounceLight.intensity = isDay ? 0.39 : 0.62;
    crowd.material.color.set(isDay ? 0xffffff : 0xcad6ff);
    // Track the ball to keep contact shadows on the active fielder.
    const shadeAt = g?.phase === "play" ? ball.position : V(0, 0, 0);
    const width = introducing ? 92 : low ? 24 : 32;
    sun.target.position.set(shadeAt.x * 0.86, 0, shadeAt.z * 0.86);
    sun.target.updateMatrixWorld();
    sun.position
      .copy(sun.target.position)
      .add(isDay ? V(23, 37, 11) : V(19, 32, -21));
    if (sun.shadow.camera.right !== width) {
      Object.assign(sun.shadow.camera, {
        left: -width,
        right: width,
        top: width,
        bottom: -width,
        far: 175,
      });
      sun.shadow.camera.updateProjectionMatrix();
    }
    hemi.intensity = isDay ? 1.52 : 1.69;
    studioBall.visible = false;
    hero.root.visible = !g && !show;
    game.visible = square.root.visible = !!g;
    fill.visible = warm.visible = rim.visible = !g;
    stands.rotation.y = g ? g.opts.venue * 0.17 : t * 0.046;
    motion.value = t;
    energy.value = g?.phase === "result" && celebration(g) ? 1 : 0;
    crowd.position.y = Math.sin(t * 4) * 0.058;
    flashes.forEach(
      (o, i) =>
        (o.visible =
          Math.sin(i * 19 + t * (8 + i)) >
          (g?.phase === "result" ? 0.84 : 0.993)),
    );
    let eye,
      focus,
      fov = 40,
      id = "home";
    if (!g) {
      let h = hero;
      if (show) {
        const variant = [
          "stance",
          "wave",
          "salute",
          "dhoni",
          "bowl",
          "bumrah",
          "pump",
        ].includes(show.mode)
          ? show.mode
          : "studio";
        let k = [show.s.team, show.id, variant].join(":");
        if (k !== previewKey) {
          if (preview) dispose(preview.root);
          let s = show.s,
            p = player(s, show.id),
            team = teams[s.team],
            kit = custom[team.code] ? { ...team, ...custom[team.code] } : team;
          preview = person(
            scene,
            kit,
            p.jersey,
            p.num,
            variant === "stance"
              ? "bat"
              : variant === "wave"
                ? "lords"
                : variant,
          );
          preview.bumrah = p.jersey === "BUMRAH";
          preview.spin = p.style !== "Pace";
          preview.hand = p.hand;
          previewKey = k;
        }
        h = preview;
        preview.root.visible = true;
        preview.root.position.z = 1;
        const dt = t - show.start,
          back = show.mode === "back";
        if (preview.studioFit) {
          preview.root.rotation.y = back ? Math.PI + 0.32 : -0.06;
        } else if (show.mode === "pump") {
          fistPump(preview, dt);
        } else if (show.mode === "bumrah") {
          bumrahWicket(preview, clamp(dt, 0, 2.07));
        } else if (show.mode === "bowl") {
          // Slow down the delivery stride and play successive views at the
          // same tempo. Use the match rig and a representative straight ball.
          const { ms } = studioRun(dt, preview.spin);
          deliveryPose(preview, ms, preview.spin);
          preview.root.position.z += 10;
          studioBall.visible = ms < 465;
          if (ms < 0) studioBall.position.copy(inHand(preview));
          else {
            const v = preview.spin ? 22 : 37,
              tb = 12 / v;
            studioBall.position.set(
              ...ballAt(
                {
                  v,
                  bounce: 3,
                  line: 0,
                  turn: 0,
                  vy: (4.905 * tb * tb - 2.14) / tb,
                },
                -9 + (ms * v) / 1850,
              ),
            );
            studioBall.position.z += 10;
          }
          studioBall.children[0].rotation.y = ms * 0.021;
        } else if (show.mode === "stance") {
          const cycle = Math.max(0, dt) % 5.8,
            angle = 0.09 + 0.73 * (1 - Math.cos(dt * 0.84));
          preview.root.rotation.y = preview.hand * angle;
          const lift = clamp(
            Math.min((cycle - 2.8) / 0.75, (5.4 - cycle) / 0.95),
            0,
            1,
          );
          stance(preview, {
            lift: lift * lift * (3 - 2 * lift),
            settle: Math.sin(dt * 3.55),
          });
        } else if (preview.raising) batRaise(preview, dt);
        else if (preview.salute) preview.salute(preview, dt);
        else if (preview.waving) wave(preview, Math.max(0, dt));
      } else {
        if (preview) preview.root.visible = false;
        h.body.rotation.y = 0.23 + Math.sin(t * 0.68) * 0.035;
        h.body.position.y = 0.91 + Math.sin(t * 2) * 0.006;
        h.head.rotation.y = 1.12 + Math.sin(t * 0.54) * 0.2;
      }
      const x = (aspect < 0.85 ? 0.045 : -0.26) * aspect * (show ? 2.47 : 1.38);
      eye = V(x, aspect < 0.85 ? 0.62 : 0.94, show ? 4.4 : 3.19);
      focus = V(x, show ? 0.95 : aspect < 0.85 ? 1.13 : 1.34, 1);
      fov = show ? 41 : 39;
      if (show) {
        const wide = aspect > 1,
          back = show.mode === "back",
          waving = ["wave", "salute", "dhoni"].includes(show.mode);
        const d = (waving ? 3.43 : back ? 1.91 : 1.51) * (wide ? 1 : 1.3);
        const cx = wide ? -0.122 * d * aspect : 0,
          y = (waving ? 1.32 : back ? 1.31 : 1.46) - (wide ? 0 : 0.19 * d);
        eye = V(cx, y + 0.035, 1 + d);
        focus = V(cx, y, 1);
        if (preview.studioFit) {
          const full = show.mode === "fullBody" || back;
          const dist = (full ? 3.61 : 1.78) * (wide ? 1 : 1.42);
          focus.set(
            wide ? -0.12 * dist * aspect : 0,
            (full ? 0.957 : 1.44) - (wide ? 0 : 0.174 * dist),
            1,
          );
          eye.copy(focus).add(V(0, 0.061, dist));
        }
        if (preview.bumrah && show.mode === "front") {
          const dist = wide ? 1.03 : 1.28;
          focus.set(
            wide ? -0.12 * dist * aspect : 0,
            wide ? 1.578 : 1.34,
            1.036,
          );
          eye.copy(focus).add(V(0.036, 0.045, dist));
        }
        if (show.mode === "bumrah") {
          const span =
            2 * Math.tan(((34 + Math.max(0, 1.4 - aspect) * 22) * pi) / 360);
          const dist = Math.max(2.04, (wide ? 3.34 : 2.17) / (span * aspect));
          focus.set(
            preview.body.position.x + (wide ? -0.114 * dist * aspect : 0),
            1.29 - (wide ? 0 : 0.196 * dist * span),
            1.08,
          );
          eye.copy(focus).add(V(-0.115 * dist, 0.07, dist));
        }
        if (show.mode === "pump") {
          ({ eye, focus } = pumpCamera(preview, t - show.start, aspect, true));
        }
        if (show.mode === "stance") {
          const dist = wide ? 3.64 : 6.12;
          focus.set(wide ? -0.121 * dist * aspect : 0, wide ? 0.866 : 0.19, 1);
          eye.copy(focus).add(V(0, 0.18, dist));
        }
        if (show.mode === "bowl") {
          const { rear } = studioRun(t - show.start, preview.spin);
          const angle = rear ? -2.83 : -1.07,
            dist = wide ? 4.47 : 5.24;
          const right = V(Math.cos(angle), 0, -Math.sin(angle));
          focus.copy(preview.root.position).add(V(0, wide ? 1.09 : 0.27, 0.15));
          if (wide) focus.addScaledVector(right, -0.12 * dist * aspect);
          eye
            .copy(focus)
            .add(V(Math.sin(angle) * dist, 0.29, Math.cos(angle) * dist));
        }
        if (preview.raising) {
          const dist =
            (2.37 - 0.34 * clamp((t - show.start) / 1.15, 0, 1)) *
            (wide ? 1 : 1.25);
          focus.set(
            wide ? -0.122 * dist * aspect : 0,
            1.452 - (wide ? 0 : 0.136 * dist),
            1,
          );
          eye.copy(focus).add(V(0, 0.065, dist));
        }
        if (show.mode === "salute") {
          const time = t - show.start;
          const u =
            clamp((time - 0.68) / 0.91, 0, 1) - clamp((time - 2.3) / 0.7, 0, 1);
          const zoom = u * u * (3 - 2 * u);
          const distance = (4.7 - 3.32 * zoom) * (wide ? 1 : 1.36);
          focus.set(
            wide ? -0.122 * distance * aspect : 0,
            1.34 + 0.18 * zoom - (wide ? 0 : 0.17 * distance),
            1,
          );
          eye.copy(focus).add(V(0.06 * distance, 0.065, distance));
        }
        id = "studio" + show.mode;
        fov = 34;
        if (waving) {
          energy.value = 1;
          crowd.position.y = 0.21 * Math.abs(Math.sin(9 * t));
        }
      }
    } else {
      if (preview) preview.root.visible = false;
      const k = [
        bat(g).team,
        field(g).team,
        g.phase === "result" ? g.res.whoBat : g.on,
        g.phase === "result" ? g.res.whoOff : g.off,
        g.bw,
        bat(g).kit,
        field(g).kit,
        field(g).keeper,
        field(g).xi.join("."),
      ].join("|");
      if (k !== key) {
        if (key.split("|")[0] !== k.split("|")[0]) prev = "";
        if (
          squadGroup &&
          key.split("|").slice(0, 2).join("|") !==
            k.split("|").slice(0, 2).join("|")
        ) {
          dispose(squadGroup);
          squadGroup = null;
          cache.clear();
        }
        if (!squadGroup) squadGroup = group(game);
        for (const o of cache.values()) o.root.visible = false;
        if (players[4]) dispose(players[4].root);
        key = k;
        players = [
          model(
            bat(g),
            g.phase === "result" ? g.res.whoBat : g.on,
            "bat",
            custom,
          ),
          model(
            bat(g),
            g.phase === "result" ? g.res.whoOff : g.off,
            "bat",
            custom,
          ),
          model(field(g), g.bw, "bowl", custom),
          model(field(g), field(g).keeper, "keep", custom),
          umpire(squadGroup),
          ...field(g)
            .xi.filter((i) => i !== g.bw && i !== field(g).keeper)
            .map((i) => model(field(g), i, "field", custom)),
        ];
      }
      for (const cached of cache.values())
        if (cached.salute || cached.raising) cached.root.visible = false;
      const [b, n, w, keep, u, ...fs] = players,
        dt = now - g.at,
        flight = g.phase === "flight",
        play = g.phase === "play",
        res = g.phase === "result",
        a = g.res,
        at = flight ? arrival(g) : 0;
      const event = res && celebration(g),
        victory = event === celebrations.MATCH_WIN_CELEBRATION,
        fieldWin = victory && g.runs < g.target,
        celebrate = !!event,
        frac = play
          ? clamp(
              (dt - (a.hit ? 90 : 0)) / (g.duration - (a.hit ? 90 : 0)),
              0,
              1,
            )
          : res
            ? 1
            : 0;
      let r = { ...g.run };
      const fieldView = { ...g, run: g.run ? r : null };
      if (play && g.run) advance(fieldView, dt);
      const fieldFrac =
        play && a.pursuit
          ? clamp((dt - 90) / (fieldView.duration - 90), 0, 1)
          : frac;
      const trips = g.run
        ? r.count + r.fraction
        : a?.r === 1
          ? play
            ? byeProgress(dt)
            : 1
          : 0;
      const runs = 1 - Math.abs((trips % 2) - 1),
        direction = Math.floor(trips) % 2;
      const moving = play && (r.active || (trips > 0 && trips % 1 !== 0));
      const endOn = view === "Auto";
      const shift = smooth(trips, 0, 0.18);
      // Follow authoritative movement with a short, distance-limited weight transfer.
      const sample = flight ? ballAt(g.d, 8.45 - g.z) : play ? a.path[0] : null;
      const wide =
        sample && !g.leaveWide
          ? clamp(sample[0] - g.x, -0.8, 0.8) *
            0.31 *
            smooth(Math.abs(sample[0] - g.x), 0.25, 0.72)
          : 0;
      const reach =
        wide *
        (flight
          ? smooth(dt, at * 0.13, at * 0.9)
          : play
            ? 1 - smooth(dt, 220, 650)
            : 0);
      const xGoal = g.x + reach;
      if (
        !feet ||
        feet.serial !== g.serial ||
        feet.player !== b ||
        now < feet.now
      )
        feet = { serial: g.serial, player: b, x: g.x, z: g.z, now, step: 0 };
      const elapsed = Math.max(0, (now - feet.now) / 1000);
      const slide = (from, to) =>
        from +
        clamp(
          (to - from) * (1 - Math.exp(-18 * elapsed)),
          -2.85 * elapsed,
          2.85 * elapsed,
        );
      const old = feet.x;
      feet.x = slide(old, xGoal);
      feet.z = slide(feet.z, g.z);
      feet.now = now;
      feet.step += Math.abs(feet.x - old) * 9;
      b.root.position.set(
        (feet.x - b.hand * 0.313) * (1 - shift) - shift * 0.7,
        0,
        runLength / 2 - feet.z * (1 - shift) - runs * runLength,
      );
      b.root.rotation.y = direction && moving ? 0 : pi;
      pose(
        b,
        t,
        moving ? 0.9 : 0,
        celebrate && !(victory ? fieldWin : a.out) ? 1 : 0,
      );
      if (!moving && trips === 0 && !celebrate) {
        if (flight || play)
          guard(b, t, g, dt, at, sample, {
            lag: clamp(xGoal - feet.x, -0.13, 0.13),
            phase: feet.step,
          });
        else guard(b, t, g, dt, at, null);
      }
      n.root.position.set(
        -3.25 + shift * 2,
        0,
        -runLength / 2 + runs * runLength,
      );
      n.root.rotation.y = moving && direction ? pi : 0;
      pose(n, t, moving ? 0.9 : 0);
      const diving = r.dive && (play || res);
      const runner = diving && (r.dive.leg % 2 ? b : n);
      if (diving) {
        const elapsed = play ? 0 : dt;
        if (res) pose(runner, t, 0.9 * (1 - smooth(dt, 340, 1030)));
        divePose(runner, r.dive, play ? dt : g.duration + dt, elapsed);
      }
      const spin = flight ? g.d.spin : bowler(g).style !== "Pace";
      const deliveryTime = flight
        ? dt
        : play
          ? arrival(g) + dt
          : res
            ? 1000
            : -runUpMs(spin);
      deliveryPose(w, deliveryTime, spin);
      const wicket = wicketAnimation(g);
      if (wicket === "bumrah") bumrahWicket(w, Math.max(0, dt / 1000));
      else if (wicket === "pump") fistPump(w, dt / 1000);
      else if (celebrate && (victory ? fieldWin : a.out)) {
        pose(w, t, 0, 1);
        w.elbows.forEach((elbow) => elbow.quaternion.identity());
      }
      if (play && a.out === "LBW") w.arms.forEach((o) => (o.rotation.x = -2.7));
      const reception = keeperPose(keep, g, t, dt, at, frac);
      u.root.position.set(0, 0, -11.88);
      pose(u, t);
      u.elbows.forEach((o) => (o.rotation.x = 0.18));
      if (res) signal(u, a, t);
      let fieldState = null;
      const chase = (player, start) =>
        fieldPlay(
          player,
          start,
          fieldView,
          fieldFrac,
          reception.glove,
          r.direct,
        );
      const pursuit = a?.pursuit;
      selected.visible = !!(
        play &&
        pursuit &&
        dt >= 90 &&
        dt <= (r.plan?.release ?? g.duration)
      );
      if (
        (play || res) &&
        pursuit &&
        pursuit.role !== "field" &&
        !(res && pursuit.role === "bowler" && celebrate)
      ) {
        fieldState = chase(
          pursuit.role === "keeper" ? keep : w,
          pursuit.origin,
        );
      }
      fs.forEach((p, i) => {
        const start = g.fielders[i];
        if ((play || res) && a.who === i && a.stop) {
          fieldState = chase(p, start);
        } else {
          p.root.position.set(...start);
          p.root.rotation.y = Math.atan2(-start[0], 8 - start[2]);
          pose(p, t);
          p.elbows.forEach((o) => o.rotation.set(-0.12, 0, 0));
        }
      });
      if (selected.visible) {
        const actor =
          pursuit.role === "keeper"
            ? keep
            : pursuit.role === "bowler"
              ? w
              : fs[a.who];
        selected.position.set(
          actor.root.position.x,
          0.039,
          actor.root.position.z,
        );
      }
      rope.scale.setScalar(venues[g.opts.venue][2] / 67);
      const far = a?.wicketEnd === -1 || r.plan?.end === -1;
      wicketPose(sticks[0], g, dt, far && r.direct, -1);
      wicketPose(sticks[1], g, dt, !far && r.direct);
      function point(lag) {
        if (flight) {
          let z = -9 + clamp(((dt - lag) / 1850) * g.d.v, 0, 17.45 - g.z);
          if (dt > at && !g.shot) z += Math.min(0.48, (dt - at) * 0.0015);
          return V(...ballAt(g.d, z));
        }
        if (play || res) {
          if (a.out === "Bowled")
            return bowledBall(g, (res ? g.duration : dt) - lag);
          // Byes follow the running clock, but the missed ball still
          // travels past the keeper at its original speed.
          const u =
            !a.hit && a.r === 1
              ? clamp((dt - lag) / 1440, 0, 1)
              : clamp(
                  fieldFrac - lag / (fieldView.duration - (a.hit ? 90 : 0)),
                  0,
                  1,
                );
          if (fieldState) return fieldBall(a, fieldState, u);
          if (reception.collect) {
            if (u < 0.44)
              return V(...a.path[0]).lerp(V(...a.path[1]), u / 0.44);
            return V(...a.path[1]).lerp(reception.glove, smooth(u, 0.44, 0.92));
          }
          const idx = u * (a.path.length - 1),
            j = Math.floor(idx);
          return V(...a.path[j]).lerp(
            V(...a.path[Math.min(j + 1, a.path.length - 1)]),
            idx - j,
          );
        }
        return V(0.58, 1, -16);
      }
      const carrying = !play && !res && (!flight || dt < 0);
      ball.visible = carrying || flight || play;
      ball.position.copy(carrying ? inHand(w) : point(0));
      bs.visible = ball.visible;
      bs.position.set(ball.position.x, 0.024, ball.position.z);
      ball.scale.setScalar(carrying ? 0.042 : endOn && !play ? 0.055 : 0.075);
      seam.rotation.y = t * 11;
      let tip = ball.position;
      trail.forEach((o, i) => {
        o.visible =
          (play &&
            (!fieldState ||
              fieldFrac < fieldState.grab ||
              (fieldState.live && fieldFrac > fieldState.release))) ||
          (flight && dt > 0);
        if (!o.visible) return;
        const tail = point((i + 1) * (play ? 13 : 7)),
          axis = tip.clone().sub(tail);
        const width = (play ? 0.037 : 0.025) * (1 - i / 18);
        o.position.copy(tip).lerp(tail, 0.5);
        o.scale.set(width, axis.length() + 0.008, width);
        o.quaternion.setFromUnitVectors(V(0, 1, 0), axis.normalize());
        tip = tail;
      });
      let batting = g.side === side;
      target.visible = !batting && !flight && !play && !res;
      pin.position.y = 0.49 + 0.065 * Math.sin(t * 6);
      guide.visible =
        target.visible && bowler(g).style === "Pace" && g.type !== "Full toss";
      const bend = guide.visible ? movement(bowler(g), g.type, g.bend) : 0;
      target.position.set(g.line + bend, 0.045, 9 - g.len);
      if (guide.visible) {
        const pts = guide.geometry.attributes.position;
        for (let i = 0; i < pts.count; i++) {
          const u = i / (pts.count - 1);
          pts.setXYZ(
            i,
            0.39 * (1 - u) + g.line * u + bend * Math.pow(u, 2.35),
            0.058,
            -9 + (18 - g.len) * u,
          );
        }
        pts.needsUpdate = true;
      }
      aim.visible = batting && !play && !res && !endOn;
      aim.position.set(g.x, 0.031, 8.4 - g.z);
      aim.rotation.y = -g.aim;
      let v = endOn ? "End on" : view;
      if (play && dt > 235 && a.hit && ["Auto", "Tracking"].includes(view))
        v = "Tracking";
      else if (celebrate && ["Auto", "Celebration", "Tracking"].includes(view))
        v = "Celebration";
      else if (["Tracking", "Celebration"].includes(v))
        v = batting ? "Batter" : "Bowler";
      id = v;
      keep.root.visible = v !== "Batter" || play || res;
      b.root.visible = true;
      const actor = (victory ? fieldWin : a?.out) ? w : b;
      if (event?.pose) event.pose(actor, dt / 1000);
      let cp = cameraPose(v, g, dt, ball, b, w, actor, !batting, aspect);
      if (event?.camera) cp = event.camera(cp, actor, dt / 1000);
      ({ eye, focus, fov } = cp);
      // Auto cuts to the threatened crease. Respect manual camera selection.
      if (view === "Auto" && play && a.out === "Bowled") {
        id = "crease";
        focus = V(0, 0.56, 10.3);
        fov = 37;
        const dist = Math.max(3.55, 3.95 / aspect);
        eye = focus
          .clone()
          .add(
            V(
              (b.root.position.x < 0 ? 1 : -1) * dist,
              0.24 * dist,
              -0.35 * dist,
            ),
          );
      } else if (view === "Auto" && diving && (play || dt < 340)) {
        id = "crease";
        const z = runner.root.position.z;
        focus = V(-0.42, 0.76, Math.min(9.3, (z + 10.86) * 0.5));
        fov = 43;
        const dist = Math.max(6.8, (13.7 - z) / (0.72 * aspect));
        eye = focus.clone().add(V(-dist, 0.31 * dist, -0.09 * dist));
      }
      if (wicket === "pump") {
        ({ eye, focus, fov } = pumpCamera(w, dt / 1000, aspect));
        id = "pump";
      }
      if (wicket === "bumrah") {
        const seconds = Math.max(0, dt / 1000);
        const close = clamp((seconds - 1.83) / 1.1, 0, 1);
        const zoom = close * close * (3 - 2 * close);
        fov = 36;
        const span =
          2 * Math.tan(((fov + Math.max(0, 1.4 - aspect) * 22) * pi) / 360);
        const dist = Math.max(2.18, 2.11 / (aspect * span)) * (1 - 0.25 * zoom);
        const angle = -0.055 - 0.093 * seconds;
        focus = w.root.position
          .clone()
          .add(V(w.body.position.x, 1.29 + 0.186 * zoom, 0.12));
        eye = focus
          .clone()
          .add(V(dist * Math.sin(angle), 0.062, dist * Math.cos(angle)));
        id = "bumrah";
      }
      if (res && isDhoni(g)) {
        const player = model(bat(g), a.whoBat, "dhoni", custom);
        b.root.visible = false;
        keep.root.visible = false;
        player.root.position.copy(b.root.position);
        player.root.rotation.y = pi;
        const time = dt / 1000;
        batRaise(player, time);
        const dist =
          (2.25 - 0.37 * clamp(time, 0, 1) + 0.78 * clamp(time - 2, 0, 1)) *
          (aspect < 0.85 ? 1.29 : 1);
        focus = player.root.position.clone().add(V(0, 1.43, 0));
        eye = focus.clone().add(V(0.11 - 0.084 * time, 0.074, -dist));
        id = "dhoni";
        fov = 39;
      }
      if (res && isSalute(g)) {
        const player = model(bat(g), a.whoBat, "salute", custom);
        b.root.visible = false;
        player.root.position.copy(b.root.position);
        player.root.rotation.y = pi;
        const time = dt / 1000;
        player.salute(player, time);
        const u =
          clamp((time - 0.68) / 0.91, 0, 1) - clamp((time - 2.3) / 0.7, 0, 1);
        const zoom = u * u * (3 - 2 * u);
        const dist = (4.4 - 3.14 * zoom) * (aspect < 0.85 ? 1.35 : 1);
        focus = player.root.position.clone().add(V(0, 1.26 + 0.29 * zoom, 0));
        eye = focus.clone().add(V(dist * (0.19 - time * 0.096), 0.05, -dist));
        id = "salute";
        fov = 39;
        keep.root.visible = false;
      }
      if (res && isJerseyWave(g)) {
        const tid = bat(g).team,
          club = teams[tid];
        if (!star || tid !== starClub) {
          if (star) dispose(star.root);
          star = person(game, club, "GANGULY", 99, "lords");
          starClub = tid;
        }
        b.root.visible = false;
        star.root.visible = true;
        star.root.position.copy(b.root.position);
        wave(star, dt / 1000);
        id = "wave";
        const dist = aspect < 0.9 ? 4 : 3.16,
          angle = -0.22 + dt * 0.00015;
        focus = star.root.position.clone().add(V(0, 1.42, 0));
        eye = focus
          .clone()
          .add(V(dist * Math.sin(angle), 0.06, dist * Math.cos(angle)));
        fov = 39;
        keep.root.visible = false;
      }
      if (g.replayAngle) {
        ({ eye, focus, fov } = highlightCamera(
          g.replayAngle,
          ball,
          b,
          g,
          aspect,
        ));
        id = "replay";
        aim.visible = false;
        keep.root.visible = true;
      }
      if (celebrate || id === "salute")
        crowd.position.y = Math.sin(t * 12) * 0.34;
    }
    if (introducing) {
      const angle = 2 * pi * clamp((now - g.introAt) / 15000, 0, 1);
      const radius = 42 + 19 * Math.cos(angle);
      eye = V(
        radius * Math.sin(angle),
        21 + 13 * Math.cos(angle),
        radius * Math.cos(angle),
      );
      focus = V(0, 4.5, 0);
      fov = 65;
      id = "venue";
      game.visible = square.root.visible = false;
    }
    let l =
      prev === id ? 0.26 : prev === "home" || id === "home" || !prev ? 1 : 0.53;
    const tele = id === "End on";
    // The approach is already eased in world space. Reframe immediately
    // on a view change so the camera never passes through the runner.
    if (
      (g && ["ready", "meter", "flight"].includes(g.phase) && prev !== id) ||
      tele ||
      id === "replay" ||
      prev === "replay" ||
      id === "venue" ||
      prev === "venue" ||
      prev === "End on" ||
      id === "salute" ||
      id === "studiosalute" ||
      id === "crease" ||
      prev === "crease" ||
      id === "pump" ||
      prev === "pump" ||
      id === "studiopump" ||
      id === "bumrah" ||
      prev === "bumrah" ||
      id === "studiobumrah" ||
      id === "studiobowl" ||
      id === "dhoni" ||
      id === "studiodhoni"
    )
      l = 1;
    // The telephoto camera is behind the grandstand. Exclude the near stand
    // and preserve depth precision on the chalk and the wicket.
    cam.near = tele ? 75 : id === "Side" ? Math.max(0.045, -eye.x - 70) : 0.045;
    scene.fog.density = tele ? 0.001 : 0.0047;
    prev = id;
    cam.fov = tele
      ? fov * Math.max(1, 1.1 / aspect)
      : fov + Math.max(0, 1.4 - aspect) * 22;
    cam.position.lerp(eye, l);
    look.lerp(focus, l);
    cam.lookAt(look);
    const marker = pitchMarker(cam, g, side, now, innerWidth, innerHeight);
    sky.position.copy(cam.position);
    renderer.render(scene, cam);
    return marker;
  }
  function ground(x, y) {
    let r = new T.Raycaster();
    r.setFromCamera(
      new T.Vector2((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight),
      cam,
    );
    return r.ray.intersectPlane(new T.Plane(V(0, 1, 0), 0), V());
  }
  const gl = renderer.getContext(),
    ext = gl.getExtension("WEBGL_debug_renderer_info");
  return {
    draw,
    ground,
    software:
      ext &&
      /swiftshader|llvmpipe|software/i.test(
        gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
      ),
  };
}
const flatLight = flat("#ffffff");
function dispose(root) {
  root.removeFromParent();
  root.traverse((o) => {
    if (o.isSkinnedMesh) o.skeleton?.dispose();
    if (o.geometry && ![cube, sphere, cylinder].includes(o.geometry))
      o.geometry.dispose();
    if (
      o.material &&
      !o.material.map &&
      o.material !== uniform &&
      ![...mats.values()].includes(o.material)
    )
      o.material.dispose();
    if (o.material?.map) {
      if (
        o.material.map !== sharedPortrait &&
        o.material.map !== kohliTexture &&
        o.material.map !== bumrahTexture &&
        o.material.map !== dhoniTexture
      )
        o.material.map.dispose();
      o.material.dispose();
    }
  });
}
