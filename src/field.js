// The editor and the room host use the same ground coordinates and limits.
import { field, striker, venues } from "./common.js";
export const pp = (g) => g.balls < 6 * Math.round(g.opts.overs * 0.3);
export const deep = ([x, , z]) =>
  Math.hypot(x, Math.max(0, Math.abs(z) - 10.06)) > 27.43;
export function fieldError(g, pts) {
  if (
    !Array.isArray(pts) ||
    pts.length !== field(g).xi.length - 2 ||
    pts.some(
      (p) =>
        !Array.isArray(p) ||
        p.length !== 3 ||
        p[1] !== 0 ||
        !p.every(Number.isFinite),
    )
  )
    return "Invalid field.";
  if (pts.some(([x, , z]) => Math.hypot(x, z) > venues[g.opts.venue][2] - 1))
    return "Keep each player at least one metre inside the rope.";
  if (pts.some(([x, , z]) => Math.abs(x) < 3 && Math.abs(z) < 14))
    return "Keep the pitch and keeper lane clear.";
  if (
    pts.some(([x, , z], i) =>
      pts.slice(0, i).some(([a, , b]) => Math.hypot(x - a, z - b) < 5),
    )
  )
    return "Leave five metres between fielders.";
  const leg = pts.filter(([x]) => x * striker(g).hand < 0);
  if (leg.length > 5) return "Maximum five fielders on the leg side.";
  if (leg.filter(([, , z]) => z > 8.84).length > 2)
    return "Only two behind the popping crease on the leg side.";
  const max = pp(g) ? 2 : 5;
  if (pts.filter(deep).length > max)
    return "Only " + max + " outside the 30-yard area.";
  return "";
}
export function preset(g, key) {
  const pts =
    key === "Attack"
      ? [
          [-5, 18],
          [-11, 16],
          [-17, 5],
          [13, 13],
          [8, -18],
          [-12, -23],
        ]
      : key === "Defend"
        ? pp(g)
          ? [
              [-45, 29],
              [40, -41],
              [-24, -20],
              [25, 12],
              [7, -34],
              [-9, 31],
            ]
          : [
              [-45, 29],
              [40, -41],
              [-42, -34],
              [55, 11],
              [7, -34],
              [-9, 54],
            ]
        : [
            [-14, 22],
            [-18, 3],
            [-9, -15],
            [19, 1],
            [28, -35],
            [-36, -29],
          ];
  return pts.map(([x, z]) => [-x * striker(g).hand, 0, z]);
}
export function placedField(g) {
  const plan = g.fieldPlan;
  if (!plan || plan.over !== Math.floor(g.balls / 6)) {
    g.fieldPlan = null;
    return null;
  }
  if (!fieldError(g, plan.points)) return plan.points;
  // Mirror only when a change of hand would make the saved field illegal.
  const mirrored = plan.points.map(([x, y, z]) => [-x, y, z]);
  return fieldError(g, mirrored) ? preset(g, "Balanced") : mirrored;
}
