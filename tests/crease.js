import test from "node:test";
import assert from "node:assert/strict";
import { Group } from "three";
import {
  start,
  squad,
  tick,
  arrival,
  resolve,
  ballAt,
  bowledImpactMs,
  playSpeed,
  settle,
} from "../src/game.js";
import {
  advance,
  finishRuns,
  runCommand,
  throwTimes,
  legMs,
} from "../src/running.js";
import { bowledBall, wicketPose } from "../src/crease.js";

function delivery(line = 0, turn = 0, spin = false) {
  const g = start({ overs: 5, level: 1, venue: 0 }, [squad(0), squad(1)], 1);
  g.phase = "flight";
  g.at = 4200;
  const v = spin ? 23 : 35,
    bounce = 7,
    tb = (bounce + 9) / v;
  g.d = {
    line,
    turn,
    spin,
    v,
    vy: (4.905 * tb * tb - 2.14) / tb,
    bounce,
    e: 0.55,
    ty: "Yorker",
    pace: 132,
  };
  return g;
}

test("AI leaves wide pace and turn on both sides once, with no ball charged", () => {
  for (const spin of [false, true])
    for (const s of [-1, 1]) {
      const g = delivery(s * 0.96, s * 0.34, spin);
      const who = g.on,
        bowler = g.bw;
      tick(g, g.at + 5);
      assert.ok(g.leaveWide);
      assert.equal(g.shot, null);
      assert.equal(g.x, 0);
      assert.equal(tick(g, g.at + 12), false);
      tick(g, g.at + arrival(g) + 400);
      assert.equal(g.res.extra, "Wide");
      assert.equal(g.res.timing, "Left alone");
      assert.equal(g.res.out, "");
      tick(g, g.at + g.duration + 1);
      assert.equal(g.runs, 1);
      assert.equal(g.extras, 1);
      assert.equal(g.balls, 0);
      assert.equal(g.fig[bowler].b, 0);
      assert.equal(g.fig[bowler].r, 1);
      assert.equal(g.stats[who].b, 0);
      tick(g, g.at + 4000);
      assert.equal(g.leaveWide, false);
    }
});
test("AI plays legal lines and respects no-ball priority, reach and online control", () => {
  for (const g of [delivery(0.5), delivery(0.9, -0.4), delivery(0)]) {
    tick(g, g.at + 10);
    assert.ok(g.shot && !g.leaveWide);
  }
  const g = delivery(1.2);
  g.x = 0.64;
  tick(g, g.at + 20);
  assert.ok(g.shot && !g.leaveWide);
  const high = delivery(1.9);
  Object.assign(high.d, { ty: "Full toss", bounce: 13, vy: 0.5 });
  tick(high, high.at + 1);
  assert.ok(!high.leaveWide);
  resolve(high, high.at + arrival(high));
  assert.equal(high.res.extra, "No ball");
  const human = delivery(1.4);
  human.opts.online = true;
  tick(human, human.at + 50);
  assert.ok(!human.leaveWide && !human.shot);
});
test("Shot, pickup and throw use 65% of original playback speed, leaving the delivery untouched", () => {
  for (const type of ["block", "ground", "loft"]) {
    const g = delivery(0.09);
    const before = arrival(g);
    g.shot = { time: before, type };
    g.aim = 0;
    resolve(g, g.at + before);
    const a = g.res;
    assert.ok(a.hit);
    if (type === "block") assert.ok(g.run);
    if (type === "loft") assert.ok([4, 6].includes(a.r));
    const prev = Math.max(
      g.run ? 1470 : 920,
      Math.min(5200, (a.pickup + (g.run ? a.back : 0)) * 680),
    );
    assert.equal(playSpeed, 0.65);
    for (const part of Object.values(throwTimes(a, !!g.run)).concat(1)) {
      assert.ok(
        Math.abs((prev * part) / ((g.duration - 90) * part) - 0.65) < 1e-9,
      );
    }
    assert.equal(arrival(g), before);
  }
});

