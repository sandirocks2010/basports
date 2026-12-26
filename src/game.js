import {
  celebrationMs,
  isDhoni,
  isSalute,
  isJerseyWave,
} from "./celebrations.js";
import { player, teams, rules } from "./roster.js";
import { venues, clamp, rand, bat, field, striker, bowler } from "./common.js";
export * from "./common.js";
export * from "./roster.js";
export * from "./physics.js";
export * from "./batting.js";
export * from "./bowling.js";
import { types, deliver, meter } from "./bowling.js";
import { arrival, windowMs, resolve } from "./batting.js";
import { aiDelivery, aiShot } from "./ai.js";
import { fieldError, pp, placedField, preset } from "./field.js";
export { pp, preset, fieldError };
import { advance, finishRuns, runCommand } from "./running.js";
import { captureReplay, recordRun, replayDelay } from "./replay.js";
export function start(opts, sides, first = 0) {
  let g = { opts, sides, side: first, target: 0, serial: 0 };
  innings(g);
  return g;
}
function innings(g) {
  Object.assign(g, {
    fieldPlan: null,
    runs: 0,
    w: 0,
    balls: 0,
    on: bat(g).xi[0],
    off: bat(g).xi[1],
    stats: {},
    fig: {},
    last: [],
    free: false,
    bw: field(g).attack[0],
    prev: -1,
    focus: 0,
    oldPace: 0,
    extras: 0,
  });
  bat(g).xi.forEach((i) => (g.stats[i] = { r: 0, b: 0, out: "" }));
  field(g).attack.forEach((i) => (g.fig[i] = { w: 0, r: 0, b: 0 }));
  ready(g);
}
export function choices(g) {
  const a = field(g).attack,
    cap = Math.ceil(g.opts.overs / a.length),
    left = g.opts.overs - Math.floor(g.balls / 6) - 1;
  return a.filter(
    (i) =>
      i !== g.prev &&
      g.fig[i].b < 6 * cap &&
      a.reduce(
        (n, j) =>
          n +
          Math.min(
            cap - g.fig[j].b / 6 - Number(i === j),
            Math.floor((left + Number(j !== i)) / 2),
          ),
        0,
      ) >= left,
  );
}

