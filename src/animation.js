import { hold } from "./stance.js";
import { Vector3, Quaternion } from "three";
import { clamp } from "./common.js";
const V = (...a) => new Vector3(...a),
  pi = Math.PI;
// Attach each glove to its own position on the handle in torso space.
export function grip(p, one = false) {
  if (p.detailed) {
    if (!one) hold(p, 0, p.hand);
    hold(p, 1, p.hand, one ? 0 : undefined);
    return;
  }
  const palm = V(0, -0.521, 0.157);
  for (let i = one ? 1 : 0; i < 2; i++) {
    const arm = p.arms[i];
    let dest = V(0, one ? 0 : i ? 0.055 : -0.081, 0)
      .applyQuaternion(p.blade.quaternion)
      .add(p.blade.position)
      .sub(arm.position);
    arm.scale.set(1, clamp(dest.length() / palm.length(), 0.63, 1.36), 1);
    arm.quaternion.setFromUnitVectors(
      palm.clone().multiply(arm.scale).normalize(),
      dest.normalize(),
    );
  }
}
export function pose(p, t, run = 0, celebrate = 0) {
  const s = Math.sin(t * 15) * run;
  if (p.boots?.length) {
    p.body.position.set(0, 0.91, 0);
    p.body.rotation.order = "XYZ";
    p.hips.rotation.set(0, 0, 0);
    p.hips.position.set(0, 0.89, 0);
    p.head.rotation.set(0, 0, 0);
    for (let i = 0; i < 2; i++) {
      p.legs[i].position.set((i ? 1 : -1) * (p.hipWidth ?? 0.114), 0.91, 0);
      p.legs[i].rotation.y = 0;
      if (p.detailed) p.legs[i].rotation.z = (i ? 1 : -1) * 0.105;
      p.boots[i].quaternion.identity();
      p.elbows[i].scale.setScalar(1);
      p.forearms[i].scale.setScalar(1);
      p.forearms[i].quaternion.identity();
      if (p.wristRest) p.gloves[i].position.copy(p.wristRest);
      else p.gloves[i].position.set(0, -0.266, 0.139);
      p.gloves[i].quaternion.identity();
      p.arms[i].scale.setScalar(1);
    }
  }
  if (p.blade) {
    p.hips.position.y = 0.89;
    p.head.rotation.x = 0;
    p.legs.forEach((leg, i) => {
      leg.position.y = 0.91;
      leg.rotation.z = (i ? 1 : -1) * 0.15;
    });
  }
  p.knees.forEach((k, i) =>
    k.rotation.set(Math.max(0, i ? -s : s) * 0.73, 0, 0),
  );
  p.body.rotation.set(0.08 + 0.18 * run, 0, 0);
  p.body.position.y = 0.91 + Math.abs(s) * 0.054 + Math.sin(t * 2) * 0.006;
  p.legs[0].rotation.x = s * 0.72;
  p.legs[1].rotation.x = -s * 0.72;
  p.arms[0].rotation.set(-s * 0.88 - celebrate * 2.6, 0, -celebrate * 0.4);
  p.arms[1].rotation.set(s * 0.88 - celebrate * 2.6, 0, celebrate * 0.4);
  if (p.blade) {
    p.body.rotation.y = -0.47;
    p.head.rotation.y = 0.45;
    p.blade.position.set(-0.066, 0.167, 0.455);
    p.blade.rotation.set(2.82, 0, 0.34 + Math.sin(t * 3) * 0.075);
    if (run) {
      p.elbows[0].quaternion.identity();
      p.body.rotation.y = 0.05;
      p.head.rotation.y = 0;
      p.blade.position.set(0.35, 0.04, 0.3);
      p.blade.rotation.set(1.75, 0, -0.42);
    }
    if (celebrate) {
      p.body.rotation.y = -0.3;
      p.blade.position.set(0.38, 0.93 + 0.05 * Math.sin(t * 8), 0.22);
      p.blade.rotation.set(0.15, 0, -0.4);
    }
    grip(p, !!run || !!celebrate);
  }
}
export function signal(u, a, t) {
  const [l, r] = u.arms;
  if (a.out) l.rotation.x = -2.95;
  else if (a.extra === "Wide") {
    l.rotation.z = -pi / 2;
    r.rotation.z = pi / 2;
  } else if (a.extra === "No ball") r.rotation.z = pi / 2;
  else if (a.r === 6) l.rotation.x = r.rotation.x = -pi;
  else if (a.r === 4) {
    r.rotation.x = -1.48;
    r.rotation.y = Math.sin(t * 8) * 1.4;
  }
}
