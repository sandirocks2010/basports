import { Vector3, Quaternion, Euler, MathUtils } from "three";
import { hold } from "./stance.js";
import { runLength, batReach } from "./running.js";
import { arrival, bowledImpactMs } from "./batting.js";
import { ballAt } from "./physics.js";

const V = (...a) => new Vector3(...a);
const rot = (...a) => new Quaternion().setFromEuler(new Euler(...a));
const ease = MathUtils.smoothstep;

// Play on top of the current running pose. Root space always faces +Z here.
// A braced trail leg straightens during the lunge, then the blade slides flat.
export function divePose(p, d, t, resultMs = 0) {
  const recovery = ease(resultMs, 340, 1030);
  const u =
    MathUtils.clamp((t - d.takeoff) / (d.groundAt - d.takeoff), 0, 1) *
    (1 - recovery);
  const fall = ease(u, 0, 1),
    stretch = ease(u, 0, 0.92);
  const slide = MathUtils.clamp(t - d.groundAt, 0, 245);
  const z =
    runLength / 2 +
    (Math.min(d.groundAt, t) - d.finish) * d.speed +
    slide * d.speed * (1 - slide / 490);
  p.root.position.z = MathUtils.lerp(z, runLength / 2, recovery);
  p.root.rotation.y = 0;
  p.body.position.lerp(V(0, 0.174, 0), fall);
  p.body.position.y += 0.058 * Math.sin(Math.PI * u);
  p.body.quaternion.slerp(rot(1.47, 0, 0), stretch);
  p.hips.position.copy(p.body.position);
  p.hips.position.y -= 0.02;
  p.hips.quaternion.slerp(rot(1.39, 0, 0), fall);
  p.head.quaternion.slerp(rot(-0.77, -0.12, 0), stretch);
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    p.legs[i].position.set(s * p.hipWidth, p.body.position.y, 0);
    p.legs[i].quaternion.slerp(rot(1.5, 0, s * 0.14), fall);
    p.knees[i].quaternion.slerp(
      rot(0.23 + (i ? 0.29 : 0) + 0.4 * Math.sin(Math.PI * u), 0, 0),
      fall,
    );
    // Fold the trailing knee as the pelvis falls so the shoe clears the turf.
    const thigh = p.legs[i],
      knee = p.knees[i],
      boot = p.boots[i];
    const kneeY =
      thigh.position.y +
      knee.position.clone().applyQuaternion(thigh.quaternion).y;
    const shin = thigh.quaternion.clone().multiply(knee.quaternion);
    const ankleY = kneeY + boot.position.clone().applyQuaternion(shin).y;
    if (ankleY < 0.115) {
      const minAngle = Math.acos(
        MathUtils.clamp((kneeY - 0.115) / boot.position.length(), -1, 1),
      );
      const kneeBend = new Euler().setFromQuaternion(shin).x;
      knee.rotation.x += Math.max(0, minAngle - kneeBend);
    }
    boot.quaternion.slerp(rot(0.71, 0, 0), fall);
  }
  const inv = p.body.quaternion.clone().invert();
  // The original bat extends 0.788 m from the grip to its toe.
  const tilt = 0.111,
    length = 0.788;
  const grip = V(
    0.27,
    0.027 + length * Math.sin(tilt),
    batReach - length * Math.cos(tilt),
  );
  grip.y += 0.19 * (1 - fall);
  p.blade.position.lerp(
    grip.sub(p.body.position).applyQuaternion(inv),
    stretch,
  );
  p.blade.quaternion.slerp(
    inv.clone().multiply(rot(Math.PI / 2 + tilt, 0, 0)),
    stretch,
  );
  // Interpolating the hand and blade angle can put the toe below the
  // ground mid-swing. Correct the grip before solving the arm.
  const toe = V(0, length, 0.026)
    .applyQuaternion(p.blade.quaternion)
    .add(p.blade.position)
    .applyQuaternion(p.body.quaternion);
  const lift = Math.max(0, 0.085 * (1 - fall) - toe.y - p.body.position.y);
  p.blade.position.add(V(0, lift, 0).applyQuaternion(inv));
  hold(p, 1, p.hand, 0, V(0.88, -0.52, -0.36));
  const arm = p.arms[0],
    elbow = p.elbows[0];
  const support = V(-0.38, 0.109, 0.94)
    .sub(p.body.position)
    .applyQuaternion(inv);
  const swing = p.wristRest
    .clone()
    .applyQuaternion(elbow.quaternion)
    .add(p.elbowRest)
    .applyQuaternion(arm.quaternion)
    .add(arm.position);
  hold(p, 0, p.hand, 0, V(-1, 0.08, -0.3), swing.lerp(support, stretch));
}

