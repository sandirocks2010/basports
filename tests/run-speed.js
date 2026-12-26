import test from "node:test";
import assert from "node:assert/strict";
import {
  start,
  squad,
  field,
  player,
  chase,
  resolve,
  arrival,
} from "../src/game.js";
import {
  advance,
  fieldSpeed,
  runCommand,
  legMs,
  runLength,
  byeProgress,
} from "../src/running.js";
const makeGame = () =>
  start({ overs: 5, level: 1, venue: 0 }, [squad(0), squad(1)], 1);
function race(speed, sprint = false) {
  return {
    duration: 12000,
    res: { chaseSpeed: speed, total: 0 },
    run: {
      time: 0,
      count: 0,
      limit: 3,
      active: true,
      request: true,
      sprint,
      fraction: 0,
    },
  };
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + " vs " + b);
test("The actual collecting fielder sets both runners' speed, including on a sprint", () => {
  const g = makeGame(),
    s = field(g),
    ids = s.xi.filter((i) => i !== g.bw && i !== s.keeper);
  for (const [index, id] of ids.entries()) {
    g.fielders = ids.map((_, j) => (j === index ? [0, 0, 7.3] : [48, 0, -26]));
    const res = chase(g, [0, 0.6, 8], 22, 0, 0.15, true);
    assert.equal(res.who, index);
    const speed = 4.5 + 0.019 * player(s, id).field;
    near(res.chaseSpeed, speed);
    for (const sprint of [true, false]) {
      const state = race(res.chaseSpeed, sprint);
      advance(state, 500);
      const from = state.run.fraction;
      advance(state, 1500);
      near(runLength * (state.run.fraction - from), speed);
      assert.equal(state.run.count, 0);
      advance(state, legMs(speed, sprint));
      assert.equal(state.run.count, 1);
      advance(state, legMs(speed, sprint) * 2);
      assert.equal(state.run.count, 2);
    }
  }
});
test("Sprint helps at starts and turns without speed jumps or extra runs", () => {
  const speed = fieldSpeed(88);
  const stepped = race(speed),
    direct = race(speed);
  let last = 0;
  for (let t = 0; t < 7800; t += 10) {
    advance(stepped, t);
    const { count, fraction } = stepped.run;
    const distance = (count + fraction) * runLength;
    assert.ok(
      distance >= last - 1e-8 && distance - last <= speed * 0.01 + 1e-8,
    );
    last = distance;
    if (t % 130 === 0) {
      for (const state of [stepped, direct])
        runCommand(state, { k: "sprint", v: t % 260 === 0 }, t);
      near(stepped.run.fraction, direct.run.fraction);
      near(stepped.run.fraction, fraction);
    }
  }
  assert.equal(stepped.run.count, 2);
  assert.ok(legMs(speed, true) < legMs(speed));
  near(byeProgress(legMs()), 1);
  near((byeProgress(1500) - byeProgress(500)) * runLength, 6);
});
test("AI budgets the same crossing time as the player across shots", () => {
  let live = 0;
  for (let k = -12; k <= 12; k++) {
    const g = makeGame();
    g.phase = "flight";
    g.at = 0;
    g.aim = k * 0.15;
    g.d = {
      ty: "Fast",
      line: 0,
      turn: 0,
      v: 36,
      vy: -2.9,
      bounce: 5,
      e: 0.62,
      spin: false,
    };
    g.shot = { type: "ground", time: arrival(g) };
    resolve(g, g.shot.time);
    if (!g.run) continue;
    live++;
    const one = legMs(g.res.chaseSpeed);
    const possible = Math.max(0, Math.floor((g.duration - 140) / one));
    assert.ok(g.run.limit >= possible && g.run.limit * one < g.duration + 240);
    assert.ok(g.run.limit <= 2);
  }
  assert.ok(live > 0);
});
