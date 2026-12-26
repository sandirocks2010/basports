import { clamp } from "./common.js";

// Release, collection and the run-out decision use the same return clock.
export function throwTimes(a, live) {
  const grab = live ? clamp(a.pickup / (a.pickup + a.back), 0.16, 0.74) : 0.9;
  return {
    grab,
    release: grab + (1 - grab) * clamp(0.47 / a.back, 0.21, 0.62),
  };
}
// Use the same metres per second for both runners and the collecting
// fielder. Six is the neutral pace for byes and older saved deliveries.
export const fieldSpeed = (rating) =>
  rating == null ? 6 : 4.5 + 0.019 * rating;
const cruiseMs = (speed = fieldSpeed()) => (1000 * runLength) / speed;
const rampMs = (sprint) => (sprint ? 90 : 350);
export const legMs = (speed, sprint = false) =>
  cruiseMs(speed) + rampMs(sprint) / 2;

// Integrate a linear push-off to the speed cap. Invert the same curve
// when sprint toggles so changing controls cannot move a runner instantly.
function elapsedAt(fraction, pace, ramp) {
  const distanceTime = fraction * pace;
  return distanceTime < ramp / 2
    ? Math.sqrt(2 * ramp * distanceTime)
    : distanceTime + ramp / 2;
}
function fractionAt(elapsed, pace, ramp) {
  return (
    (elapsed < ramp ? (elapsed * elapsed) / (2 * ramp) : elapsed - ramp / 2) /
    pace
  );
}
export function byeProgress(ms) {
  return fractionAt(clamp(ms, 0, legMs()), cruiseMs(), rampMs(false));
}
export const runLength = 18.06,
  creaseZ = 8.84,
  batReach = 1.89;

// After the throw leaves the hand, compare the projected arrival at the
// keeper's end with the return. Lock the final stride once the runner dives.
function tryDive(g, r, start, until, pace, finish) {
  const speed = runLength / pace;
  const margin = finish - g.duration;
  // The projected footfall can be just safe or up to one bat length
  // plus the extended arm late. A desperate dive may still fall short.
  const reach = runLength / 2 - creaseZ + batReach;
  if (margin < -100 || margin > reach / speed + 60) return;
  const takeoff = Math.max(start, finish - 5.2 / speed);
  const distance = (finish - takeoff) * speed;
  if (takeoff > until || distance < 2.5) return;
  const groundAt = takeoff + Math.max(155, (distance - 1.8) / speed);
  const crossAt = finish - reach / speed;
  r.dive = {
    leg: r.count,
    takeoff,
    groundAt,
    safeAt: Math.max(groundAt, crossAt),
    speed,
    finish,
    pace,
  };
  r.request = false;
}

// Integrate one leg at a time so a slow frame and a series of smaller
// frames agree even when release and the next crossing are in one update.
function move(g, r, t, thrown) {
  let at = r.time;
  while (r.active || r.request) {
    r.active = true;
    const pace = r.dive?.pace ?? cruiseMs(g.res.chaseSpeed);
    const ramp = rampMs(r.sprint);
    const elapsed = elapsedAt(r.fraction, pace, ramp);
    const finish = at + (pace + ramp / 2 - elapsed);
    if (thrown && !r.dive) tryDive(g, r, at, t, pace, finish);
    if (finish > t + 1e-7) {
      r.fraction = fractionAt(elapsed + (t - at), pace, ramp);
      break;
    }
    r.count++;
    r.fraction = 0;
    at = finish;
    if (
      !r.request ||
      r.count >= r.limit ||
      (g.target && g.runs + g.res.total + r.count >= g.target)
    ) {
      r.request = r.active = false;
      break;
    }
  }
  r.time = t;
}