// The flight renderer lets a leave travel slightly beyond the batting plane.
// Start here too, so a miss cannot rewind the ball before stump contact.
export function bowledBall(g, ms) {
  const u = MathUtils.clamp(ms / bowledImpactMs, 0, 1);
  const z0 =
    g.res.path[0][2] +
    (g.shot
      ? 0
      : MathUtils.clamp((g.contactAt - arrival(g)) * 0.0015, 0, 0.48));
  if (u < 1) return V(...ballAt(g.d, MathUtils.lerp(z0, 10.06, u)));
  const [x, y, z] = g.res.path[1],
    t = (ms - bowledImpactMs) / 1000;
  const side = x < 0 ? -1 : 1;
  return V(
    x + side * 1.8 * t,
    Math.max(0.045, y + 0.94 * t - 4.905 * t * t),
    z + 1.6 * t,
  );
}

// Use the match clock instead of incremental simulation. Pause, late frames
// and camera changes all produce the same flight and bounce of the bails.
export function wicketPose(st, g, dt, direct, end = 1) {
  const result = g.phase === "result",
    play = g.phase === "play";
  const out = (g.res?.wicketEnd ?? 1) === end ? g.res?.out : null;
  const broken =
    out === "Run out" &&
    (direct || g.run?.plan?.kind === "return") &&
    (result || (g.replayAngle && play && dt >= g.duration));
  st.rotation.x =
    (result || (g.replayAngle && play && dt >= g.duration)) &&
    (out === "Hit wicket" || (out === "Run out" && direct && !g.res.pursuit))
      ? 1.32
      : 0;
  const t =
    out === "Bowled" && (play || result)
      ? Math.max(0, ((result ? g.duration : dt) - bowledImpactMs) / 1000)
      : broken
        ? result
          ? Math.max(0, dt / 1000)
          : 0
        : 0;
  const x = t && !broken ? g.res.path[1][0] : 0;
  const struck = MathUtils.clamp(Math.round(x / 0.105), -1, 1);
  st.userData.posts.forEach((post, i) => {
    const main = i - 1 === struck;
    post.rotation.x = broken
      ? 0
      : main
        ? 1.47 * ease(t, 0, 0.32) +
          0.105 *
            Math.sin(32 * t) *
            ease(t, 0.25, 0.31) *
            (1 - ease(t, 0.31, 0.62))
        : 0.04 * Math.sin(t * 34) * Math.exp(-9 * t);
    post.rotation.z = main ? -struck * 0.16 * ease(t, 0, 0.32) : 0;
  });
  st.userData.bails.forEach((b, i) => {
    const s = i ? 1 : -1,
      v = 1.85 + i * 0.63;
    const land = (v + Math.sqrt(v * v + 2 * 9.81 * (0.746 - 0.022))) / 9.81;
    const bounce = Math.min(0.21, Math.max(0, t - land));
    const age = Math.min(t, land + 0.21);
    const height =
      t < land
        ? 0.746 + v * t - 4.905 * t * t
        : 0.022 + 4.905 * bounce * (0.21 - bounce);
    b.position.set(
      s * (0.056 + age * (0.87 + i * 0.23)),
      Math.max(0.022, height),
      age * (0.71 + i * 0.63),
    );
    b.rotation.set(
      age * 14,
      s * age * 6,
      s * 2 * Math.PI * ease(age, 0, land),
      "YZX",
    );
  });
}
