import { jerseyPanel } from "./fabric.js";
import * as T from "three";
import { clamp } from "./common.js";
const V = (...a) => new T.Vector3(...a);
const ease = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
// An articulated arm drives a flexible jersey. Each section follows the hand
// with a different delay. The hem falls as the arm slows.
export function makeWave(parent, kit, texture) {
  const map = texture(512, 640, (c, w, h) => {
    c.scale(w / 512, h / 512);
    jerseyPanel(c, kit, "GANGULY", 99);
  });
  const w = 28,
    h = 35,
    geo = new T.PlaneGeometry(1, 1, w, h);
  const mat = new T.MeshStandardMaterial({
    map,
    side: T.DoubleSide,
    roughness: 0.88,
  });
  const cloth = new T.Mesh(geo, mat);
  cloth.frustumCulled = false;
  parent.add(cloth);
  return { cloth, w, h };
}
export function wave(p, seconds) {
  const t = seconds,
    lift = ease(t / 0.48),
    beat = Math.sin(8 * t);
  p.root.rotation.y = 0.12 * Math.sin(t * 6);
  p.body.position.y = 0.916 + 0.024 * Math.abs(Math.sin(5 * t));
  p.body.rotation.set(-0.045, -0.14 + 0.15 * Math.sin(t * 5), 0.04 * beat);
  p.head.rotation.set(
    -0.085 + 0.038 * beat,
    0.015 - 0.07 * Math.cos(t * 5),
    -0.03 * beat,
  );
  p.legs[0].rotation.z = -0.21;
  p.legs[1].rotation.z = 0.21;
  const arm = p.arms[0],
    palm = p.elbowRest.clone().add(p.wristRest);
  const dir = V(
    -0.38 + 0.32 * lift * Math.cos(8 * t),
    -0.16 + lift * 1.23,
    0.17 + lift * 0.3 * beat,
  ).normalize();
  arm.quaternion.setFromUnitVectors(palm.clone().normalize(), dir);
  p.arms[1].rotation.set(
    -0.44 - 0.51 * lift + 0.14 * beat,
    0,
    0.36 + 0.47 * lift,
  );
  const hand = arm.localToWorld(palm.clone());
  const origin = p.root.worldToLocal(hand);
  const { cloth, w, h } = p.wave,
    geo = cloth.geometry,
    pos = geo.attributes.position;
  for (let j = 0; j <= h; j++) {
    const s = j / h,
      a = t * 8 - s * 0.83,
      dx = Math.cos(a),
      dz = Math.sin(a);
    const span =
      (0.008 +
        0.145 * ease(s * 4) +
        0.065 * Math.exp(-(((s - 0.23) / 0.093) ** 2))) *
      (0.79 + 0.16 * Math.cos(2 * t + s));
    for (let i = 0; i <= w; i++) {
      const u = (2 * i) / w - 1,
        fold = s * 0.028 * Math.sin(10 * u + 7 * s - 8 * t);
      const radius = 0.72 * s * lift + 0.05 * s + fold;
      const side = u * span,
        twist = 0.61 + 0.39 * Math.sin(s * 6 + 4 * t);
      const y =
        s * (0.32 - 0.7 * (1 - lift)) -
        0.3 * s * s +
        0.078 * s * Math.sin(t * 6 - s * 4) +
        fold +
        twist * side;
      pos.setXYZ(
        j * (w + 1) + i,
        origin.x + radius * dx - side * dz,
        origin.y + y,
        origin.z + radius * dz + side * dx,
      );
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}
