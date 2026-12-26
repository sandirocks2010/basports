import { Vector3, Quaternion, Matrix4 } from "three";
import { clamp } from "./common.js";
// Striker space: +Z points up the pitch. Mirror the targets, never the
// shirt or player mesh, so names and numbers stay the right way round.
const V = (...v) => new Vector3(...v),
  Q = () => new Quaternion(),
  up = V(0, 1, 0);
const yaw = (a) => Q().setFromAxisAngle(up, a);
function ease(x) {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
}
const defaultElbow = V(0, -0.255, 0.018),
  defaultWrist = V(0, -0.266, 0.139);
const kneeRest = V(0, -0.43, 0.052),
  ankleRest = V(0, -0.384, -0.052);

export function align(base, rest, delta) {
  return Q()
    .setFromUnitVectors(
      rest.clone().applyQuaternion(base).normalize(),
      delta.clone().normalize(),
    )
    .multiply(base);
}
// Two-link inverse kinematics with an explicit bend direction. Offset the
// elbow or knee perpendicular to the line between the fixed endpoints.
export function hinge(start, end, pole, upper, lower) {
  const axis = end.clone().sub(start),
    d = Math.max(0.0001, axis.length());
  axis.divideScalar(d);
  const along = (d * d + upper.lengthSq() - lower.lengthSq()) / (2 * d);
  const bend = pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  return start
    .clone()
    .addScaledVector(axis, along)
    .addScaledVector(
      bend,
      Math.sqrt(Math.max(0, upper.lengthSq() - along * along)),
    );
}
function placeFoot(p, i, h, step, shuffle) {
  const front = (i ? 1 : -1) === h,
    sign = front ? 1 : -1;
  const leg = p.legs[i],
    knee = p.knees[i],
    boot = p.boots[i];
  leg.position
    .set((i ? 1 : -1) * (p.hipWidth ?? 0.114), 0, 0)
    .applyQuaternion(p.hips.quaternion)
    .add(p.body.position);
  const foot = V(
    h * (front ? -0.079 - 0.03 * step : -0.018),
    0.107 + (front ? 0.033 * Math.sin(step * Math.PI) : 0),
    sign * 0.247 + (front ? 0.24 * step : 0),
  );
  if (shuffle) {
    const { lag, phase } = shuffle;
    const lift = front
      ? 0.5 + 0.5 * Math.sin(phase)
      : 0.5 - 0.5 * Math.sin(phase);
    foot.x += lag * (0.72 - lift * 1.32);
    foot.y += Math.abs(lag) * 0.62 * lift;
  }
  const facing = yaw(-h * (front ? 1.13 - 0.52 * step : 1.47));
  const joint = hinge(
    leg.position,
    foot,
    V(0, 0, 1).applyQuaternion(facing),
    kneeRest,
    ankleRest,
  );
  const top = align(facing, kneeRest, joint.clone().sub(leg.position));
  const shin = align(facing, ankleRest, foot.clone().sub(joint));
  leg.quaternion.copy(top);
  knee.quaternion.copy(top).invert().multiply(shin);
  boot.quaternion.copy(shin).invert().multiply(facing);
}
export function hold(p, i, h, distance, pole, target) {
  const elbowRest = p.elbowRest ?? defaultElbow,
    wristRest = p.wristRest ?? defaultWrist;
  const front = (i ? 1 : -1) === h;
  const arm = p.arms[i],
    fore = p.elbows[i],
    hand = p.gloves[i];
  const palm =
    target ??
    V(
      0,
      distance ??
        (p.detailed ? (front ? -0.054 : 0.067) : front ? -0.074 : 0.053),
      0,
    )
      .applyQuaternion(p.blade.quaternion)
      .add(p.blade.position);
  const bend = pole ?? (front ? V(h, -0.73, -0.17) : V(-h, -0.86, -0.29));
  const joint = hinge(arm.position, palm, bend, elbowRest, wristRest);
  const upper = joint.clone().sub(arm.position),
    lower = palm.clone().sub(joint);
  const upperQ = align(Q(), elbowRest, upper),
    lowerQ = align(Q(), wristRest, lower);
  // The glove centres stay locked to the handle even on a reaching shot.
  // Scale the meshes along their local bone axes, leaving the gloves rigid.
  const stretch = upper.length() / elbowRest.length();
  arm.quaternion.copy(upperQ);
  arm.scale.set(1, stretch, stretch);
  fore.scale.set(1, 1 / stretch, 1 / stretch);
  fore.quaternion.identity();
  const sleeve = p.forearms[i];
  sleeve.quaternion.copy(upperQ).invert().multiply(lowerQ);
  const reach = lower.length() / wristRest.length();
  sleeve.scale.set(1, reach, reach);
  hand.position.copy(lower).applyQuaternion(upperQ.clone().invert());
  hand.quaternion
    .copy(upperQ)
    .invert()
    .multiply(target ? lowerQ : p.blade.quaternion);
}
// Provide a stable face normal even as the blade swings through vertical.
function bladeFrame(axis, h) {
  const across = V(1, 0, 0);
  if (Math.abs(axis.x) > 0.97) across.set(1, 0, h * 0.45);
  const normal = across.clone().cross(axis).normalize();
  return Q().setFromRotationMatrix(
    new Matrix4().makeBasis(axis.clone().cross(normal), axis, normal),
  );
}
export function stance(
  p,
  {
    lift = 0,
    step = 0,
    drive = 0,
    finish = 0,
    watch = 0,
    settle = 0,
    contact = null,
    aim = 0,
    loft = false,
    block = false,
    shuffle = null,
  } = {},
) {
  const h = p.hand;
  const transfer = step * (1 - 0.12 * finish);
  p.body.position.set(
    h * (0.03 - 0.072 * transfer),
    0.852 - 0.036 * transfer + 0.026 * finish,
    0.017 + 0.148 * transfer,
  );
  p.hips.position.copy(p.body.position);
  p.hips.position.y -= 0.02;
  p.hips.rotation.set(0, -h * (1.35 - 0.39 * drive - 0.32 * finish), 0);
  for (let i = 0; i < 2; i++) placeFoot(p, i, h, step, shuffle);
  const turn = -h * (1.27 + 0.04 * lift - 0.54 * drive - 0.98 * finish);
  p.body.rotation.set(
    0.455 + 0.025 * lift - 0.117 * drive - 0.23 * finish,
    turn,
    -h * (0.035 + 0.12 * drive - 0.12 * finish),
    "YXZ",
  );
  // Counter-rotate at the neck so the eyes stay level through the pickup.
  p.head.quaternion
    .copy(p.body.quaternion)
    .invert()
    .multiply(yaw(-h * 0.095 + aim * 0.39 * finish))
    .multiply(
      Q().setFromAxisAngle(V(1, 0, 0), 0.049 + 0.195 * watch - 0.24 * finish),
    );
  // Compact raised guard. The toe stays just outside the gloves in
  // the bowler's view, rotating farther back as the delivery approaches.
  const theta = 1.89 + 0.185 * lift + 0.032 * settle;
  const ready = V(-0.075 * h, -Math.cos(theta), -Math.sin(theta)).normalize();
  const hands = V(
    -h * (0.442 + 0.016 * lift),
    1.005 + 0.044 * lift + 0.007 * settle,
    0.046 - 0.075 * lift,
  );
  let orientation = bladeFrame(ready, h);
  if (contact && drive > 0) {
    // Solve backwards from the same impact sample as the scoring engine.
    const pivot = V(
      clamp(contact.x * 0.45 - h * 0.17, -0.48, 0.48),
      clamp(contact.y + 0.435, 0.75, 1.39),
      0.449,
    );
    const delta = contact.clone().sub(pivot);
    if (delta.length() < 0.28) pivot.z -= 0.19;
    const axis = contact.clone().sub(pivot).normalize();
    const depth = clamp(contact.distanceTo(pivot), 0.28, 0.758);
    const grip = contact.clone().addScaledVector(axis, -depth);
    const end = block
      ? grip.clone().add(V(0, 0.04, 0.038))
      : V(0.13 * h, loft ? 1.51 : 1.36, 0.53);
    const follow = block
      ? axis
      : V(0.55 * h - aim * 0.22, loft ? 1 : 0.56, 0.36).normalize();
    hands.lerp(grip, drive).lerp(end, finish);
    orientation
      .slerp(bladeFrame(axis, h), drive)
      .slerp(bladeFrame(follow, h), finish);
  }
  const inverse = p.body.quaternion.clone().invert();
  p.blade.position.copy(hands).sub(p.body.position).applyQuaternion(inverse);
  p.blade.quaternion.copy(inverse).multiply(orientation);
  for (let i = 0; i < 2; i++) hold(p, i, h);
}
export function guard(p, t, g, dt, at, point, shuffle = null) {
  const flight = g.phase === "flight",
    play = g.phase === "play";
  if (!flight && !play) return stance(p, { settle: Math.sin(t * 3.55) });
  const back = play
    ? 1
    : flight
      ? ease((dt + 180) / Math.max(430, at * 0.69))
      : 0;
  const lift = back * (1 - 0.75 * (play && !g.shot ? ease(dt / 320) : 0));
  // A late shot still needs a short swing instead of a one-frame jump to contact.
  const drive = !g.shot
    ? 0
    : play
      ? ease((dt + clamp((g.contactAt ?? 0) - g.shot.time, 0, 92)) / 88)
      : ease((dt - at + 190) / 190) * ease((dt - g.shot.time) / 88);
  const step = g.leaveWide
    ? 0
    : play
      ? 1
      : flight
        ? ease((dt - at + 350) / 330)
        : 0;
  const finish = play && g.shot ? ease((dt - 88) / 375) : 0;
  const contact = point ? p.root.worldToLocal(V(...point)) : null;
  const settle = Math.sin(3.55 * t) * (flight ? 1 - ease((dt + 940) / 540) : 1);
  stance(p, {
    lift,
    step,
    drive,
    finish,
    contact,
    aim: g.aim,
    settle: play ? 0 : settle,
    watch: play ? 1 : flight ? ease(dt / at) : 0,
    loft: ["loft", "power"].includes(g.shot?.type),
    block: g.shot?.type === "block",
    shuffle,
  });
}
