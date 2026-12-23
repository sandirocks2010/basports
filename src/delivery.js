import { Vector3, Quaternion, Euler } from "three";
import { align, hinge } from "./stance.js";
import { clamp } from "./common.js";
import { runUpMs, stepMs, paceSteps } from "./bowling.js";

const V = (...a) => new Vector3(...a),
  rot = (x, y, z) => new Quaternion().setFromEuler(new Euler(x, y, z, "ZXY"));
function smooth(u) {
  u = clamp(u, 0, 1);
  return u * u * (3 - 2 * u);
}
// Cubic tracks in milliseconds relative to release. Zero tangents at extrema
// keep the contact holds still and the limb arcs inside their keyed limits.
export function sample(keys, t) {
  let j = 1;
  while (j < keys.length - 1 && t > keys[j][0]) j++;
  const b = keys[j - 1],
    c = keys[j],
    a = keys[j - 2] || b,
    d = keys[j + 1] || c;
  const span = c[0] - b[0],
    u = clamp((t - b[0]) / span, 0, 1),
    s = smooth(u);
  return b.slice(1).map((v, k) => {
    const i = k + 1,
      delta = c[i] - v;
    const m = (v - a[i]) * delta > 0 ? (c[i] - a[i]) / (c[0] - a[0]) : 0;
    const n = (d[i] - c[i]) * delta > 0 ? (d[i] - v) / (d[0] - b[0]) : 0;
    return v + s * delta + span * u * (1 - u) * ((1 - u) * m - u * n);
  });
}
// Jassi clip: wide pickup (7.7s), bound (8.4s), lead arm up (8.9s),
// brace (9.23s), high release (~9.4s), kick and cross-body recovery (9.8s).
// Directions are in pitch space, +Z to the batter. First vector drives
// the upper arm, optional second vector the forearm. Never scale either bone.
// prettier-ignore
const bowling=[
 [-640,-.18,-1,.04,.48,.51,.9],
 [-525,-.3,-1,.1,.26,-.65,.76],
 [-460,-.95,-.38,.13,-1,-.22,.18],
 [-388,-.83,.56,.13],
 [-305,-.55,.81,.21],
 [-252,-.48,.86,.21],
 [-204,-.45,.49,.81,-.23,.54,.93],
 [-154,-.31,-.53,.8,-.24,-.38,.9],
 [-116,-.25,-1,.04],
 [-77,-.39,-.34,-.93],
 [-47,-.32,.41,-.87],
 [-22,-.19,.86,-.49],
 [0,-.067,1,.009],
 [24,.04,.84,.55],
 [54,.28,.15,.97],
 [93,.55,-.69,.51,.66,-.55,.55],
 [143,.62,-.75,-.14,.72,-.6,-.27],
 [208,.58,-.79,-.23,.78,-.59,-.25],
 [284,.12,-.93,-.20,.48,-.85,.1],
 [395,-.62,-.72,.26,-.62,-.59,.52],
 [540,-.44,-.9,.24,-.34,-.77,.47],
 [735,-.26,-1,.01,-.24,-.97,.24],
];
// prettier-ignore
const leading=[
 [-640,.18,-1,-.2,-.51,.52,.85],
 [-492,.18,-.91,.46,-.35,.61,.77],
 [-340,.16,-.45,.91,-.42,.83,.52],
 [-253,.19,.35,.94,-.18,.92,.46],
 [-175,.13,.98,.18],
 [-112,.04,.72,.71,.12,.74,.67],
 [-65,.15,-.27,.96,-.5,.17,.83],
 [-15,.29,-.9,.3,-.68,-.56,.55],
 [64,.31,-.94,-.16,-.05,-.94,.38],
 [127,.39,-.57,-.72,.22,-.87,-.42],
 [210,.46,.66,-.61,.39,.71,-.59],
 [322,.43,-.71,-.55,.37,-.91,-.36],
 [435,.54,-.84,-.12,.54,-.79,.38],
 [735,.27,-.97,.02,.25,-.97,.21],
];
for (const track of [bowling, leading])
  for (const key of track) if (key.length === 4) key.push(...key.slice(1));
