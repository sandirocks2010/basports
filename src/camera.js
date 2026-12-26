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
  // with framing only. Both bowling views use the shared release clock.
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
    // Lock both the tripod and the sightline. Only the lens moves, including
    // when switching into this view midway through the last few strides.
    eye = V(0, 13.5, -112);
    focus = V(0, 0.76, -6.5);
    const close =
      g.phase === "flight"
        ? MathUtils.smoothstep(t, -1350, -35)
        : g.phase === "ready" || g.phase === "meter"
          ? 0
          : 1;
    fov = MathUtils.lerp(4.92, 4, close);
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

// Cut directly between two world-space lenses. Neither changes the user's
// selected gameplay camera or the ball simulation.
export function highlightCamera(angle, ball, batter, g, aspect) {
  const p = ball.position,
    hand = batter.hand;
  const portrait = Math.max(1, 0.94 / aspect);
  if (angle === "rope" || angle === "catch") {
    const end = V(...g.res.path.at(-1));
    const radial = V(end.x, 0, end.z).normalize();
    const tangent = V(-radial.z, 0, radial.x);
    const focus = p.clone().lerp(end, angle === "rope" ? 0.13 : 0.07);
    const offset =
      angle === "rope"
        ? V(0, Math.max(6, p.y * 0.3 + 5), 0)
            .addScaledVector(radial, -6)
            .addScaledVector(tangent, 9)
        : V(0, 2.2, 0)
            .addScaledVector(radial, -5)
            .addScaledVector(tangent, 3.7);
    return {
      eye: focus.clone().addScaledVector(offset, Math.min(portrait, 1.4)),
      focus,
      fov: 40,
    };
  }
  if (angle === "run") {
    const focus = V(-0.45, 0.78, (g.res?.wicketEnd ?? 1) * 9.4);
    const follow = p.clone().sub(focus);
    // Follow the return, opening up to include the crease as the ball arrives.
    const distance = Math.min(30, follow.length());
    focus.lerp(p, Math.min(0.96, 0.42 + distance / 16));
    const eye = focus
      .clone()
      .add(V(-1, 0.36, -0.23).multiplyScalar((7 + distance * 0.43) * portrait));
    return { eye, focus, fov: 43 };
  }
  const bat = angle === "bat";
  const focus = bat
    ? V(g.x - 0.11 * hand, 1, 8.63 - g.z)
    : V(g.x * 0.3, 0.8, 9.81 - g.z * 0.45);
  const off = p.clone().sub(focus);
  // Keep the lens close at impact and widen smoothly on approach and follow-through.
  const range = Math.max(0, off.length() - 1.25);
  focus.lerp(p, Math.min(0.87, 0.22 + range * 0.14));
  const eye = focus
    .clone()
    .add(
      V(hand, 0.21, bat ? -0.65 : -0.25).multiplyScalar(
        ((bat ? 4.2 : 4.4) + Math.min(range * 1.1, 5)) * portrait,
      ),
    );
  return { eye, focus, fov: 36 };
}
