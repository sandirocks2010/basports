import { clamp } from "./common.js";
// Wind-up, release and throw share the original return deadline used for run-outs.
export function throwTimes(a, live) {
  const grab = live ? clamp(a.pickup / (a.pickup + a.back), 0.16, 0.74) : 0.9;
  return {
    grab,
    release: grab + (1 - grab) * clamp(0.47 / a.back, 0.21, 0.62),
  };
}
// Commands are time stamped relative to the contact phase. Stop completes the current run.
export function advance(g, t) {
  const r = g.run;
  if (!r) return;
  t = Math.max(r.time, Math.min(g.duration, t));
  // Snapshot the decision at the throwing hand's release, even on a skipped frame.
  // A close chance can target the wicket. Ordinary throws go into the gloves.
  if (r.direct === undefined && g.res?.stop && g.res.back > 0) {
    const release = 90 + (g.duration - 90) * throwTimes(g.res, true).release;
    if (t >= release) {
      r.direct = false;
      advance(g, release);
      const [x, , z] = g.res.stop;
      const left = (1 - r.fraction) * (r.sprint ? 1220 : 1540);
      r.direct =
        r.active &&
        Math.hypot(x, z - 10.06) < 34 &&
        left > g.duration - release - 100;
    }
  }
  if (r.active || r.request) {
    r.active = true;
    r.fraction += (t - r.time) / (r.sprint ? 1220 : 1540);
    while (r.fraction >= 1) {
      r.count++;
      r.fraction--;
      if (
        !r.request ||
        r.count >= r.limit ||
        (g.target && g.runs + g.res.total + r.count >= g.target)
      ) {
        r.request = r.active = false;
        r.fraction = 0;
        break;
      }
    }
  }
  r.time = t;
}
export function runCommand(g, a, t) {
  if (!g.run) return false;
  advance(g, t);
  if (a.k === "run" && g.run.count < g.run.limit)
    g.run.request = !g.run.request;
  else if (a.k === "sprint") g.run.sprint = !!a.v;
  else return false;
  return true;
}
export function finishRuns(g) {
  const r = g.run;
  if (!r) return;
  advance(g, g.duration);
  g.res.r = r.count;
  g.res.total += r.count;
  if (r.active && r.fraction > 0.09) g.res.out = "Run out";
}
