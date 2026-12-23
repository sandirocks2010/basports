import { Vector3, Quaternion, Matrix4 } from "three";
import { hold } from "./stance.js";
import { clamp } from "./common.js";
const v = (...xyz) => new Vector3(...xyz);
const ease = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
// Seconds from the supplied clip. The left glove is on the grip and the
// right supports the blade. Both targets move with the same rigid bat.
export function batRaise(p, t) {
  const point = ease(t / 0.49),
    dip = ease((t - 0.23) / 0.43),
    lift = ease((t - 0.81) / 0.23),
    settle = ease((t - 1.03) / 0.62),
    relax = ease((t - 2.12) / 0.84);
  p.body.rotation.set(
    0.035 + 0.105 * dip - 0.16 * lift,
    -0.09 - 0.61 * point + 0.29 * lift + 0.24 * relax,
    0.065 * lift,
    "YXZ",
  );
  p.body.position.y =
    0.91 - 0.021 * dip + 0.024 * lift + 0.004 * Math.sin(t * 4);
  p.head.rotation.set(
    0.04 + 0.193 * dip + 0.076 * lift - 0.193 * settle - 0.09 * relax,
    0.04 + 0.16 * point - 0.27 * lift + 0.19 * relax,
    0.055 * dip + 0.195 * lift - 0.105 * settle - 0.15 * relax,
    "YXZ",
  );
  const axis = v(-0.935, 0.115, -0.326)
    .lerp(v(-0.392, -0.315, -0.865), point)
    .lerp(v(-0.182, -0.978, 0.093), lift)
    .lerp(v(-0.178, -0.978, 0.115), settle)
    .lerp(v(-0.62, -0.782, 0.06), relax)
    .normalize();
  const across = axis
    .clone()
    .cross(v(0, 0, 1))
    .normalize();
  // Roll the blade onto its edge as it passes the helmet grille.
  p.blade.quaternion
    .setFromRotationMatrix(
      new Matrix4().makeBasis(across, axis, across.clone().cross(axis)),
    )
    .multiply(
      new Quaternion().setFromAxisAngle(v(0, 1, 0), 1.14 * lift - 0.6 * relax),
    );
  p.blade.position
    .set(0.174, 0.307, 0.447)
    .lerp(v(0.079, 0.613, 0.544), point)
    .lerp(v(0.249, 0.893, 0.233), lift)
    .lerp(v(0.238, 0.861, 0.247), settle)
    .lerp(v(0.27, 0.572, 0.362), relax);
  p.blade.position.z += 0.173 * 4 * lift * (1 - lift);
  hold(p, 0, 1, 0.408 - 0.055 * lift, v(-1, -1, -0.35));
  p.gloves[0].rotateY(1.95);
  hold(p, 1, 1, 0.005, v(1, -0.34 + 0.19 * lift, -0.25));
}