// Commit once, at collection. The same decision is calculated in a projected
// client frame, the authoritative host, and an unmodified replay snapshot.
function chooseReturn(g, r) {
  const {
    pursuit: p,
    stop: [x, , z],
  } = g.res;
  const leg = legMs(p.speed, r.sprint);
  const remaining =
    leg - elapsedAt(r.fraction, cruiseMs(p.speed), rampMs(r.sprint));
  const keeper = p.role === "keeper";
  const choices = [1, -1].map((end) => {
    const distance = Math.hypot(x, z - end * 10.06);
    const carry = keeper && end === 1 && distance <= 3.65;
    const release = p.collect + (carry ? 0.165 : 0.44) * p.scale;
    const arrive =
      p.collect +
      (carry
        ? 0.29 + Math.max(0, distance - 0.5) / p.speed
        : 0.44 + distance / 26) *
        p.scale;
    // Both runners share the same leg clock. After a turn the new runner
    // approaching that end can be the one under threat.
    const trip = arrive - p.collect;
    const second =
      r.request &&
      r.count + 1 < r.limit &&
      trip > remaining + leg * 0.09 &&
      !(g.target && g.runs + g.res.total + r.count + 1 >= g.target);
    const margin = remaining + (second ? leg : 0) - trip;
    return { end, carry, release, arrive, margin, distance };
  });
  // Finish an available first-leg dismissal before considering a second.
  const best =
    choices
      .filter((c) => c.arrive - p.collect <= remaining)
      .sort((a, b) => a.arrive - b.arrive)[0] ??
    choices.sort((a, b) => b.margin - a.margin)[0];
  if (r.active && best.margin > -100) {
    return {
      end: best.end,
      kind: best.carry ? "carry" : "direct",
      release: best.release,
      arrive: best.arrive,
    };
  }
  // A keeper already holding the ball has no reason to throw to himself.
  if (keeper) r.request = false;
  return {
    end: 1,
    kind: keeper ? "hold" : "return",
    release: p.collect + 0.44 * p.scale,
    arrive: g.duration,
  };
}
function advanceField(g, r, t) {
  const p = g.res.pursuit;
  if (!r.plan && t >= p.collect) {
    move(g, r, p.collect, false);
    r.plan = chooseReturn(g, r);
    r.direct = r.plan.kind === "direct" || r.plan.kind === "carry";
  }
  if (r.plan) g.duration = r.plan.arrive;
  const until = Math.min(t, g.duration);
  if (r.plan && until >= r.plan.release && r.time < r.plan.release)
    move(g, r, r.plan.release, false);
  move(
    g,
    r,
    until,
    !!r.plan &&
      until >= r.plan.release &&
      r.plan.end === 1 &&
      r.plan.kind !== "hold",
  );
}
export function advance(g, t) {
  const r = g.run;
  if (!r) return;
  if (g.res?.pursuit?.collect) return advanceField(g, r, Math.max(r.time, t));
  t = Math.max(r.time, Math.min(g.duration, t));
  if (r.direct === undefined && g.res?.stop && g.res.back > 0) {
    const release = 90 + (g.duration - 90) * throwTimes(g.res, true).release;
    if (t >= release) {
      move(g, r, Math.max(r.time, release), false);
      const [x, , z] = g.res.stop;
      const left =
        legMs(g.res.chaseSpeed, r.sprint) -
        elapsedAt(r.fraction, cruiseMs(g.res.chaseSpeed), rampMs(r.sprint));
      r.direct =
        !!r.active &&
        Math.hypot(x, z - 10.06) < 34 &&
        left > g.duration - release - 100;
    }
  }
  move(g, r, t, r.direct !== undefined && !!g.res?.stop && g.res.back > 0);
}

export function runCommand(g, a, t) {
  if (!g.run) return false;
  advance(g, t);
  if (g.run.dive || t >= g.duration || g.run.plan?.kind === "hold")
    return false;
  if (a.k === "run" && g.run.count < g.run.limit)
    g.run.request = !g.run.request;
  else if (a.k === "sprint") g.run.sprint = !!a.v;
  else return false;
  return true;
}
export function finishRuns(g) {
  const r = g.run;
  if (!r) return;
  advance(g, Infinity);
  if (r.dive && r.count === r.dive.leg && r.dive.safeAt <= g.duration) {
    r.count++;
    r.active = r.request = false;
    r.fraction = 0;
  }
  if (
    !r.dive &&
    r.plan &&
    r.active &&
    r.fraction >= 0.5 + creaseZ / runLength
  ) {
    r.count++;
    r.fraction = 0;
    r.active = r.request = false;
  }
  g.res.r = r.count;
  g.res.total += r.count;
  if (r.active && r.fraction > 0.09 && r.plan?.kind !== "hold") {
    g.res.out = "Run out";
    g.res.wicketEnd = r.plan?.end ?? 1;
  }
}