// Trunk pitch, shoulder turn, lateral bend and pelvis rotation.
// prettier-ignore
const trunk=[
 [-640,.16,.08,-.045,.06],[-475,.13,-.22,-.13,.11],[-365,.045,-.46,-.17,-.06],
 [-253,-.045,-.72,-.09,-.32],[-162,-.14,-.85,.045,-.45],
 [-82,-.08,-.47,-.18,-.13],[0,.18,.14,-.39,.11],
 [72,.62,.61,-.39,.27],[159,.91,.78,-.25,.34],[242,.8,.58,-.19,.34],
 [361,.45,.14,-.09,.09],[535,.24,-.14,-.02,-.1],[735,.13,-.1,0,0]
];
// Pelvis distance and height. The last stride ends with the left foot
// braced under the body, then the right leg comes around, clear of the pitch.
// prettier-ignore
const travel=[
 [-1350,-5.96,.898],[-1260,-5.79,.859],[-1160,-5.34,.951],[-1060,-4.84,.857],
 [-960,-4.36,.958],[-860,-3.86,.856],[-760,-3.37,.959],[-660,-2.88,.857],
 [-560,-2.4,.96],[-460,-1.91,.858],[-366,-1.46,.965],[-310,-1.19,1.014],
 [-245,-.91,.91],[-191,-.7,.831],[-114,-.43,.86],[-74,-.288,.821],
 [-32,-.121,.889],[0,0,.910],[65,.232,.893],[129,.443,.85],
 [195,.65,.933],[280,.94,.87],[368,1.215,.91],[469,1.5,.849],[610,1.755,.899],[735,1.84,.888],
];
// Extend the original running gait in world space. Only the start is
// translated. Both tracks meet the same bound and release keys.
function approachTracks(spin) {
  const count = spin ? 0 : paceSteps;
  const lead = count * stepMs,
    distance = count * 0.98;
  const pelvis = travel
    .slice(0, 3)
    .map(([t, z, h]) => [t - lead, z - distance, h]);
  for (let k = count; k > 0; k--) {
    pelvis.push(
      [-1060 - k * stepMs, -4.84 - k * 0.98, 0.857],
      [-960 - k * stepMs, -4.35 - k * 0.98, 0.958],
    );
  }
  pelvis.push(...travel.slice(3));
  const start = -runUpMs(spin);
  const right = [
      [start, -6.085 - distance, 0.095, 0],
      [start + 70, -6.085 - distance, 0.095, 0],
      [start + 110, -6.054 - distance, 0.18, 0.53],
    ],
    left = [
      [start, -5.75 - distance, 0.095, 0],
      [start + 100, -5.75 - distance, 0.095, 0],
    ];
  // Repeated Z targets lock each planted boot to the ground.
  for (let i = -count; i < 4; i++) {
    const foot = i % 2 === 0 ? right : left,
      t = -1060 + i * stepMs,
      z = i === 3 ? -1.91 : -4.84 + i * 0.98;
    foot.push(
      [t - 136, z - 0.98, 0.49, 1.2],
      [t - 90, z - 0.5, 0.374, 0.88],
      [t - 53, z - 0.03, 0.172, 0.21],
      [t - 30, z, 0.095, 0],
      [t + 28, z, 0.095, 0],
      [t + 80, z + 0.04, 0.193, 0.61],
    );
  }
  // prettier-ignore
  right.push([-369,-1.56,.543,.98],[-318,-1.04,.526,.77],[-275,-.815,.271,.4],
 [-244,-.786,.095,0],[-181,-.786,.095,0],[-125,-.756,.19,.58],[-65,-.68,.228,1.14],
 [0,-.558,.354,1.24],[84,-.396,.626,1.43],[154,-.018,1.036,1.62],
 [214,.34,.864,1.42],[273,1.011,.221,.34],[302,1.087,.095,0],[390,1.087,.095,0],
 [466,1.127,.205,.73],[548,1.485,.32,.83],[651,1.936,.095,0],[735,1.936,.095,0]);
  // prettier-ignore
  left.push([-314,-1.742,.462,1.2],[-251,-1.33,.654,1.45],[-186,-.68,.637,1.12],
 [-130,-.1,.385,.45],[-76,.06,.095,0],[58,.06,.095,0],[128,.091,.182,.49],
 [190,.184,.36,1.1],[262,.484,.543,1.16],[340,1.14,.38,.78],[433,1.648,.095,0],[735,1.648,.095,0]);

  return { pelvis, left, right };
}
const paceTracks = approachTracks(false),
  spinTracks = approachTracks(true);
// Shorten only the spinner's approach. The bound and follow-through retain
// their existing timing and the same world-space front foot position.
function along(z, spin) {
  if (!spin) return z;
  return z * 0.72 + Math.max(0, -1.91 - z) * 0.13;
}
export function studioRun(dt, spin) {
  const lead = (runUpMs(spin) - 540) / 540;
  const cycle = lead + 4.5,
    elapsed = Math.max(0, dt) % cycle;
  const ms =
    elapsed < lead
      ? -runUpMs(spin) + elapsed * 540
      : elapsed < lead + 3
        ? (elapsed - lead - 2) * 270
        : 270 + (elapsed - lead - 3) * 490;
  return { ms, rear: Math.floor(Math.max(0, dt) / cycle) % 2 === 1 };
}

