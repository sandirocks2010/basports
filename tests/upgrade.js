import test from "node:test";
import assert from "node:assert/strict";
import {
  start,
  action,
  settle,
  tick,
  squad,
  pp,
  fieldError,
  preset,
  positions,
  ballAt,
  bowler,
  movement,
  planMs,
  runUpMs,
  arrival,
} from "../src/game.js";
import { advance, throwTimes, legMs } from "../src/running.js";
import { binding, bindings } from "../src/match-ui.js";
const match = (venue = 2) =>
  start({ overs: 20, level: 1, online: true, venue }, [squad(0), squad(2)], 0);
function settleBall(g, k) {
  g.res = {
    hit: true,
    r: k ? 0 : 1,
    extra: "",
    total: k ? 0 : 1,
    out: k ? "Caught" : "",
    legal: true,
  };
  g.d = { pace: 140 };
  settle(g, 100);
  tick(g, 9000);
}
test("The host enforces field limits on all grounds, hands and match phases", () => {
  for (let id = 0; id < 4; id++)
    for (let batter of [0, 4])
      for (let overs of [0, 7]) {
        const g = match(id);
        g.on = batter;
        g.balls = overs * 6;
        for (let key of ["Balanced", "Attack", "Defend"]) {
          let points = preset(g, key);
          assert.equal(fieldError(g, points), "");
          assert.equal(action(g, { k: "field", points }, 1, 0), false);
          assert.ok(action(g, { k: "field", points }, 1, 1));
          assert.deepEqual(g.fielders, points);
          points[0][0] = 500;
          assert.equal(action(g, { k: "field", points }, 1, 1), false);
          assert.notEqual(g.fielders[0][0], 500);
        }
      }
  const g = match();
  const invalid = [
    null,
    [],
    Array(6).fill([0, 0, 0]),
    Array(6).fill([NaN, 0, 40]),
    Array(6).fill(null),
  ];
  for (const points of invalid)
    assert.equal(action(g, { k: "field", points }, 1, 1), false);
  const form = (arr) => arr.map(([x, z]) => [-x, 0, z]);
  assert.match(
    fieldError(
      g,
      form([
        [10, 19],
        [15, 12],
        [22, 17],
        [-15, 0],
        [-7, 0],
        [-18, 9],
      ]),
    ),
    /popping/,
  );
  assert.match(
    fieldError(
      g,
      form([
        [10, 0],
        [18, 0],
        [24, 0],
        [7, -9],
        [7, -16],
        [7, -23],
      ]),
    ),
    /five fielders/,
  );
  assert.match(
    fieldError(
      g,
      form([
        [31, 0],
        [41, 0],
        [-33, 0],
        [-7, 19],
        [-14, 22],
        [15, 3],
      ]),
    ),
    /outside/,
  );
  assert.match(
    fieldError(
      g,
      form([
        [15, 0],
        [16, 0],
        [8, 0],
        [-7, 19],
        [-14, 22],
        [15, 6],
      ]),
    ),
    /metres/,
  );
});
test("Custom field lasts across deliveries, clears at over end and locks at meter", () => {
  let g = match(),
    points = preset(g, "Attack");
  assert.ok(action(g, { k: "field", points }, 0, 1));
  for (let i = 1; i <= 6; i++) {
    assert.deepEqual(g.fielders, points);
    action(g, { k: "go" }, 100, 1);
    assert.ok(
      !action(g, { k: "field", points: preset(g, "Balanced") }, 150, 1),
    );
    settleBall(g, false);
  }
  assert.equal(g.fieldPlan, null);
  assert.deepEqual(g.fielders, positions(g));
});
test("Custom top five opens, survives three dismissals and ends at four wickets", () => {
  const order = [4, 6, 3, 1, 0, 7, 8, 9];
  const g = start({ overs: 5, venue: 1 }, [squad(1, order), squad(2)]);
  assert.equal(g.off, 6);
  for (const id of [4, 3, 1, 0]) {
    assert.equal(g.on, id);
    settleBall(g, true);
  }
  assert.equal(g.phase, "break");
});
test("Pace controls change sign, preserve the origin and give a bounded progressive curve", () => {
  for (let type of [
    "Fast",
    "Inswing",
    "Outswing",
    "Conventional swing",
    "Yorker",
  ])
    for (let bend of [-1, -0.55, 0.55, 1]) {
      const turn = movement(bowler(match()), type, bend);
      assert.equal(Math.sign(turn), -Math.sign(bend));
      assert.ok(Math.abs(turn) <= 0.48);
      const d = { turn, line: 0, bounce: 4, spin: false, v: 35, vy: -4 };
      assert.deepEqual(ballAt(d, -9), [0.39, 2.18, -9]);
      assert.ok(Math.abs(ballAt(d, 4)[0] - turn) < 1e-6);
      assert.ok(Math.abs(ballAt(d, -2.5)[0] - 0.195) < 0.25 * Math.abs(turn));
    }
});
test("AI and human plans share a two second observation window and a stable pitch point", () => {
  for (const online of [false, true]) {
    const g = match();
    g.opts.online = online;
    if (online) action(g, { k: "go" }, 0, 1);
    action(g, { k: "go" }, 585, online ? 1 : 0);
    assert.equal(g.at, 585 + planMs + runUpMs(g.d.spin));
    assert.equal(planMs, 2000);
    const marker = ballAt(g.d, g.d.bounce);
    assert.equal(action(g, { k: "normal" }, 680, 0), false);
    assert.ok(action(g, { k: "move", x: 0.42, z: 0.05, aim: 0.03 }, 700, 0));
    assert.deepEqual(marker, ballAt(g.d, g.d.bounce));
    assert.ok(action(g, { k: "normal" }, g.at + arrival(g), 0));
  }
});
test("Only close, contested returns are eligible for direct hits", () => {
  for (let duration of [legMs() + 10, legMs() + 260])
    for (let distance of [16, 44])
      for (let active of [true, false]) {
        const g = {
          duration,
          res: { stop: [distance, 0, 9], pickup: 1, back: 1 },
          run: {
            time: 0,
            count: 0,
            fraction: 0,
            active,
            request: false,
            limit: 3,
          },
        };
        const time = 90 + (duration - 90) * throwTimes(g.res, true).release;
        advance(g, time + 0.5);
        assert.equal(
          g.run.direct,
          active && distance < 34 && duration === legMs() + 10,
        );
        advance(g, duration);
        assert.equal(g.run.count, +active);
      }
});
test("Optional shot keys reject duplicates and reserved controls, including on reload", () => {
  for (let key of "wasdrzxcv") assert.equal(binding({ key }), "");
  for (let key of "zxcv")
    assert.equal(
      binding({ key, shiftKey: true }),
      "Shift + " + key.toUpperCase(),
    );
  assert.deepEqual(bindings(["K", "K", "Shift + V", "V", "Shift + Space"]), [
    "K",
    "",
    "Shift + V",
    "",
    "",
  ]);
});
