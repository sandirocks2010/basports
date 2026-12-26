import { player, teams, rules } from "./roster.js";
import { venues, clamp, rand, bat, field, striker, bowler } from "./common.js";
import { legMs } from "./running.js";
import { ballAt, chase } from "./physics.js";
export function arrival(g) {
  return ((8.45 - g.z + 9) / g.d.v) * 1850;
}
export function windowMs(g) {
  return (
    (177 - (55 * g.balls) / (g.opts.overs * 6)) *
    (0.86 + striker(g).timing / 550) *
    (!g.opts.online && g.side === 1
      ? 1
      : g.opts.level === 0
        ? 1.38
        : g.opts.level === 2
          ? 0.8
          : 1)
  );
}
export const shotScale = (k) =>
  k === "block" ? 1.34 : k === "power" ? 0.87 : 1;
// Stretch the travel clock, leaving the delivery, launch, bounce, catch
// locations and boundary decisions in their original physical units.
export const playSpeed = 0.65;
export const bowledImpactMs = 190;
export function lineCall(g, pos, end) {
  const nb = (g.d.ty === "Full toss" && pos[1] > 1.04) || pos[1] > 1.96;
  return {
    nb,
    wide: !nb && Math.abs(end[0]) > 1.02 && Math.abs(pos[0] - g.x) > 0.78,
  };
}
export function resolve(g, now) {
  const d = g.d,
    p = striker(g),
    pos = ballAt(d, 8.45 - g.z),
    end = ballAt(d, 10.06),
    [x, y] = pos;
  let diff = (g.shot?.time ?? -5000) - arrival(g),
    q = Math.abs(diff) / (windowMs(g) * shotScale(g.shot?.type)),
    dx = Math.abs(x - g.x),
    k = g.shot?.type,
    { wide, nb } = lineCall(g, pos, end);
  const hit = k && q < 1 && dx < 0.8 && y < 1.96;
  let result = { r: 0, out: "", path: [pos, end, ballAt(d, 12.8)], who: -1 },
    timing = !k
      ? g.leaveWide && wide
        ? "Left alone"
        : "Missed"
      : q < 0.32
        ? "Perfect"
        : q < 0.65
          ? "Good"
          : diff < 0
            ? "Early"
            : "Late",
    shot = "";
  if (hit) {
    wide = false;
    let quality = clamp(
      1 -
        0.6 * q -
        0.35 * dx -
        0.23 * Math.abs(y - 0.76) +
        0.002 * (p.bat - bowler(g).bowl),
      0.18,
      1,
    );
    let power =
      { block: 6, loft: 35, power: 43, ground: 40, normal: 40 }[k] *
      (0.77 + p.power * 0.003) *
      quality;
    let lift =
      {
        block: -0.1,
        loft: 0.71,
        power: 0.61,
        ground: 0.035,
        normal: quality > 0.85 ? 0.56 : 0.22,
      }[k] + (q > 0.58 ? 0.28 : 0);
    shot =
      k === "block"
        ? "Defensive block"
        : lift > 0.55
          ? "Lofted drive"
          : y > 1.35
            ? "Hook"
            : Math.abs(g.aim) > 1.25
              ? y < 0.45
                ? g.aim < 0
                  ? "Sweep"
                  : "Reverse sweep"
                : g.aim < 0
                  ? "Pull"
                  : "Cut"
              : Math.abs(g.aim) < 0.35
                ? "Straight drive"
                : g.aim > 0
                  ? "Cover drive"
                  : "Flick";
    result = chase(g, pos, power, g.aim + diff * 0.003 + dx * 0.12, lift, true);
  } else {
    let pad = Math.abs(x - (g.x - 0.17 * p.hand)) < 0.125 && y < 0.72,
      stumps = Math.abs(end[0]) < 0.151 && end[1] < 0.75;
    if (!nb && !g.free) {
      if (k && g.z < -0.77 && k === "power") result.out = "Hit wicket";
      else if (stumps) result.out = pad ? "LBW" : "Bowled";
      else if (g.z > 0.82 && k && end[1] < 1.65 && Math.abs(end[0]) < 1.45)
        result.out = "Stumped";
    }
    if (
      !result.out &&
      !wide &&
      !nb &&
      ((pad && k && Math.abs(end[0]) > 0.38) ||
        Math.abs(end[0]) > 0.95 ||
        end[1] > 1.75)
    ) {
      result.r = 1;
      result.special = pad ? "Leg bye" : "Bye";
    }
  }
  if (nb && result.out !== "Run out") result.out = "";
  if (result.out === "Stumped" && wide) result.r = 0;
  let extra = nb ? "No ball" : wide ? "Wide" : result.special || "";
  let total = result.r + (nb || wide ? 1 : 0);
  g.res = {
    ...result,
    total,
    extra,
    legal: !nb && !wide,
    hit: !!hit,
    timing: !hit && k && q < 1 ? "Out of reach" : timing,
    shot,
    whoBat: g.on,
    whoOff: g.off,
    whoBowl: g.bw,
  };
  g.contactAt = now - g.at;
  g.phase = "play";
  g.at = now;
  const live =
    !!hit &&
    !result.out &&
    !result.r &&
    !(g.target && g.runs + total >= g.target);
  const travel = (result.pickup || 0.4) + (live ? result.back : 0);
  g.duration = hit
    ? Math.max(live ? 1470 : 920, Math.min(5200, travel * 680)) / playSpeed + 90
    : result.out === "Bowled"
      ? bowledImpactMs + 920
      : result.r
        ? legMs()
        : 540;
  if (result.pursuit) {
    // Retain absolute collection time when a change of end shortens a throw.
    const pursuit = g.res.pursuit;
    pursuit.scale = (g.duration - 90) / travel;
    pursuit.collect = 90 + result.pickup * pursuit.scale;
  }
  if (live) {
    const auto = !g.opts.online && g.side === 1;
    const runTime = legMs(result.chaseSpeed);
    const possible = clamp(Math.floor((g.duration - 140) / runTime), 0, 3);
    const risk =
      auto &&
      possible < 3 &&
      (possible + 1) * runTime - g.duration < 240 &&
      Math.random() < 0.4;
    g.run = {
      count: 0,
      fraction: 0,
      active: false,
      request: auto && !!(possible || risk),
      sprint: false,
      limit: auto ? possible + Number(risk) : 3,
      time: 0,
    };
  }
}
