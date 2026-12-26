import { player, teams, rules } from "./roster.js";
import { venues, clamp, rand, bat, field, striker, bowler } from "./common.js";
import { arrival, lineCall } from "./batting.js";
import { types, deliver } from "./bowling.js";
import { ballAt } from "./physics.js";
export function aiDelivery(g, now) {
  const p = bowler(g),
    b = g.balls % 6,
    list = types(p),
    spin = p.style !== "Pace";
  g.type =
    list[
      (g.balls +
        Math.floor(Math.random() * 3) +
        (g.last.at(-1)?.r >= 4 ? 2 : 0)) %
        list.length
    ];
  g.line = clamp(
    g.x * 0.55 + rand() * 0.35 + (g.last.at(-1)?.r >= 4 ? 0.21 : 0),
    -0.54,
    0.54,
  );
  g.len =
    g.type === "Yorker" ? 1 : g.type === "Bouncer" ? 8.5 : 4 + rand() * 2.8;
  g.pace =
    (spin ? 72 : 112) + b * (spin ? 2 : 3) + rand() * 6 + g.opts.level * 5;
  deliver(g, now, rand() * (0.23 - 0.02 * b - 0.027 * g.opts.level));
}
export function aiShot(g) {
  // Judge the line from the current guard, before stepping toward the ball.
  // A leave has no shot timestamp and stays eligible for an extra.
  const c = ballAt(g.d, 8.45 - g.z);
  if (lineCall(g, c, ballAt(g.d, 10.06)).wide) {
    g.leaveWide = true;
    return;
  }
  const level = g.opts.level,
    b = g.balls % 6;
  let risk =
    (g.target ? (g.target - g.runs) / (g.opts.overs * 6 - g.balls) : 1.46) +
    0.09 * level -
    0.065 * b;
  let err =
    (82 +
      b * 15 +
      Math.abs(g.d.turn) * 60 +
      Math.abs(g.d.pace - (g.oldPace || g.d.pace)) * 0.9) *
    (1.72 - level * 0.45);
  g.x = clamp(c[0] * 0.7 + rand() * 0.18, -0.69, 0.69);
  const angles = g.fielders
    .map(([x, y, z]) => Math.atan2(x, 8 - z))
    .sort((a, b) => a - b);
  let gaps = angles
    .slice(1)
    .map((v, i) => [v - angles[i], (v + angles[i]) / 2])
    .sort((a, b) => b[0] - a[0]);
  g.aim = gaps[Math.floor(Math.random() * 3)][1] + rand() * 0.18;
  const difficult = Math.abs(c[0]) < 0.28 && c[1] < 0.65;
  if (!difficult) err *= 0.72;
  else if (risk < 1.6 && Math.random() < 0.35) risk = 0.6;
  if (difficult) err *= 1.28;
  g.shot = {
    type:
      risk > 1.75 || g.free
        ? "power"
        : risk + rand() * 0.6 > 1.4
          ? "loft"
          : risk < 0.85
            ? "block"
            : "ground",
    time: arrival(g) + rand() * err,
  };
}
