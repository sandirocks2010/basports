import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import {
  start,
  squad,
  action,
  planMs,
  runUpMs,
  arrival,
  ballAt,
} from "../src/game.js";
import { cameraPose, pitchMarker } from "../src/camera.js";
import { studioRun } from "../src/delivery.js";

const views = ["End on", "Batter", "Bowler", "Side", "Broadcast"];
const match = () =>
  start(
    { overs: 5, venue: 2, day: true, level: 1, online: true },
    [squad(0), squad(2, [0, 1, 2, 3, 4, 7, 10, 11])],
    0,
  );
test("Style changes at selection drive the shared clock and the two-second marker", () => {
  for (const id of [7, 10, 11]) {
    const g = match();
    assert.ok(action(g, { k: "bowler", i: id }, 100, 1));
    action(g, { k: "go" }, 1000, 1);
    action(g, { k: "go" }, 1585, 1);
    assert.equal(g.d.spin, id !== 7);
    const duration = runUpMs(g.d.spin);
    assert.equal(duration, id === 7 ? 3350 : 1350);
    assert.equal(g.at, 1585 + planMs + duration);
    const cam = new PerspectiveCamera(34, 16 / 9, 0.045, 480);
    cam.position.set(-3.55, 5.35, -30);
    cam.lookAt(0, 0.45, -4.7);
    for (const t of [1585, 3584])
      assert.equal(pitchMarker(cam, g, 0, t, 1280, 720).opacity, 1);
    assert.equal(pitchMarker(cam, g, 0, 3750, 1280, 720), null);
    assert.equal(action(g, { k: "loft" }, g.at - 201, 0), false);
    assert.ok(action(g, { k: "loft" }, g.at + arrival(g), 0));
    assert.deepEqual(ballAt(g.d, -9), [0.39, 2.18, -9]);
    assert.equal(studioRun(0, g.d.spin).ms, -duration);
  }
});
test("Bowler and End on zoom independently while the remaining lenses stay fixed", () => {
  for (const spin of [true, false])
    for (const bowling of [true, false]) {
      const g = match();
      g.phase = "flight";
      g.d = { spin };
      for (const view of views) {
        const lens = (t, z) =>
          cameraPose(
            view,
            g,
            t,
            null,
            null,
            { root: { position: { z } } },
            null,
            bowling,
          ).fov;
        const start = lens(-runUpMs(spin), spin ? -12.86 : -24.86);
        assert.equal(start, lens(view === "End on" ? -1350 : -700, -12));
        const mid = lens(-350, -10.5),
          release = lens(0, -9.1);
        if (view === "End on") {
          assert.equal(start, 4.92);
          assert.ok(start > mid && mid > release);
          assert.equal(release, 4);
        } else if (view === "Bowler") {
          assert.ok(start > mid && mid > release);
          assert.ok(release / start > 0.9 && release / start < 0.97);
          assert.equal(release, lens(0, -9.1));
        } else {
          assert.equal(start, mid);
          assert.equal(start, release);
        }
      }
    }
});
test("End on holds the approved high angle from planning through contact", () => {
  for (const spin of [false, true])
    for (const bowling of [false, true])
      for (const aspect of [16 / 9, 390 / 844]) {
        const g = match();
        g.d = { spin };
        const duration = runUpMs(spin);
        const check = (phase, t, z, expected) => {
          g.phase = phase;
          const w = { root: { position: { z } } };
          const { eye, focus, fov } = cameraPose(
            "End on",
            g,
            t,
            null,
            null,
            w,
            null,
            bowling,
            aspect,
          );
          assert.deepEqual(eye.toArray(), [0, 13.5, -112]);
          assert.deepEqual(focus.toArray(), [0, 0.76, -6.5]);
          assert.ok(Math.abs(fov - expected) < 1e-10);
        };
        const startZ = spin ? -12.86 : -24.86;
        check("ready", 100, startZ, 4.92);
        check("meter", 500, startZ, 4.92);
        check("flight", -duration - planMs, startZ, 4.92);
        check("flight", -duration, startZ, 4.92);
        check("flight", -1350, -12.86, 4.92);
        check("flight", -1021.25, -12, 4.77625);
        check("flight", -692.5, -11, 4.46);
        for (const t of [-35, 0, 235, 470, 880]) check("flight", t, -9.1, 4);
        check("play", 0, -8, 4);
      }
});
test("Both approaches stay in frame across wide, tablet and phone layouts", () => {
  for (const aspect of [
    16 / 9,
    4 / 3,
    1,
    844 / 390,
    390 / 844,
    360 / 800,
    9 / 16,
    0.75,
  ]) {
    for (const view of views)
      for (const bowling of [true, false])
        for (const z of [
          -24.86, -22, -19, -17, -15, -12.86, -12, -10.5, -9.1,
        ]) {
          const g = match();
          g.phase = "flight";
          const { eye, focus, fov } = cameraPose(
            view,
            g,
            z === -9.1 ? 0 : -1200,
            null,
            null,
            { root: { position: { z } } },
            null,
            bowling,
            aspect,
          );
          const tele = view === "End on";
          const cam = new PerspectiveCamera(
            tele
              ? fov * Math.max(1, 1.1 / aspect)
              : fov + Math.max(0, 1.4 - aspect) * 22,
            aspect,
            tele ? 75 : 0.045,
            480,
          );
          cam.position.copy(eye);
          cam.lookAt(focus);
          cam.updateMatrixWorld();
          for (const point of [
            [0.69, 0.04, z],
            [0.69, 2, z],
            [0, 1.97, 9],
            [0, 0.04, 8.84],
          ]) {
            const p = new Vector3(...point).project(cam);
            assert.ok(
              Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) < 1,
              JSON.stringify({ view, aspect, bowling, z, point, p }),
            );
          }
        }
  }
});