export function positions(g) {
  const placed = placedField(g);
  if (placed) return placed;
  let deep = pp(g) ? 2 : 5;
  const auto = [0.57, -0.64, 1.46, -1.4, 2.3, -2.15, 0.17, -0.3, 1.95]
    .slice(0, field(g).xi.length - 2)
    .map((a, i) => {
      let r =
        i < deep
          ? venues[g.opts.venue][2] - 7
          : i === 5
            ? 15
            : i === 7
              ? 19
              : 24;
      a += g.focus * (i % 2 ? 0.55 : 1);
      return [r * Math.sin(a), 0, 6 - r * Math.cos(a)];
    });
  return fieldError(g, auto) ? preset(g, "Balanced") : auto;
}
function ready(g, manual = false) {
  if (!manual && g.balls && g.balls % 6 === 0 && g.prev === g.bw) {
    let c = choices(g);
    g.bw = c.sort(
      (a, b) =>
        g.fig[a].b - g.fig[b].b ||
        player(field(g), b).bowl - player(field(g), a).bowl,
    )[0];
  }
  Object.assign(g, {
    phase: "ready",
    x: 0,
    z: 0,
    aim: 0,
    line: 0,
    len: 4.2,
    pace: bowler(g).style === "Pace" ? 134 : 86,
    type: types(bowler(g))[0],
    shot: null,
    leaveWide: false,
    bend: 0,
    run: null,
    runLog: null,
    replay: null,
    d: null,
    res: null,
    at: 0,
    serial: g.serial + 1,
  });
  g.fielders = positions(g);
}
export function action(g, a, now, side = 0) {
  if (g.paused || !a || typeof a.k !== "string") return false;
  let batting = side === g.side,
    phase = g.phase,
    fin = Number.isFinite;
  if (a.k === "skipIntro" && g.introAt && phase === "ready") {
    delete g.introAt;
    return true;
  }
  if (phase === "result" && a.k === "skipReplay" && g.replay) {
    const flag = g.opts.online ? 1 << side : 3;
    if (g.replay.skipped & flag) return false;
    g.replay.skipped |= flag;
    return true;
  }
  if (batting && phase === "play") {
    if (!g.run || !["run", "sprint"].includes(a.k)) return false;
    if (!g.runLog) recordRun(g);
    const changed = runCommand(g, a, now - g.at);
    if (changed) recordRun(g);
    return changed;
  }
  if (a.k === "next" && phase === "break") {
    g.side = 1 - g.side;
    innings(g);
    return true;
  }
  if (phase === "ready" && a.k === "go" && !g.opts.online) {
    if (batting) aiDelivery(g, now);
    else {
      g.phase = "meter";
      g.at = now;
    }
    return true;
  }
  if (!batting) {
    if (phase === "ready" && a.k === "go") {
      g.phase = "meter";
      g.at = now;
      return true;
    }
    if (phase === "meter" && a.k === "go") {
      deliver(g, now, meter(now - g.at) - 0.78);
      return true;
    }
    if (phase !== "ready") return false;
    if (a.k === "field") {
      if (fieldError(g, a.points)) return false;
      g.fieldPlan = {
        over: Math.floor(g.balls / 6),
        points: a.points.map((p) => p.slice()),
      };
      g.fielders = positions(g);
      return true;
    }
    if (a.k === "bowler" && g.balls % 6 === 0 && choices(g).includes(a.i)) {
      g.bw = a.i;
      ready(g, true);
      return true;
    }
    if (a.k === "type" && types(bowler(g)).includes(a.v)) {
      g.type = a.v;
      g.len =
        a.v === "Yorker"
          ? 1
          : a.v === "Bouncer"
            ? 8
            : a.v === "Full toss"
              ? 0
              : 4;
      return true;
    }
    if (a.k === "target" && [a.x, a.z, a.p].every(fin)) {
      if (fin(a.bend)) g.bend = clamp(a.bend, -1, 1);
      g.line = clamp(a.x, -1.18, 1.18);
      g.len = clamp(a.z, 0.2, 11);
      g.pace = clamp(
        a.p,
        ...(bowler(g).style === "Pace" ? [103, 152] : [65, 101]),
      );
      return true;
    }
  } else if (["flight", "ready", "meter"].includes(phase) && !g.shot) {
    if (a.k === "move" && [a.x, a.z, a.aim].every(fin)) {
      g.x = clamp(a.x, -0.8, 0.8);
      g.z = clamp(a.z, -0.88, 1.25);
      g.aim = clamp(a.aim, -2.38, 2.38);
      return true;
    }
    if (
      phase === "flight" &&
      now >= g.at - 200 &&
      ["normal", "block", "loft", "power", "ground"].includes(a.k)
    ) {
      g.shot = { type: a.k, time: now - g.at };
      return true;
    }
  }
  return false;
}
export function settle(g, now) {
  if (g.run && !g.runLog) recordRun(g);
  finishRuns(g);
  g.replay = captureReplay(g);
  if (g.res.out !== "Run out") g.runLog = null;
  let a = g.res,
    b = g.stats[g.on],
    f = g.fig[g.bw];
  g.oldPace = g.d.pace;
  g.runs += a.total;
  b.r += a.hit ? a.r : 0;
  g.extras += a.total - (a.hit ? a.r : 0);
  f.r += a.extra.includes("ye") ? 0 : a.total;
  if (a.extra !== "Wide") b.b++;
  if (a.legal) {
    g.balls++;
    f.b++;
    g.free = false;
  } else if (a.extra === "No ball") g.free = true;
  if (a.out) {
    g.w++;
    const offOut =
      a.out === "Run out" && (a.r % 2 === 0) !== (a.wicketEnd === -1);
    g.stats[offOut ? g.off : g.on].out = a.out;
    if (a.out !== "Run out") f.w++;
    if (g.w < rules.wickets) g[offOut ? "off" : "on"] = bat(g).xi[g.w + 1];
  }
  if (a.r % 2) [g.on, g.off] = [g.off, g.on];
  if (a.legal && g.balls % 6 === 0) {
    [g.on, g.off] = [g.off, g.on];
    g.prev = g.bw;
  }
  g.focus = g.opts.online
    ? 0
    : clamp(g.focus * 0.6 + g.aim * 0.18, -0.42, 0.42);
  g.last = [
    ...g.last.slice(-5),
    {
      r: a.total,
      label: a.out
        ? "W"
        : a.extra === "Wide"
          ? "Wd"
          : a.extra === "No ball"
            ? "Nb"
            : a.total,
    },
  ];
  g.phase = "result";
  g.at = now;
}
export function tick(g, now) {
  if (g.paused) return false;
  let t = now - g.at;
  if (g.phase === "flight") {
    if (!g.opts.online && g.side === 1 && !g.shot && !g.leaveWide && t > 0) {
      aiShot(g);
      return true;
    }
    if (
      t >=
      arrival(g) +
        (g.shot ? Math.max(0, g.shot.time - arrival(g)) : windowMs(g) * 1.34)
    ) {
      resolve(g, now);
      return true;
    }
  }
  if (
    g.phase === "play" &&
    g.run &&
    !g.run.plan &&
    t >= g.res.pursuit?.collect
  ) {
    if (!g.runLog) recordRun(g);
    advance(g, g.res.pursuit.collect);
    recordRun(g);
    if (t <= g.duration) return true;
  }
  if (g.phase === "play" && t > g.duration) {
    settle(g, now);
    return true;
  }
  if (
    g.phase === "result" &&
    t >
      (g.res.out ||
      g.res.r === 4 ||
      g.res.r === 6 ||
      isDhoni(g) ||
      isJerseyWave(g) ||
      isSalute(g)
        ? celebrationMs + replayDelay(g)
        : g.target &&
            (g.runs >= g.target ||
              g.w >= rules.wickets ||
              g.balls >= g.opts.overs * 6)
          ? 2350
          : 1100)
  ) {
    if (
      g.w >= rules.wickets ||
      g.balls >= g.opts.overs * 6 ||
      (g.target && g.runs >= g.target)
    ) {
      if (!g.target) {
        g.first = {
          runs: g.runs,
          w: g.w,
          balls: g.balls,
          stats: g.stats,
          fig: g.fig,
          side: g.side,
          extras: g.extras,
        };
        g.target = g.runs + 1;
        g.phase = "break";
      } else {
        g.phase = "over";
        g.winner =
          g.runs >= g.target
            ? g.side
            : g.runs === g.target - 1
              ? -1
              : 1 - g.side;
      }
    } else ready(g);
    return true;
  }
  return false;
}
