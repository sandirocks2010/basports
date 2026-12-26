import { throwTimes } from "./running.js";
import { Vector3, Quaternion } from "three";
import { pose } from "./animation.js";
import { placeAnkle, inHand } from "./delivery.js";
import { align, hinge } from "./stance.js";
import { clamp } from "./common.js";
import { ballAt } from "./physics.js";
const V = (...v) => new Vector3(...v),
  Q = () => new Quaternion();
export const sat = (x) => clamp(x, 0, 1),
  smooth = (t, a = 0, b = 1) => {
    let f = sat((t - a) / (b - a));
    return f * f * (3 - 2 * f);
  };
const mix = (a, b, x) => a + (b - a) * x;
const arc = (a, b, m, y) =>
  a
    .clone()
    .lerp(b, m)
    .add(V(0, 4 * m * (1 - m) * y, 0));
const pos = (o) => o.getWorldPosition(V());
function arm(p, i, end, pole) {
  let arm = p.arms[i],
    fore = p.elbows[i],
    a = arm.position,
    e = p.body.worldToLocal(end.clone());
  const length = p.elbowRest.length() + p.wristRest.length() - 0.0005;
  e.sub(a).clampLength(0.12, length).add(a);
  const joint = hinge(a, e, pole, p.elbowRest, p.wristRest);
  const first = align(Q(), p.elbowRest, joint.clone().sub(a)),
    second = align(Q(), p.wristRest, e.clone().sub(joint));
  arm.quaternion.copy(first);
  fore.quaternion.copy(first).invert().multiply(second);
}
function run(p, t, effort) {
  pose(p, t, effort);
  let phase = t * 14.8;
  p.body.rotation.x = 0.09 + effort * 0.18;
  p.body.rotation.y = Math.sin(phase) * 0.1 * effort;
  p.head.rotation.x = -0.12 * effort;
  p.hips.position.y = 0.875 + 0.026 * effort * Math.abs(Math.cos(phase));
  p.body.position.y = p.hips.position.y + 0.02;
  for (let i = 0; i < 2; i++) {
    let s = i ? 1 : -1,
      v = s * Math.sin(phase),
      lift = Math.max(0, -s * Math.cos(phase));
    placeAnkle(
      p,
      i,
      V(
        0.116 * s,
        0.1 + effort * (0.045 + 0.31 * lift),
        effort * (0.36 * v - 0.15 * lift),
      ),
      effort * lift * 1.1,
    );
    p.arms[i].rotation.set(0.74 * v * effort, 0, 0.14 * s);
    p.elbows[i].rotation.set(-0.94 * effort, 0, 0);
  }
}
function keeper(p, t, target, rise, absorb = 0) {
  pose(p, t);
  let y = 0.647 + 0.218 * rise;
  p.hips.position.y = y - 0.02;
  p.body.position.y = y;
  p.body.rotation.x = 0.75 - 0.42 * rise + 0.065 * absorb;
  p.head.rotation.x = -p.body.rotation.x * 0.84;
  p.head.rotation.y = clamp(target.x * 0.45, -0.38, 0.38);
  for (let i = 0; i < 2; i++) {
    let s = i ? 1 : -1;
    placeAnkle(p, i, V(s * (0.32 - 0.065 * rise), 0.1, 0.01), 0);
    arm(p, i, target.clone().add(V(-s * 0.077, 0, 0)), V(s, -0.75, -0.27));
    p.gloves[i].rotation.set(0.6 - 0.34 * rise, 0, s * 0.12);
  }
  return pos(p.gloves[0]).lerp(pos(p.gloves[1]), 0.5);
}
const turnToward = (from, to, amount) =>
  from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * amount;
