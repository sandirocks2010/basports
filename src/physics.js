import { player } from "./roster.js";
import { venues, field } from "./common.js";
import { fieldSpeed } from "./running.js";
export function ballAt(d, z) {
  const t = (z + 9) / d.v,
    tb = (d.bounce + 9) / d.v,
    a = t - tb,
    u = t / tb;
  let x =
    0.39 * (1 - u) +
    d.line * u +
    d.turn *
      (d.spin
        ? Math.max(0, z - d.bounce) / 5
        : u <= 1
          ? Math.pow(Math.max(0, u), 2.35)
          : 1 + 2.1 * (u - 1));
  let y =
    a <= 0
      ? 2.18 + d.vy * t - 4.905 * t * t
      : 0.04 + (9.81 * tb - d.vy) * d.e * a - 4.905 * a * a;
  return [x, Math.max(0.04, y), z];
}
// Positions in the field editor remain indexed exactly as before. The other
// two roles start from the end of their delivery and tracking animations.
function candidates(g) {
  const team = field(g),
    ids = team.xi.filter((id) => id !== g.bw && id !== team.keeper);
  function candidate(who, role, id, origin, base) {
    const rating = player(team, id).field;
    return {
      who,
      role,
      id,
      origin,
      speed: fieldSpeed(rating),
      reaction: base + (100 - rating) * 0.002,
    };
  }
  const spin = g.d?.spin ?? player(team, g.bw).style !== "Pace";
  const behind = g.d?.v ? ballAt(g.d, 11.21)[0] : 0;
  return [
    ...g.fielders.map((pos, i) => candidate(i, "field", ids[i], pos, 0.165)),
    candidate(-2, "bowler", g.bw, [0.79, 0, spin ? -7.78 : -7.26], 0.235),
    candidate(
      -3,
      "keeper",
      team.keeper,
      [Math.max(-1.7, Math.min(1.7, behind)) * 0.83, 0, 11.92],
      0.115,
    ),
  ];
}
const distance = (p, x, z) => Math.hypot(p.origin[0] - x, p.origin[2] - z);
function arrivalAt(p, x, y, z) {
  const d = distance(p, x, z);
  // A ball already in the hands' arc needs no running start.
  if (d < 0.82 && y <= 1.9) return 0.015 + d * 0.012;
  const travel = Math.max(0, d - (y < 0.5 ? 0.69 : 0.4)) / p.speed;
  return (
    p.reaction + (travel < 0.11 ? Math.sqrt(0.44 * travel) : travel + 0.11)
  );
}
export function chase(g, pos, speed, angle, lift, hit) {
  const dt = 0.025,
    path = [pos],
    defence = candidates(g),
    rad = venues[g.opts.venue][2];
  let [x, y, z] = pos,
    vy = speed * Math.sin(lift),
    v = speed * Math.cos(lift);
  let bounce = false,
    out = "",
    r = 0,
    t = 0,
    chosen = null,
    nearMiss = false;
  const sx = Math.sin(angle),
    sz = -Math.cos(angle);
  for (let n = 1; n <= 360; n++) {
    t = n * dt;
    const lastX = x,
      lastZ = z,
      lastY = y,
      wasGrounded = bounce,
      fall = (vy - 9.81 * dt) * dt;
    v *= Math.exp(-0.006 * v * dt);
    x += v * sx * dt;
    z += v * sz * dt;
    vy -= 9.81 * dt;
    y += vy * dt;
    if (y < 0.045) {
      y = 0.045;
      vy = -vy * 0.37;
      bounce = true;
      v *= vy > 0.5 ? 0.78 : 0.997;
    }
    if (bounce && y < 0.12) v = Math.max(0, v - 2.1 * dt);
    if (Math.hypot(x, z) >= rad) {
      // Resolve the order of bounce and rope crossing within this 25 ms
      // interval. Do not turn a six into four on a bounce beyond the rope.
      const dx = x - lastX,
        dz = z - lastZ,
        len2 = dx * dx + dz * dz,
        prod = lastX * dx + lastZ * dz;
      const part = Math.min(
        1,
        Math.max(
          0,
          (Math.sqrt(
            prod * prod + len2 * (rad * rad - lastX * lastX - lastZ * lastZ),
          ) -
            prod) /
            len2,
        ),
      );
      x = lastX + dx * part;
      z = lastZ + dz * part;
      t -= dt * (1 - part);
      y = Math.max(0.045, lastY + fall * part);
      r = wasGrounded || !hit || y <= 0.045 ? 4 : 6;
      break;
    }
    if (y < 2.75) {
      let best = Infinity;
      for (const p of defence) {
        const eta = arrivalAt(p, x, y, z);
        if (eta < t + 0.07 && !bounce && y >= 2.16) nearMiss = true;
        if (y >= 2.16 || eta > t || eta >= best) continue;
        // The fielder's feet must be inside the rope too.
        if (Math.hypot(x, z) > rad - 0.28) continue;
        chosen = p;
        best = eta;
      }
      if (chosen) {
        if (!bounce && hit && !g.free) out = "Caught";
        break;
      }
    }
    if (v < 0.1 && y < 0.12 && bounce) break;
    if (n % 4 === 0) path.push([x, y, z]);
  }
  // Even an unreachable six gets a pursuer. A stopped ball stays at rest
  // while the fastest remaining player closes the gap.
  const travel = t;
  if (!chosen) {
    chosen = defence.reduce((a, b) =>
      arrivalAt(a, x, y, z) <= arrivalAt(b, x, y, z) ? a : b,
    );
    if (!r) t = Math.max(t, arrivalAt(chosen, x, y, z));
  }
  const stop = [x, y, z];
  path.push(stop);
  const keeper = chosen.role === "keeper",
    d = Math.hypot(x, z - 10.06);
  const back =
    keeper && d <= 3.65
      ? 0.29 + Math.max(0, d - 0.5) / chosen.speed
      : 0.44 + Math.hypot(x, z - (keeper ? 10.06 : 11.21)) / 26;
  const pursuit = {
    ...chosen,
    travel,
    rope: r ? rad : 0,
    nearMiss: nearMiss && arrivalAt(chosen, x, y, z) < t + 0.2,
  };
  return {
    r,
    out,
    path,
    who: chosen.who,
    pickup: t,
    back,
    chaseSpeed: chosen.speed,
    stop,
    pursuit,
  };
}
