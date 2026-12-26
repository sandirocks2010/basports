import test from "node:test";
import assert from "node:assert/strict";
import {
  action,
  arrival,
  deliver,
  resolve,
  settle,
  squad,
  start,
  tick,
} from "../src/game.js";
import {
  replayFrame,
  replayTime,
  replayMs,
  replayRate,
} from "../src/replay.js";
import { celebrationMs } from "../src/celebrations.js";
import { bindings, shotLabel } from "../src/match-ui.js";
import { advance } from "../src/running.js";

function delivery(kind, online = false) {
  const g = start({ overs: 5, venue: 2, level: 1, online }, [
    squad(0, [2, 5, 6, 0, 1, 8, 10, 11]),
    squad(2),
  ]);
  g.balls = 5;
  deliver(g, 0, 0);
  const v = 36,
    bounce = kind === "bowled" ? 7 : 4,
    tb = (bounce + 9) / v;
  Object.assign(g.d, {
    v,
    bounce,
    turn: 0,
    line: 0.08,
    vy: (4.905 * tb * tb - 2.14) / tb,
    e: 0.59,
  });
  g.aim = kind === "six" ? -0.9 : 0.9;
  g.shot =
    kind === "bowled"
      ? null
      : {
          type: kind === "six" ? "loft" : kind === "block" ? "block" : "ground",
          time: arrival(g) - (kind === "six" ? 45 : 0),
        };
  resolve(g, g.at + arrival(g) + (g.shot ? 0 : 180));
  return g;
}
test("Every shot displays its effective key, including an optional mapping or cleared default", () => {
  const keys = bindings(["J", "Shift + V", "J", "Z", "7"]);
  const plain = (i) => shotLabel(i, keys).replace(/<[^>]+>/g, "");
  assert.deepEqual(
    keys.map((_, i) => plain(i)),
    ["J – Drive", "Shift + V – Loft", "C – Ground", "Z – Block", "7 – Power"],
  );
  keys[0] = keys[4] = "";
  assert.equal(plain(0), "Space – Drive");
  assert.equal(plain(4), "Shift + Space – Power");
});
for (const kind of ["four", "six", "bowled"])
  test(
    kind +
      " replays the original delivery once after celebration, even after strike rotation",
    () => {
      const g = delivery(kind),
        batter = g.on;
      settle(g, 12000);
      assert.equal(
        g.res.out || g.res.r,
        kind === "four" ? 4 : kind === "six" ? 6 : "Bowled",
      );
      assert.notEqual(g.on, batter);
      const t = g.at + celebrationMs,
        saved = structuredClone(g);
      assert(replayTime(g, t - 1) < 0);
      assert.equal(replayTime(g, t), 0);
      assert.equal(replayMs, 3600);
      assert.equal(replayRate, 0.4);
      for (let ms = 0; ms <= replayMs; ms += 40) {
        const { view, progress } = replayFrame(g, ms);
        assert.equal(view.on, batter);
        assert.equal(view.bw, g.bw);
        assert.equal(view.off, g.res.whoOff);
        assert.equal(progress, ms / replayMs);
        if (view.phase === "play") assert.deepEqual(view.res.path, g.res.path);
        assert.equal(
          view.replayAngle,
          kind === "bowled" ? "wicket" : ms < 2000 ? "bat" : "rope",
        );
      }
      assert.deepEqual(g, saved);
      assert.equal(tick(g, t + replayMs - 1), false);
      assert.equal(tick(g, t + replayMs + 1), true);
      assert.equal(g.phase, "ready");
      assert.equal(g.replay, null);
      assert.equal(g.balls, 6);
      assert.equal(g.runs, saved.runs);
      assert.equal(g.w, saved.w);
    },
  );
test("Pausing a winning replay freezes time and skipping goes straight to the final result", () => {
  const g = delivery("six");
  g.target = 5;
  settle(g, 1000);
  const t = g.at + celebrationMs;
  g.paused = t + 640;
  assert.equal(replayTime(g, t + 23000), 640);
  assert.equal(action(g, { k: "skipReplay" }, t + 23000), false);
  g.at += 23000;
  g.paused = 0;
  assert.equal(replayTime(g, t + 23640), 640);
  assert(action(g, { k: "skipReplay" }, t + 23640));
  assert(tick(g, t + 23641));
  assert.equal(g.phase, "over");
  assert.equal(g.winner, 0);
  assert.equal(g.runs, 6);
});
test("In a room each player can skip independently without advancing the other", () => {
  const g = delivery("four", true);
  settle(g, 1000);
  const t = g.at + celebrationMs + 300;
  assert(action(g, { k: "skipReplay" }, t, 0));
  assert(!action(g, { k: "skipReplay" }, t, 0));
  assert(!tick(g, t + 100));
  assert.equal(replayTime(g, t + 100), 400);
  assert(action(g, { k: "skipReplay" }, t + 100, 1));
  assert(tick(g, t + 101));
  assert.equal(g.phase, "ready");
});
test("A normal dot does not add a replay delay", () => {
  const g = delivery("block");
  settle(g, 1000);
  assert.equal(g.replay, null);
  assert(tick(g, 2200));
  assert.equal(g.phase, "ready");
});
test("All wicket types qualify, including a catch at the rope", () => {
  for (const out of ["Caught", "Stumped", "Hit wicket", "LBW"]) {
    const g = delivery("block");
    Object.assign(g.res, { out, r: 0, total: 0, hit: out === "Caught" });
    g.run = null;
    settle(g, 10000);
    assert.equal(
      replayFrame(g, 3100).view.replayAngle,
      out === "Caught" ? "catch" : "wicket",
    );
  }
});
test("A run-out rewinds sprint decisions without altering the final position", () => {
  const g = delivery("block");
  assert(g.run);
  g.duration = 2540;
  action(g, { k: "run" }, g.at + 120);
  const before = structuredClone(g);
  action(g, { k: "sprint", v: true }, g.at + 1720);
  settle(g, 22000);
  assert.equal(g.res.out, "Run out");
  const saved = structuredClone(g);
  const { view, now } = replayFrame(g, 580);
  assert.equal(view.replayAngle, "run");
  assert(!view.run.sprint);
  advance(view, now);
  advance(before, now);
  assert.equal(view.run.fraction, before.run.fraction);
  assert(replayFrame(g, 3000).view.run.sprint);
  assert.deepEqual(g, saved);
});