function race(duration = 2 * legMs() - 80, dist = 43, sprint = false) {
  return {
    duration,
    res: { stop: [dist, 0, 9], pickup: 1.6, back: 1.2, total: 0, out: "" },
    run: {
      time: 0,
      active: false,
      request: true,
      fraction: 0,
      count: 0,
      sprint,
      limit: 3,
    },
  };
}
test("A grounded dive saves a close run, but the quicker throw still wins", () => {
  for (const [ms, sprint, safe] of [
    [2 * legMs() - 80, false, true],
    [2 * legMs() - 370, false, false],
    [2 * legMs(6, true) - 80, true, true],
    [2 * legMs(6, true) - 370, true, false],
  ]) {
    for (const distance of [20, 45]) {
      const g = race(ms, distance, sprint),
        copy = structuredClone(g);
      for (let t = 0; t < ms; t += 7) advance(g, t);
      finishRuns(g);
      finishRuns(copy);
      for (const a of [g, copy]) {
        assert.equal(a.run.direct, distance === 20);
        assert.equal(a.run.dive.leg, 1);
        assert.equal(a.run.dive.safeAt <= ms, safe);
        assert.equal(a.res.out, safe ? "" : "Run out");
        assert.equal(a.res.r, safe ? 2 : 1);
      }
      assert.ok(Math.abs(g.run.dive.takeoff - copy.run.dive.takeoff) < 1e-6);
    }
  }
});
test("No speculative dives on easy, hopeless or absent returns, including runs stopped early", () => {
  for (const ms of [1950, 2450, 3420]) {
    const g = race(ms);
    finishRuns(g);
    assert.equal(g.run.dive, undefined);
  }
  const early = race();
  runCommand(early, { k: "run" }, 900);
  finishRuns(early);
  assert.ok(!early.run.dive && early.res.r === 1);
  const noThrow = race();
  delete noThrow.res.stop;
  finishRuns(noThrow);
  assert.ok(!noThrow.run.dive);
  const delayed = race();
  delayed.run.request = false;
  runCommand(delayed, { k: "run" }, delayed.duration - legMs() + 80);
  finishRuns(delayed);
  assert.equal(delayed.run.dive.leg, 0);
  assert.equal(delayed.res.r, 1);
  const faster = race();
  runCommand(faster, { k: "sprint", v: true }, 0);
  finishRuns(faster);
  assert.ok(!faster.run.dive);
  const final = race(3 * legMs() - 80);
  finishRuns(final);
  assert.equal(final.run.dive.leg, 2);
  assert.equal(final.res.r, 3);
});
test("Stumps react at the actual impact point, bounce independently and reset", () => {
  const wicket = new Group();
  const { posts, bails } = (wicket.userData = {
    posts: [new Group(), new Group(), new Group()],
    bails: [new Group(), new Group()],
  });
  for (const [i, x] of [-0.105, 0, 0.105].entries()) {
    const g = delivery(x);
    g.d.line = 0.39 + ((x - 0.39) * (g.d.bounce + 9)) / 19.06;
    g.x = 0.55;
    resolve(g, g.at + arrival(g) + 145);
    assert.equal(g.res.out, "Bowled");
    const hit = bowledImpactMs;
    assert.deepEqual(bowledBall(g, hit).toArray(), ballAt(g.d, 10.06));
    assert.ok(
      bowledBall(g, hit - 1).z < 10.06 && bowledBall(g, hit + 1).z > 10.06,
    );
    wicketPose(wicket, g, hit - 1);
    assert.equal(bails[0].position.y, 0.746);
    wicketPose(wicket, g, hit + 180);
    assert.ok(posts[i].rotation.x > 0.6);
    assert.ok(
      bails[1].position.y > bails[0].position.y && bails[0].position.y > 0.746,
    );
    wicketPose(wicket, g, hit + 180);
    settle(g, g.at + g.duration);
    wicketPose(wicket, g, 0);
    assert.ok(
      posts[i].rotation.x > 1.4 && bails.every((o) => o.position.y < 0.05),
    );
    wicketPose(wicket, { phase: "ready" }, 0);
    assert.ok(
      posts.every((o) => o.rotation.x === 0) &&
        bails.every((o) => o.position.y === 0.746),
    );
  }
});
