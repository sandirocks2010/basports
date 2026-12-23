import { Vector3, Quaternion } from "three";
import { align } from "./stance.js";
import { placeAnkle } from "./delivery.js";
import { clamp } from "./common.js";

const V = (...a) => new Vector3(...a);
const Z = V(0, 0, 1),
  Y = V(0, 1, 0);
const turn = (axis, a) => new Quaternion().setFromAxisAngle(axis, a);
function ease(t, begin, end) {
  const u = clamp((t - begin) / (end - begin), 0, 1);
  return u * u * (3 - 2 * u);
}

// The supplied 2.07 s reference cuts to the bowler at 0.17 s. His elbows
// reach shoulder height near 0.54 s, then his gaze turns and the palms open.
// Add a lead-in from the delivery stance and ease out in the match result beat.
export function bumrahWicket(p, t) {
  const spread = ease(t, 0, 0.46),
    open = ease(t, 0.19, 0.85),
    gaze = ease(t, 0.14, 0.79),
    hold = ease(t, 0.7, 1.45),
    relax = ease(t, 2.48, 3.39),
    back = ease(t, 2.21, 3.19),
    step = ease(t, 0.27, 1.16),
    follow = ease(t, 1.15, 1.98);
  const sway = 0.061 * step + 0.049 * follow - 0.019 * back,
    height =
      0.887 +
      0.014 * spread -
      0.024 * Math.sin(Math.PI * step) -
      0.017 * Math.sin(Math.PI * follow) -
      0.013 * relax;
  p.body.position.set(sway, height, 0.057 * step + 0.038 * follow);
  p.hips.position.copy(p.body.position);
  p.hips.position.y -= 0.02;
  p.hips.rotation.set(0, -0.06 - 0.09 * step + 0.06 * follow, 0);
  p.body.rotation.set(
    0.078 - 0.124 * spread + 0.037 * hold + 0.047 * relax,
    -0.06 - 0.197 * gaze + 0.111 * back,
    0.021 + 0.033 * hold - 0.047 * back,
    "YXZ",
  );
  p.head.rotation.set(
    0.025 - 0.049 * open + 0.034 * hold + 0.045 * back,
    -0.025 - 0.342 * gaze - 0.058 * hold + 0.368 * back,
    -0.016 * open - 0.02 * hold + 0.046 * back,
    "YXZ",
  );
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1,
      u = i ? step : follow;
    placeAnkle(
      p,
      i,
      V(
        s * 0.153 + (i ? 0.143 : 0.103) * u,
        0.095 + 0.064 * Math.sin(Math.PI * u),
        (i ? -0.088 : 0.082) + (i ? 0.235 : 0.047) * u,
      ),
      0.12 * Math.sin(Math.PI * u),
    );
    const lift = ease(t, i ? 0.01 : 0, i ? 0.47 : 0.44);
    const angle =
      0.24 + 1.21 * lift + 0.14 * open + s * 0.034 * hold - 1.21 * relax;
    const a = turn(Z, s * angle);
    const top = align(
      a,
      p.elbowRest,
      V(s * Math.sin(angle), -Math.cos(angle), 0.09 + 0.18 * (1 - lift)),
    );
    const lower =
      angle + 0.038 + 0.095 * open + 0.044 * s * hold - 0.15 * relax;
    const fore = align(
      turn(Z, s * lower),
      p.wristRest,
      V(
        s * Math.sin(lower),
        -Math.cos(lower),
        0.34 - 0.25 * open + 0.38 * relax,
      ),
    );
    p.arms[i].quaternion.copy(top);
    p.elbows[i].quaternion.copy(top).invert().multiply(fore);
    // Finger direction continues the forearm, with the palm facing upward.
    const palm = turn(
      Z,
      s * (lower + 0.075 + 0.13 * open - 0.12 * relax),
    ).multiply(
      turn(Y, s * (0.35 + 0.98 * spread + 0.12 * open - 1.04 * relax)),
    );
    p.gloves[i].quaternion.copy(fore).invert().multiply(palm);
  }
}
