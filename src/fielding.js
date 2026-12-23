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
) {
  const down = 1 - smooth(stop.y, 0.12, 1.02),
    reach = mix(0.36, 0.69, down);
  const from = V(...start),
    to = stop.clone();
  to.y = 0;
  const distance = from.distanceTo(to),
    heading = Math.atan2(to.x - from.x, to.z - from.z);
  const toward = Math.atan2(-from.x, 8 - from.z);
  const u = sat(progress / grab),
    v = live ? sat((progress - grab) / (release - grab)) : 0;
  const follow = live
    ? smooth(progress, release, release + (1 - release) * 0.55)
    : 0;
  const plant = smooth(u, 0.68, 0.97),
    bend = down * smooth(u, 0.68, 1) * (1 - smooth(v, 0, 0.52));
  const pivot = smooth(v, 0.1, 0.76);
  const travel = distance > 0 ? Math.max(0, 1 - reach / distance) : 0;
  p.root.position.copy(from).lerp(to, travel * u * u * (3 - 2 * u));
  const yaw = turnToward(toward, heading, smooth(u, 0, 0.14));
  const aim = Math.atan2(
    target.x - p.root.position.x,
    target.z - p.root.position.z,
  );
  p.root.rotation.y = turnToward(yaw, aim, pivot);
  const effort = smooth(u, 0, 0.25) * (1 - plant) * Math.min(1, distance / 2);
  run(p, progress * seconds, effort);
  if (u < 0.64) return inHand(p);
  const over = smooth(v, 0.67, 1),
    load = smooth(v, 0, 0.69),
    gather = smooth(u, 0.64, 0.995);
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
export function fieldPlay(p, start, g, frac, glove, direct) {
  const a = g.res,
    live = !!g.run,
    stop = V(...a.stop),
    { grab, release } = throwTimes(a, live);
  const target = direct ? V(0, 0.53, 10.06) : glove;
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
      g.duration / 1000,
      live,
    );
  const launch = live && frac > release ? animate(release) : null;
  const hand = animate(frac);
  return { grab, release, hand, launch, target, live };
}
export function fieldBall(a, state, u) {
  const { grab, release, hand, launch, target, live } = state;
  if (u < grab) {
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
