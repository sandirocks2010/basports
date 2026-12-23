import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import { cameraPose, pitchMarker } from "../src/camera.js";
import { planMs, runUpMs, ballAt } from "../src/game.js";

const delivery = () => ({
  phase: "flight",
  side: 1,
  at: 9000,
  x: 0,
  z: 0,
  d: {
    ty: "Yorker",
    line: 0.6,
    bounce: 8.6,
    turn: -0.35,
    v: 35,
    vy: -2,
    spin: false,
  },
});
const views = ["End on", "Batter", "Bowler", "Side", "Broadcast"];
const sizes = [
  [1920, 1080],
  [1366, 768],
  [820, 600],
  [390, 844],
  [320, 720],
  [812, 375],
  [568, 320],
];

for (const view of views)
  test(
    view + " keeps the full circle visible on the exact bounce point",
    () => {
      const g = delivery(),
        cam = new PerspectiveCamera();
      for (const [w, h] of sizes) {
        const a = w / h,
          tele = view === "End on";
        for (const hand of [-1, 1]) {
          g.x = 0.8 * hand;
          g.z = hand > 0 ? 1.25 : -0.88;
          const { eye, focus, fov } = cameraPose(view, g, -2500);
          cam.aspect = a;
          cam.fov = tele
            ? fov * Math.max(1, 1.1 / a)
            : fov + Math.max(0, 1.4 - a) * 22;
          cam.near = tele ? 75 : 0.045;
          cam.position.copy(eye);
          cam.lookAt(focus);
          for (const line of [-2, 0, 2])
            for (const bounce of [-3, 0, 5, 8.6, 9.4])
              for (const spin of [false, true]) {
                Object.assign(g.d, { line, bounce, spin });
                const marker = pitchMarker(
                  cam,
                  g,
                  1,
                  g.at - runUpMs(g.d.spin) - planMs,
                  w,
                  h,
                );
                assert.equal(marker.opacity, 1);
                const radius = Math.min(
                  21,
                  Math.max(13, Math.min(w, h) * 0.02),
                );
                assert.ok(
                  marker.x >= radius &&
                    marker.x <= w - radius &&
                    marker.y >= radius &&
                    marker.y <= h - radius,
                );
                const [x, , z] = ballAt(g.d, bounce);
                const pt = new Vector3(x, 0.04, z).project(cam);
                assert.ok(Math.abs(marker.x - ((pt.x + 1) * w) / 2) < 1e-6);
                assert.ok(Math.abs(marker.y - ((1 - pt.y) * h) / 2) < 1e-6);
              }
        }
      }
    },
  );

test("Marker fades on run-up and never leaks into bowling, a full toss or the next phase", () => {
  const g = delivery(),
    cam = new PerspectiveCamera(55, 390 / 844, 0.045, 480);
  cam.position.set(-31, 6.5, 0);
  cam.lookAt(0, 0.84, 0);
  const mark = (t, side = 1) =>
    pitchMarker(cam, g, side, g.at - runUpMs(g.d.spin) + t, 390, 844);
  assert.equal(mark(-1).opacity, 1);
  assert.ok(cam.view?.enabled);
  assert.equal(mark(80).opacity, 0.5);
  assert.equal(mark(161), null);
  assert.equal(mark(520), null);
  assert.equal(cam.view?.enabled, false);
  assert.equal(mark(-500, 0), null);
  g.d.ty = "Full toss";
  assert.equal(mark(-500), null);
  g.d.ty = "Fast";
  g.phase = "play";
  assert.equal(mark(-500), null);
});
