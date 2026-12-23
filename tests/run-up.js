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
test("Only the Bowler lens tightens during the final approach, for either style and team", () => {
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
        assert.equal(start, lens(-700, -12));
        const mid = lens(-350, -10.5),
          release = lens(0, -9.1);
        if (view === "Bowler") {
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
