import { player, teams, rules } from "./roster.js";
import { venues, clamp, rand, bat, field, striker, bowler } from "./common.js";
export const types = (p) =>
  p.style === "Pace"
    ? [
        "Fast",
        "Medium pace",
        "Inswing",
        "Outswing",
        "Conventional swing",
        "Yorker",
        "Bouncer",
        "Slower ball",
        "Full toss",
      ]
    : p.style === "Mystery spin"
      ? ["Off spin", "Leg spin", "Carrom ball", "Top spin"]
      : [
          "Off spin",
          "Arm ball",
          "Top spin",
          ...([
            "Sunil Narine",
            "Ravichandran Ashwin",
            "Maheesh Theekshana",
            "Varun Chakravarthy",
          ].includes(p.name)
            ? ["Carrom ball"]
            : []),
          ...(["Harbhajan Singh", "Muttiah Muralitharan"].includes(p.name)
            ? ["Doosra"]
            : []),
        ];
export function meter(t) {
  return 1 - Math.abs((Math.max(0, t) % 1500) / 750 - 1);
}
export const releaseName = (v) =>
  Math.abs(v) < 0.055
    ? "Perfect"
    : Math.abs(v) < 0.16
      ? "Good"
      : v < 0
        ? "Early"
        : "Late";
export const planMs = 2000;
export const stepMs = 200,
  paceSteps = 10;
// The clock is shared by the host, both clients, shot preview and animation.
// Pace adds whole pairs of steps so the same foot leads into the delivery.
export const runUpMs = (spin) => 1350 + (spin ? 0 : paceSteps * stepMs);
// Deflection is in metres at bounce. Positive controls bend right in the bowler's view.
export function movement(p, ty, bend) {
  if (p.style !== "Pace")
    return (
      (({
        "Leg spin": 0.48,
        "Off spin": -0.4,
        Googly: -0.45,
        "Carrom ball": 0.39,
        Doosra: 0.48,
      }[ty] ?? 0.035) *
        p.bowl) /
        85 +
      bend * 0.32
    );
  const base =
    (({ Inswing: -0.29, Outswing: 0.29, "Conventional swing": 0.19 }[ty] ??
      0.025) *
      p.bowl) /
    85;
  return bend === 0
    ? base
    : -Math.sign(bend) *
        Math.min(
          0.48,
          Math.abs(bend) * 0.48 + Math.abs(base) * (1 - Math.abs(bend)),
        );
}
export function deliver(g, now, error) {
  let p = bowler(g),
    spin = p.style !== "Pace",
    ty = g.type,
    delta =
      1.1 -
      p.bowl / 100 +
      Math.abs(error) * 1.85 +
      g.pace / 850 +
      (ty === types(p)[0] ? 0 : 0.075) +
      Math.abs(venues[g.opts.venue][3] - 0.57);
  let pace =
    clamp(g.pace, spin ? 65 : 103, spin ? 101 : 152) *
    (ty === "Slower ball" ? 0.8 : ty === "Medium pace" ? 0.89 : 1);
  let v = pace / 3.76,
    bounce = clamp(9 - g.len + rand() * delta * 1.55, -3, 9.4),
    line = g.line + rand() * delta * 0.56;
  if (ty === "Full toss") bounce = 11.8 + rand() * delta * 3;
  const turn = movement(p, ty, g.bend);
  const t = (bounce + 9) / v,
    vy = (4.905 * t * t - 2.14) / t;
  g.d = {
    v,
    bounce,
    line,
    vy,
    turn,
    spin,
    ty,
    pace: Math.round(pace),
    e:
      venues[g.opts.venue][3] *
      (ty === "Bouncer"
        ? 1.33
        : ty === "Flipper"
          ? 0.65
          : ty === "Top spin"
            ? 1.18
            : 1),
    release: releaseName(error),
  };
  g.phase = "flight";
  g.at = now + runUpMs(spin) + planMs;
}
