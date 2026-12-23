import { hold } from "./stance.js";
import * as T from "three";
import { pose, grip } from "./animation.js";
const V = (...a) => new T.Vector3(...a),
  up = V(0, 1, 0);
function curve(v) {
  const x = T.MathUtils.clamp(v, 0, 1);
  return x * x * (3 - 2 * x);
}
// Link the pendant to both ends of the chain, and solve the free arm
// from the shoulder through the elbow to the edge of the ring.
export function makeSalute(body) {
  const piece = (geometry, color) => {
    const m = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({ color, roughness: 0.5 }),
    );
    m.castShadow = true;
    body.add(m);
    return m;
  };
  const gold = "#ffca56";
  const pendant = piece(new T.TorusGeometry(0.018, 0.004, 8, 36), gold);
  const link = (r, color, r2 = r) =>
    piece(new T.CylinderGeometry(r2, r, 1, 16), color);
  const chain = [link(0.0022, gold), link(0.0022, gold)];
  function connect(mesh, a, b) {
    const dir = b.clone().sub(a);
    mesh.scale.y = dir.length();
    mesh.quaternion.setFromUnitVectors(up, dir.normalize());
    mesh.position.copy(a).lerp(b, 0.5);
  }
  return (p, seconds) => {
    const t = Math.min(3.45, Math.max(0, seconds)),
      jump = Math.max(0, 1 - ((t - 0.38) / 0.34) ** 2);
    const lift = curve((t - 0.12) / 0.48),
      lean = curve((t - 0.88) / 0.54),
      kiss = curve((t - 1.37) / 0.56) - curve((t - 2.23) / 0.52),
      salute = curve((t - 2.34) / 0.55);
    pose(p, t);
    p.root.position.y = 0.205 * jump;
    p.legs[0].rotation.x = -1.15 * jump;
    p.knees[0].rotation.x = 1.07 * jump;
    p.legs[1].rotation.x = 0.29 * jump;
    p.body.rotation.set(
      0.04 + 0.07 * kiss - 0.14 * jump,
      -0.15 + 0.25 * lean - 0.21 * salute,
      0.08 * jump,
    );
    p.head.rotation.set(
      -0.18 * jump + 0.19 * kiss - 0.115 * salute,
      0.08 - 0.16 * lean + 0.22 * salute,
      0,
    );
    p.blade.position.set(
      0.42,
      0.21 + 0.64 * lift - 0.53 * lean + 0.42 * salute,
      0.26,
    );
    p.blade.rotation.set(
      0.54 - 0.4 * lift + 0.21 * lean,
      0,
      -0.92 + 0.53 * lift - 0.65 * lean + 0.52 * salute,
    );
    grip(p, true);
    const mouth = V(0, -0.028, 0.111)
      .applyQuaternion(p.head.quaternion)
      .add(p.head.position);
    const ring = V(0, 0.394, 0.167).lerp(mouth, kiss);
    pendant.position.copy(ring);
    for (const [i, c] of chain.entries())
      connect(c, V(i ? 0.072 : -0.072, 0.605, 0.078), ring);
    const hand = V(-0.33, 0.12 + 0.67 * jump, 0.29)
      .lerp(ring.clone().add(V(-0.038, -0.039, 0.039)), lean)
      .lerp(V(-0.31, 0.65, 0.475), salute);
    hold(p, 0, p.hand, undefined, V(-0.75, -1, -0.12), hand);
  };
}
