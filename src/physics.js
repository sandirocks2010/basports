import { player, teams, rules } from "./roster.js";
import { venues, clamp, rand, bat, field, striker, bowler } from "./common.js";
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
export function chase(g, pos, speed, angle, lift, hit) {
  const [sx, sy, sz] = pos,
    dt = 0.025,
    path = [pos],
    f = g.fielders,
    rad = venues[g.opts.venue][2];
  let x = sx,
    y = sy,
    z = sz,
    vy = speed * Math.sin(lift),
    v = speed * Math.cos(lift),
    bounce = false,
    out = "",
    r = 0,
    who = -1,
    t = 0;
  for (let n = 1; n <= 360; n++) {
    t = n * dt;
    v *= Math.exp(-0.006 * v * dt);
    x += v * Math.sin(angle) * dt;
    z -= v * Math.cos(angle) * dt;
    vy -= 9.81 * dt;
    y += vy * dt;
    if (y < 0.045) {
      y = 0.045;
      vy = -vy * 0.37;
      bounce = true;
      v *= vy > 0.5 ? 0.78 : 0.997;
    }
    if (bounce && y < 0.12) v = Math.max(0, v - 2.1 * dt);
    if (n % 4 === 0) path.push([x, y, z]);
    if (Math.hypot(x, z) >= rad) {
      r = bounce || !hit ? 4 : 6;
      break;
    }
    for (let i = 0; i < f.length; i++) {
      let reach =
        0.88 +
        Math.max(0, t - 0.35) *
          (4.5 +
            player(
              field(g),
              field(g).xi.filter((k) => k !== g.bw && k !== field(g).keeper)[i],
            ).field *
              0.019);
      if (y < 2.18 && Math.hypot(f[i][0] - x, f[i][2] - z) < reach) {
        who = i;
        if (!bounce && hit && !g.free) out = "Caught";
        break;
      }
    }
    if (who >= 0 || (v < 0.1 && t > 3)) break;
  }
  path.push([x, y, z]);
  if (who < 0 && !r) {
    let dist = Infinity;
    f.forEach(([fx, , fz], i) => {
      let d = Math.hypot(fx - x, fz - z);
      if (d < dist) {
        who = i;
        dist = d;
      }
    });
    t = Math.max(t, dist / 6 + 0.3);
  }
  const pickup = t,
    back = Math.hypot(x, z - 9) / 28 + 0.34;
  if (!r && !out) {
    for (let j = 1; j <= 14; j++) {
      let u = j / 14;
      path.push([
        x * (1 - u) + 0.21 * u,
        y * (1 - u) + 0.99 * u + 3 * u * (1 - u),
        z + (11.21 - z) * u,
      ]);
    }
  }
  return { r, out, path, who, pickup, back, stop: [x, y, z] };
}
