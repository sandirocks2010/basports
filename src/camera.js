import { MathUtils, Vector3 } from "three";
import { ballAt } from "./physics.js";
import { runUpMs } from "./bowling.js";
const V = (...a) => new Vector3(...a);
export function cameraPose(
  v,
  g,
  t,
  ball,
  b,
  w,
  actor,
  bowling = false,
  aspect = 16 / 9,
) {
  // All views use the very same world-space rig. Track the longer approach
  // with framing only. The sole pre-release lens change is in Bowler below.
  const approach =
    g.phase === "ready" ||
    g.phase === "meter" ||
    (g.phase === "flight" && t < 0);
  const back = approach ? Math.max(0, -(w?.root.position.z ?? -9.1) - 9.1) : 0;
  const follow = MathUtils.smoothstep(back, 2.5, 15.76);
  const span =
    aspect * Math.tan(((37 + Math.max(0, 1.4 - aspect) * 22) * Math.PI) / 360);

  let eye = V(1.45 + g.x * 0.4, 2.74, 15.3 - g.z * 0.28),
    focus = V(g.x * 0.25, 0.84, 4.5),
    fov = 44;
  if (v === "End on") {
    // Widen during the bowler's approach, then follow the release back to the crease.
    const wide =
      g.phase === "flight"
        ? Math.max(0, Math.min(1, 1 - t / 470))
        : ["ready", "meter"].includes(g.phase)
          ? 1
          : 0;
    const pull = wide * wide * (3 - 2 * wide) * (bowling ? 1 : 0.6);
    // Lower the sightline for the distant start without changing this lens.
    const tilt =
      MathUtils.smoothstep(back, 0, 15.76) *
      MathUtils.smoothstep(aspect, 0.48, 1.04);
    eye = V(0, 13.5 - 6.25 * tilt, -112);
    focus = V(
      0,
      0.76,
      MathUtils.lerp(9 - 6.6 * pull, -10, tilt) -
        2.6 * MathUtils.smoothstep(back, 0, 4) * (1 - tilt),
    );
    fov = 2.63 + 1.37 * pull;
  }
  if (v === "Bowler") {
    // Stay behind a long approach, then settle before the delivery stride.
    const track = Math.max(0, back - 3.3);
    const travel = (track * track) / (track + 1);
    eye = V(-3.55 + 1.55 * follow, 5.35, -26.4 - travel);
    focus = V(0, 0.45, -4.7 - travel * 0.8);
    // Relative to release, so dropped frames, pauses and camera switches
    // all show the same easing. Hold through contact and relax on replay.
    const close =
      g.phase === "flight"
        ? MathUtils.smoothstep(t, -700, -35)
        : g.phase === "play"
          ? 1 - MathUtils.smoothstep(t, 0, 420)
          : 0;
    fov = 34 - 2.65 * close;
  }
  if (v === "Side") {
    const center = -8 * follow;
    eye = V(-Math.max(31, 19.6 / span), 6.5, center);
    focus = V(0, 0.84, center);
    fov = 37;
  }
  if (v === "Broadcast") {
    const scale = Math.max(1, 0.51 / span);
    eye = V(-19 * scale, 8, 15.2 * scale);
    focus = V(0, 0.7, -4 * follow);
    fov = 42;
  }
  if (v === "Tracking") {
    let o = ball.position,
      angle = Math.atan2(
        g.res.path[1][0] - g.res.path[0][0],
        g.res.path[0][2] - g.res.path[1][2],
      );
    eye = V(
      o.x - 12 * Math.sin(angle) + 5 * Math.cos(angle),
      Math.max(6, o.y + 4),
      o.z + 12 * Math.cos(angle) + 5 * Math.sin(angle),
    );
    focus = o.clone();
    fov = 52;
  }
  if (v === "Celebration") {
    const out = actor === w,
      o = actor.root.position,
      angle = Math.min(1, t / 3450) * 1.06 - 0.53,
      distance = out ? 3.45 : 3.98;
    eye = o
      .clone()
      .add(
        V(
          distance * Math.sin(angle),
          1.39,
          (out ? distance : -distance) * Math.cos(angle),
        ),
      );
    focus = o.clone().add(V(0, out ? 1.29 : 1.46, 0));
    fov = 45;
  }
  return { eye, focus, fov };
}

// Project the bounce after the camera has moved this frame. The HUD circle
// stays round, even when the pitch is viewed almost edge-on.
export function pitchMarker(cam, g, side, now, width, height) {
  if (cam.view?.enabled) cam.clearViewOffset();
  else cam.updateProjectionMatrix();
  if (
    g?.phase !== "flight" ||
    g.side !== side ||
    g.d.ty === "Full toss" ||
    g.d.bounce > 10.06
  )
    return null;

  const elapsed = now - g.at + runUpMs(g.d.spin);
  const fade = 160,
    recover = 520;
  if (elapsed >= recover) return null;
  cam.updateMatrixWorld();
  const [x, , z] = ballAt(g.d, g.d.bounce);
  const point = V(x, 0.04, z).project(cam);
  const px = ((1 + point.x) * width) / 2;
  const py = ((1 - point.y) * height) / 2;

  // On narrow displays adjust framing, never the marked point. Ease back
  // after the ring has faded, well before the bowler releases the ball.
  const pad = MathUtils.clamp(Math.min(width, height) * 0.02, 13, 21) + 6;
  const safeBottom =
    height - Math.min(height * 0.25, Math.max(50, height * 0.11)) - pad;
  const dx = px - MathUtils.clamp(px, pad, width - pad);
  const dy = py - MathUtils.clamp(py, pad, safeBottom);
  if (dx || dy) {
    const weight = 1 - MathUtils.smoothstep(elapsed, fade, recover);
    cam.setViewOffset(width, height, dx * weight, dy * weight, width, height);
  }
  if (elapsed >= fade) return null;
  return {
    x: px - dx,
    y: py - dy,
    opacity: 1 - MathUtils.smoothstep(elapsed, 0, fade),
  };
}