export function keeperPose(p, g, t, dt, at, progress) {
  const play = g.phase === "play",
    flight = g.phase === "flight",
    res = g.phase === "result";
  const miss = play && !g.res.hit,
    back = play && g.run,
    bye =
      miss &&
      (g.res.special ||
        g.res.out === "Bowled" ||
        g.res.out === "LBW" ||
        g.res.out === "Hit wicket");
  const line =
    (flight || play) && g.d?.v ? ballAt(g.d, 11.21) : [0.21, 0.99, 11.21];
  const rise = flight ? smooth(dt, 0, at) : play || res ? 1 : 0;
  const tracking = flight
    ? smooth(dt, at * 0.17, at)
    : miss
      ? 1
      : play
        ? 1 - smooth(progress, 0, 0.22)
        : 0;
  const absorb =
    miss && !bye
      ? smooth(progress, 0.9, 1)
      : back
        ? smooth(progress, 0.94, 1)
        : 0;
  const x = clamp(line[0], -1.7, 1.7) * tracking;
  p.root.position.set(x * 0.83, 0, 11.92);
  p.root.rotation.y = Math.PI;
  const target = V(
    mix(0.21 * rise, x, tracking),
    mix(0.31 + 0.68 * rise, clamp(line[1], 0.16, 1.8), tracking) +
      0.04 * absorb,
    11.21 + 0.16 * absorb,
  );
  const glove = keeper(p, t, target, rise, absorb);
  return { glove, collect: miss && !bye };
}
function chasePose(
  p,
  start,
  stop,
  progress,
  grab,
  release,
  target,
  seconds,
  live,
  pursuit,
) {
  const down = 1 - smooth(stop.y, 0.12, 1.02),
    reach = mix(0.36, 0.69, down);
  const from = V(...start),
    to = stop.clone();
  to.y = 0;
  const distance = from.distanceTo(to),
    heading = Math.atan2(to.x - from.x, to.z - from.z);
  const toward =
    pursuit?.role === "keeper"
      ? Math.PI
      : pursuit?.role === "bowler"
        ? 0
        : Math.atan2(-from.x, 8 - from.z);
  const clock = progress * seconds,
    delay = pursuit ? Math.min(pursuit.reaction, grab * seconds * 0.42) : 0,
    u = sat((clock - delay) / (grab * seconds - delay)),
    v = live ? sat((progress - grab) / (release - grab)) : 0;
  const follow = live
    ? smooth(progress, release, release + (1 - release) * 0.55)
    : 0;
  // Accelerate, cruise, then plant the lead foot only for the final gather.
  const window = pursuit
    ? Math.min(0.42, 0.35 / (grab * seconds - delay))
    : 0.32;
  const plant = smooth(u, 1 - window, 0.99),
    bend = down * smooth(u, 1 - window, 1) * (1 - smooth(v, 0, 0.52));
  const pivot = smooth(v, 0.1, 0.76);
  const travel = distance > 0 ? Math.max(0, 1 - reach / distance) : 0;
  const ramp = Math.min(0.32, 0.2 / (grab * seconds - delay));
  const segment =
    u < ramp
      ? (u * u) / (2 * ramp)
      : u > 1 - ramp
        ? 1 - ramp - (1 - u) ** 2 / (2 * ramp)
        : u - ramp / 2;
  p.root.position
    .copy(from)
    .lerp(to, travel * (pursuit ? segment / (1 - ramp) : smooth(u)));
  const yaw = turnToward(
    toward,
    heading,
    smooth(
      u,
      0,
      pursuit ? Math.min(0.42, 0.16 / (grab * seconds - delay)) : 0.14,
    ),
  );
  const aim = Math.atan2(
    target.x - p.root.position.x,
    target.z - p.root.position.z,
  );
  p.root.rotation.y = turnToward(yaw, aim, pivot);
  const effort =
    smooth(u, 0, pursuit ? ramp : 0.25) *
    (1 - plant) *
    Math.min(1, distance / (pursuit ? Math.max(0.8, grab * seconds * 3) : 2));
  run(p, progress * seconds, effort);
  if (u < 1 - window - 0.04) return inHand(p);
  const over = smooth(v, 0.67, 1),
    load = smooth(v, 0, 0.69),
    gather = smooth(u, 1 - window - 0.04, 0.995);
  const high = smooth(stop.y, 1.76, 2.16) * (1 - load);
  p.body.position.y = mix(
    p.body.position.y,
    0.886 - 0.4 * bend + 0.15 * high - 0.06 * pivot + 0.065 * over,
    plant,
  );
  p.hips.position.y = p.body.position.y - 0.02;
  p.body.rotation.set(
    0.1 + 1.13 * bend - 0.21 * pivot + 0.25 * over + 0.31 * follow,
    -0.42 * pivot + 0.65 * over,
    -0.1 * bend - 0.13 * over + 0.12 * follow,
  );
  p.head.rotation.set(
    -0.61 * bend - 0.23 * follow,
    0.23 * pivot - 0.26 * over,
    0,
  );
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1,
      foot = p.root.worldToLocal(pos(p.boots[i]));
    placeAnkle(
      p,
      i,
      foot.lerp(
        V(s * 0.155, 0.095 + 0.15 * high, s * (0.16 + 0.1 * pivot)),
        plant,
      ),
      0,
    );
  }
  const local = (x, y, z) => p.root.localToWorld(V(x, y, z));
  const grip = stop.clone().add(V(0, 0.044, 0));
  const hand = pos(p.gloves[0])
    .lerp(grip, gather)
    .lerp(local(-0.38, 1.62, -0.35), load)
    .lerp(local(-0.2, 2.07, 0.19), over)
    .lerp(local(0.22, 0.99, 0.62), follow);
  const lead = pos(p.gloves[1])
    .lerp(
      down > 0.55 ? local(0.4, 0.52, 0.65) : stop.clone().add(V(0.065, 0, 0)),
      gather,
    )
    .lerp(local(0.29, 1.46, 0.56), load)
    .lerp(local(0.32, 0.86, 0.28), over);
  arm(p, 0, hand, V(-1, -0.2, -0.3));
  arm(p, 1, lead, V(1, -1, -0.3));
  return inHand(p);
}