export function placeAnkle(p, i, foot, angle) {
  const thigh = p.legs[i],
    knee = p.knees[i],
    boot = p.boots[i],
    s = i ? 1 : -1;
  const base = V(s * p.hipWidth, 0, 0)
    .applyQuaternion(p.hips.quaternion)
    .add(p.hips.position);
  base.y += 0.02;
  thigh.position.copy(base);
  const reach = knee.position.length() + boot.position.length();
  foot
    .sub(base)
    .clampLength(0.12, reach - 0.0001)
    .add(base);
  const facing = rot(0, s * 0.075, 0),
    joint = hinge(base, foot, V(s * 0.11, 0, 1), knee.position, boot.position);
  const top = align(facing, knee.position, joint.clone().sub(base));
  const shin = align(facing, boot.position, foot.clone().sub(joint));
  thigh.quaternion.copy(top);
  knee.quaternion.copy(top).invert().multiply(shin);
  boot.quaternion
    .copy(shin)
    .invert()
    .multiply(rot(angle, -s * 0.14, 0));
}
function arm(p, i, directions, t) {
  const upper = V(...directions.slice(0, 3)).normalize(),
    lower = V(...directions.slice(3)).normalize();
  // When the hand sweeps straight out to the right, the horizontal
  // projection almost vanishes. Hold a forward reference to avoid wrist roll.
  const wide = i ? 0 : smooth((t + 590) / 108) * (1 - smooth((t + 329) / 133));
  const frame = (dir) =>
    rot((1 - wide) * Math.atan2(-dir.z, -dir.y) - (wide * Math.PI) / 2, 0, 0);
  // Use a continuous side axis through the overhead arc.
  const a = align(frame(upper), p.elbowRest, upper);
  const b = align(frame(lower), p.wristRest, lower);
  p.arms[i].quaternion.copy(p.body.quaternion).invert().multiply(a);
  p.elbows[i].quaternion.copy(a).invert().multiply(b);
  p.gloves[i].rotation.set(-0.42, 0, 0);
}
export function inHand(p) {
  return p.gloves[0].localToWorld(V(0, -0.046, 0.038));
}
function motion(p, t, spin) {
  const { pelvis, right, left } = spin ? spinTracks : paceTracks;
  const [z, h] = sample(pelvis, t);
  const kick = smooth((t + 36) / 185) * (1 - smooth((t - 190) / 129));
  const gather = smooth((t + 670) / 173);
  const jog =
    Math.sin(((t + 1060) * Math.PI) / stepMs) *
    smooth((t + runUpMs(spin)) / 155);
  const shift = 0.39 * smooth((t - 65) / 510);
  // Pass the umpire on the right, then move in towards the stumps
  // while airborne in the bound. This leaves both foot contacts fixed.
  const approach = 0.29 * (1 - smooth((t + 380) / 132));
  p.root.position.set(approach + shift, 0, along(z, spin));
  const [pitch, yaw, lean, hip] = sample(trunk, t);
  p.hips.rotation.set(0, hip * gather + 0.09 * jog * (1 - gather), 0);
  p.hips.position.set(0, h - 0.02, 0);
  p.body.position.set(0, h, 0);
  p.body.rotation.set(
    pitch,
    yaw * gather - 0.13 * jog * (1 - gather),
    lean * gather,
    "ZXY",
  );
  p.head.quaternion
    .copy(p.body.quaternion)
    .invert()
    .multiply(rot(pitch * 0.32, yaw * 0.23, lean * 0.55));
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1,
      [az, ay, ax] = sample(i ? left : right, t);
    const offset = i
      ? 0.094 - 0.045 * smooth((t - 200) / 207)
      : -0.101 - 0.172 * kick + 0.08 * smooth((t - 215) / 108);
    const anchorX = i
      ? 0.46 * smooth((t - 160) / 240)
      : 0.22 * smooth((t - 180) / 112) + 0.17 * smooth((t - 456) / 183);
    const x = offset + anchorX - shift;
    const lift = spin ? 0.7 + 0.3 * gather : 1;
    placeAnkle(
      p,
      i,
      V(x, 0.095 + (ay - 0.095) * lift, along(az, spin) - along(z, spin)),
      ax * lift,
    );
    const dir = sample(i ? leading : bowling, t),
      pump = [
        s * 0.24,
        -1,
        s * 0.23 * jog,
        -s * 0.51,
        0.43 + s * 0.18 * jog,
        0.91,
      ];
    arm(
      p,
      i,
      dir.map((v, j) => pump[j] + (v - pump[j]) * gather),
      t,
    );
  }
}
// Calibrate once against the engine's exact launch point using the actual
// fingertip transform. Playback is deterministic, including skipped frames.
const anchors = new WeakMap();
export function deliveryPose(p, ms, spin = false) {
  if (p.pumpHands?.[0].palm.visible) {
    for (const hand of p.pumpHands) {
      hand.rest.visible = true;
      hand.palm.visible = false;
    }
    p.shout.visible = false;
  }
  const t = clamp(
    ms * (spin ? (ms < 0 ? 1 - 0.2 * smooth((ms + 590) / 395) : 0.8) : 1),
    -runUpMs(spin),
    735,
  );
  let origin = anchors.get(p);
  if (!origin) {
    motion(p, 0, false);
    origin = V(0.39, 2.18, -9).sub(inHand(p));
    anchors.set(p, origin);
  }
  motion(p, t, spin);
  p.root.position.x += origin.x;
  p.root.position.z += origin.z;
  p.body.position.y +=
    origin.y * smooth((t + 120) / 120) * (1 - smooth(t / 130));
}
