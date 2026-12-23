import { Vector3, Quaternion, MathUtils } from "three";
import { placeAnkle, sample } from "./delivery.js";
import { align } from "./stance.js";
import { celebrationMs } from "./celebrations.js";

const V = (...a) => new Vector3(...a);
const ease = MathUtils.smoothstep;
// Seconds in the supplied slow-motion clip. Keep the open-hand wind-up,
// short downward whip and slower fist lift in the same result window.
// Torso pitch, turn, roll, pelvis turn, knee dip, head pitch and head turn.
// prettier-ignore
const trunk = [
 [0,    .04, -.74, .01, -.35, .00, .01, -.42],
 [.9,   .16, -.56, .06, -.27, .02, .16, .12],
 [1.52, .32, -.93, .11, -.41, .05, .16, .28],
 [2.16, .48,-1.28, .22, -.54, .09, .12, .42],
 [2.42, .59, -.54, .17, -.32, .11, .03, .16],
 [2.69, .61,  .13,-.07,  .05, .12,-.12, .18],
 [3.02, .49,  .67,-.22,  .29, .09,-.02,-.11],
 [3.56, .31,  .45,-.12,  .21, .05, .11,-.18],
 [4.15, .09,  .18,-.06,  .13, .01, .13,-.22],
 [4.87,-.07, -.04,-.03,  .01, .00, .01,-.02],
 [5.58,-.03, -.12, .02, -.04, .01,-.05, .03],
];
// Pitch-space upper arm and forearm directions. The elbow drives the
// downswing. The wrist trails, then folds back up toward the shoulder.
// prettier-ignore
const right = [
 [0,   -.76, .16, -.60, -.53, .72, .34],
 [.93, -.84, .19, -.47, -.41, .81, .41],
 [1.5, -.53, .80, -.33, -.79, .24, .55],
 [2.1, .27, .98, -.21, -.94,-.25, .12],
 [2.3, -.08, .91, -.28, -.92,-.08, .24],
 [2.5, -.91, .39, -.09, -.44, .78, .49],
 [2.7, -.93,-.35, .06, -.96, .09, .32],
 [2.96,-.02,-.94, .35,  .35,-.62, .73],
 [3.3, -.20,-.98,-.02,  .31,-.74, .60],
 [3.85,-.51,-.85,-.16,  .12,-.05, .98],
 [4.3, -.49,-.87,-.12, -.14, .48, .85],
 [4.98,-.56,-.82, .04, -.31, .88, .35],
 [5.58,-.47,-.88, .03, -.19, .85, .48],
];
// prettier-ignore
const left = [
 [0,   -.39,-.81, .41, -.78,-.32, .64],
 [1.5, -.54,-.67, .47, -.69,-.51, .61],
 [2.2, -.65,-.53, .54, -.77,-.41, .55],
 [2.63, .93,-.23,-.29,  .86,-.49, .04],
 [3.05, .27,-.91,-.24,  .31,-.92, .20],
 [4.16, .17,-.94,-.21,  .12,-.96, .24],
 [5.58, .21,-.96,-.11,  .09,-.98, .16],
];

function arm(p, i, t) {
  const [x, y, z, u, v, w] = sample(i ? left : right, t);
  // A lateral reference avoids a wrist flip when the fist points up.
  const reference = new Quaternion().setFromAxisAngle(
    V(0, 0, 1),
    i ? 0.66 : -Math.PI / 2,
  );
  const upper = align(reference, p.elbowRest, V(x, y, z));
  const fore = align(reference, p.wristRest, V(u, v, w));
  p.arms[i].quaternion.copy(p.body.quaternion).invert().multiply(upper);
  p.elbows[i].quaternion.copy(upper).invert().multiply(fore);
  const curl = i ? ease(t, 2.33, 3.28) : ease(t, 2.66, 3.79);
  p.gloves[i].rotation.set(-0.38 - 0.17 * curl, i ? -1 : 0.35 + 0.86 * curl, 0);
  const hand = p.pumpHands[i];
  hand.rest.visible = false;
  hand.palm.visible = true;
  for (const [j, { knuckle, tip }] of hand.fingers.entries()) {
    knuckle.rotation.set(-0.09 - 1.43 * curl, 0, (j - 1.5) * 0.17 * (1 - curl));
    tip.rotation.x = -0.14 - 1.58 * curl;
  }
  hand.thumb.rotation.set(
    -0.08 * curl,
    0,
    (i ? 1 : -1) * (-0.6 + 1.63 * curl),
    "ZXY",
  );
  hand.thumb.position.z = 0.012 + 0.009 * curl;
}

export function fistPump(p, seconds) {
  if (!p.pumpHands) p.preparePump();
  const t = 5.58 * MathUtils.clamp((seconds * 1000) / celebrationMs, 0, 1);
  const [pitch, turn, lean, hips, dip, nod, gaze] = sample(trunk, t);
  const shift = ease(t, 1.95, 3.12),
    rise = ease(t, 3, 4.89);
  p.body.position.set(
    -0.064 + 0.147 * shift - 0.09 * rise,
    0.887 - dip,
    0.015 + 0.074 * shift,
  );
  p.body.rotation.set(pitch, turn, lean, "YXZ");
  p.hips.position.copy(p.body.position);
  p.hips.position.y -= 0.02;
  p.hips.rotation.set(0, hips, 0);
  p.head.rotation.set(nod, gaze, -lean * 0.43, "YXZ");
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    placeAnkle(p, i, V(s * 0.218, 0.095, s * 0.103 + 0.046), 0);
    arm(p, i, t);
  }
  const shout = ease(t, 3.65, 4.89) * (1 - 0.21 * ease(t, 5.1, 5.58));
  p.shout.visible = shout > 0;
  p.shout.scale.y = 0.09 + 0.91 * shout;
  p.shout.position.y = -0.037 - 0.012 * shout;
}

// Move closer only after the wide arm sweep. Keep the face and fist
// together in portrait layouts and clear of the studio controls.
export function pumpCamera(p, seconds, aspect, studio = false) {
  const zoom = ease(seconds, 1.9, 3.05);
  const span =
    2 * Math.tan(MathUtils.degToRad(34 + Math.max(0, 1.4 - aspect) * 22) / 2);
  const wide = studio && aspect > 1;
  const height = Math.max(
    1.52 - 0.46 * zoom,
    ((wide ? 3.36 : 1.98) * (1 - 0.36 * zoom)) / aspect,
  );
  const d = height / span;
  const shoulder = V(0, 0.55, 0)
    .applyQuaternion(p.body.quaternion)
    .add(p.body.position);
  const focus = p.root.position
    .clone()
    .add(
      V(
        0.67 * shoulder.x - 0.13 - 0.025 * zoom,
        1.32 + 0.114 * zoom + 0.44 * (shoulder.y - 1.4),
        0.16,
      ),
    );
  if (wide) focus.x -= 0.166 * height * aspect;
  else if (studio) focus.y -= 0.19 * height;
  const eye = focus.clone().add(V((0.22 - 0.15 * zoom) * d, 0.075 * d, d));
  return { eye, focus, fov: 34 };
}