// A ball crossing the rope never attaches to the pursuer, even if the
// catch animation gets close. Keep the leading foot inside the rope.
function pursueBoundary(p, a, frac) {
  const d = a.pursuit,
    from = V(...d.origin),
    aim = V(...a.stop);
  aim.y = 0;
  aim.setLength(d.rope - 0.72);
  const length = aim.distanceTo(from),
    t = Math.max(0, frac * a.pickup - d.reaction);
  const travel = Math.min(
    length,
    d.speed * (t < 0.22 ? (t * t) / 0.44 : t - 0.11),
  );
  const effort = smooth(t, 0, 0.22) * smooth(length - travel, 0, 0.95);
  p.root.position.copy(from).lerp(aim, travel / Math.max(length, 0.001));
  const initial =
    d.role === "keeper"
      ? Math.PI
      : d.role === "bowler"
        ? 0
        : Math.atan2(-from.x, 8 - from.z);
  const chase = Math.atan2(aim.x - from.x, aim.z - from.z);
  const ball = outgoing(a, frac);
  const watch = Math.atan2(
    ball.x - p.root.position.x,
    ball.z - p.root.position.z,
  );
  p.root.rotation.y = turnToward(
    initial,
    turnToward(chase, watch, 1 - smooth(length - travel, 0.1, 1.6)),
    smooth(t, 0, 0.21),
  );
  run(p, t, effort);
  const range = Math.hypot(
    ball.x - p.root.position.x,
    ball.z - p.root.position.z,
  );
  p.head.rotation.x = -0.52 * smooth(ball.y, 1.45, 7);
  const reach = (1 - smooth(range, 1.3, 3.3)) * (1 - smooth(ball.y, 2.7, 4));
  if (reach > 0) {
    const up = smooth(ball.y, 1, 2.3);
    p.body.rotation.x += reach * (0.64 - up * 0.73);
    p.root.position.y = 0.19 * reach * up;
    arm(p, 0, pos(p.gloves[0]).lerp(ball, reach), V(-1, -0.3, -0.2));
  }
}
// Keeper keeps the ball in the glove during the pivot, stride and break.
function carryToWicket(p, stop, target, frac, grab, seconds, hold) {
  const u = sat((frac - grab) / (1 - grab)),
    time = (frac - grab) * seconds;
  const from = p.root.position.clone(),
    face = p.root.rotation.y;
  const dest = target.clone().setY(0);
  const reach = from.clone().sub(dest);
  if (reach.length() < 0.05) reach.set(0.25, 0, 0.6);
  dest.add(reach.setLength(0.55));
  const step = hold ? 0 : smooth(u, 0.12, 0.88);
  const angle = Math.atan2(target.x - from.x, target.z - from.z);
  p.root.position.lerp(dest, step);
  p.root.rotation.y = turnToward(face, angle, smooth(u, 0, 0.46));
  run(
    p,
    time,
    hold
      ? 0
      : Math.min(1, from.distanceTo(dest) / 1.2) *
          smooth(u, 0.06, 0.28) *
          (1 - smooth(u, 0.62, 0.9)),
  );
  const lean = hold ? 0 : smooth(u, 0.66, 0.98);
  const low = (1 - smooth(stop.y, 0.12, 1.02)) * (1 - smooth(u, 0, 0.36));
  p.body.position.y = 0.866 - 0.38 * low - 0.22 * lean;
  p.hips.position.y = p.body.position.y - 0.02;
  p.body.rotation.x = 0.24 + 0.97 * low + 0.48 * lean;
  p.head.rotation.x = -0.43 * (low + lean);
  const grip = p.root.localToWorld(V(-0.2, 0.94, 0.33)).lerp(target, lean);
  grip.lerp(stop, 1 - smooth(u, 0, 0.4));
  arm(p, 0, grip, V(-1, -0.3, -0.3));
  arm(p, 1, grip.clone().add(V(0.16, 0, 0)), V(1, -0.3, -0.3));
  return inHand(p);
}
function outgoing(a, u) {
  // Samples are 100 ms apart except for the final partial interval.
  const end = a.path.length - 1,
    t = u * a.pickup;
  if (t >= a.pursuit.travel) return V(...a.stop);
  const j = Math.min(end - 1, Math.floor(t * 10));
  const span = j === end - 1 ? a.pursuit.travel - j * 0.1 : 0.1;
  return V(...a.path[j]).lerp(V(...a.path[j + 1]), sat((t - j * 0.1) / span));
}
export function fieldPlay(p, start, g, frac, glove, direct) {
  const a = g.res,
    d = a.pursuit,
    plan = g.run?.plan;
  if (d?.rope) {
    pursueBoundary(p, a, frac);
    return { rope: true, grab: 1, live: false };
  }
  const span = g.duration - 90;
  const carry = plan?.kind === "carry",
    hold = plan?.kind === "hold";
  const live = !!g.run && !carry && !hold,
    stop = V(...a.stop);
  const { grab, release } = d?.collect
    ? {
        grab: g.run ? sat((d.collect - 90) / span) : 1,
        release: plan ? (plan.release - 90) / span : 1,
      }
    : throwTimes(a, live);
  const target = direct
    ? V(0, carry ? 0.73 : 0.53, (plan?.end ?? 1) * 10.06)
    : glove;
  const throwingLine = direct ? target : V(0.21, 0.99, 11.21);
  const animate = (u) =>
    chasePose(
      p,
      start,
      stop,
      u,
      grab,
      release,
      throwingLine,
      (d ? span : g.duration) / 1000,
      live,
      d,
    );
  const launch = live && frac > release ? animate(release) : null;
  let hand = animate(frac);
  if ((carry || hold) && frac > grab)
    hand = carryToWicket(p, stop, target, frac, grab, span / 1000, hold);
  if (carry) hand.lerp(target, smooth(frac, grab + (1 - grab) * 0.9, 1));
  return { grab, release, hand, launch, target, live };
}
export function fieldBall(a, state, u) {
  const { grab, release, hand, launch, target, live } = state;
  if (state.rope) return outgoing(a, u);
  if (u < grab) {
    if (a.pursuit)
      return outgoing(a, u / grab).lerp(hand, smooth(u / grab, 0.955, 1));
    const end = a.path.length - 1 - (live ? 14 : 0),
      idx = (u / grab) * end,
      j = Math.floor(idx);
    return V(...a.path[j])
      .lerp(V(...a.path[Math.min(end, j + 1)]), idx - j)
      .lerp(hand, smooth(u / grab, 0.95, 1));
  }
  if (!live || u <= release || !launch) return hand.clone();
  if (u >= 1) return target.clone();
  return arc(
    launch,
    target,
    sat((u - release) / (1 - release)),
    clamp(launch.distanceTo(target) * 0.041, 0.16, 2.45),
  );
}
