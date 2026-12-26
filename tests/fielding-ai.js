import test from "node:test";
import assert from "node:assert/strict";
import {
  start,
  squad,
  arrival,
  chase,
  action,
  resolve,
  deliver,
  settle,
  tick,
  field,
  player,
} from "../src/game.js";
import { advance, fieldSpeed } from "../src/running.js";
import { commentator } from "../src/commentary.js";
import { replayFrame } from "../src/replay.js";
import { lines } from "../src/calls.js";
import { existsSync } from "node:fs";
function shot(type, aim, error, call = true) {
  const g = start({ overs: 5, day: true, venue: 2, level: 1, online: true }, [
    squad(0),
    squad(2),
  ]);
  deliver(g, 0, 0);
  const v = 36,
    bounce = 4,
    tb = 13 / v;
  Object.assign(g.d, {
    v,
    bounce,
    turn: 0,
    line: 0.08,
    vy: (4.905 * tb * tb - 2.14) / tb,
    e: 0.59,
    ty: "Fast",
  });
  g.aim = aim;
  g.shot = { type, time: arrival(g) + error };
  resolve(g, g.at + arrival(g) + Math.max(0, error));
  if (g.run && call) action(g, { k: "run" }, g.at + 150, 0);
  return g;
}
test("One pursuer even for unreachable boundaries, with clean catches only on legal balls", () => {
  for (const [type, r] of [
    ["ground", 4],
    ["loft", 6],
  ]) {
    let g = shot(type, -2.3, 0);
    assert.equal(g.res.r, r);
    assert.equal(g.res.pursuit.rope, 61);
    assert(g.res.who >= 0);
    assert(!g.run);
    assert.deepEqual(g.res.stop, g.res.path.at(-1));
    assert(Math.hypot(g.res.stop[0], g.res.stop[2]) >= 61 - 1e-7);
  }
  const g = shot("ground", 0, 0);
  assert.equal(g.res.pursuit.role, "bowler");
  assert.equal(g.res.out, "Caught");
  g.free = true;
  const a = chase(g, g.res.path[0], 38, 0, 0.035, true);
  assert.equal(a.out, "");
});
test("Bowler targets the far wicket, keeper carries nearby edges and throws wider ones", () => {
  for (const [type, aim, error, role, kind, end] of [
    ["ground", -0.3, 70, "bowler", "direct", -1],
    ["block", -2.3, 0, "keeper", "carry", 1],
    ["block", -1.7, 0, "keeper", "direct", 1],
    ["ground", -2.3, 70, "field", "direct", 1],
  ]) {
    const g = shot(type, aim, error),
      s = field(g),
      a = g.res,
      missed = end === 1 ? g.off : g.on,
      safe = end === 1 ? g.on : g.off;
    assert.equal(a.pursuit.role, role);
    assert.equal(fieldSpeed(player(s, a.pursuit.id).field), a.chaseSpeed);
    const copy = structuredClone(g);
    tick(g, g.at + a.pursuit.collect + 0.001);
    assert.equal(g.run.plan.kind, kind);
    assert.equal(g.run.plan.end, end);
    assert(g.run.plan.release < g.duration);
    tick(g, g.at + g.duration + 1);
    settle(copy, g.at);
    assert.equal(a.out, "Run out");
    assert.equal(a.wicketEnd, end);
    assert.equal(g.stats[missed].out, a.out);
    assert(!g.stats[safe].out);
    assert.equal(g.fig[g.bw].w, 0);
    assert.deepEqual(g.stats, copy.stats);
    const snapshot = JSON.stringify(g),
      replay = replayFrame(g, 3600);
    advance(replay.view, replay.now);
    assert.deepEqual(replay.view.run.plan, g.run.plan);
    assert.equal(JSON.stringify(g), snapshot);
  }
});
test("No runner means keeper holds, ordinary fielders return to gloves", () => {
  for (const [t, a, e, kind] of [
    ["block", -2.3, 0, "hold"],
    ["ground", -1.3, 70, "return"],
  ]) {
    const g = shot(t, a, e, false);
    settle(g, 14000);
    assert.equal(g.run.plan.kind, kind);
    assert.equal(g.w, 0);
    assert.equal(g.runs, 0);
  }
});
test("A completed single swaps the vulnerable batter at either wicket", () => {
  for (const end of [1, -1]) {
    const g = shot("ground", -1.3, 115),
      p = g.res.pursuit;
    const dismissed = end === 1 ? g.on : g.off;
    g.res.stop = [10, 0, end * 10];
    p.collect = 4200;
    p.scale = 1050;
    g.duration = 6000;
    settle(g, 12500);
    assert.equal(g.res.r, 1);
    assert.equal(g.res.wicketEnd, end);
    assert.equal(g.stats[dismissed].out, "Run out");
  }
});
test("The Hindi and English banks rotate without changing play, duplicating events or narrating replays", () => {
  for (const lang of ["hi", "en"]) {
    const caller = commentator(),
      g = shot("ground", -2.3, 0);
    const sample = structuredClone(g);
    assert.equal(caller.read(g, g.at, lang), null);
    const start = caller.read(g, g.at + 150, lang);
    assert.equal(start, caller.read(g, g.at + 165, lang));
    assert.deepEqual(g, sample);
    settle(g, 9000);
    const ids = new Set();
    for (let i = 0; i < 3; i++) {
      g.serial++;
      const call = caller.read(g, 9010, lang);
      assert.equal(call.text, lines[lang][call.id]);
      assert(
        existsSync(
          new URL("../src/voice/" + lang + call.id + ".mp3", import.meta.url),
        ),
      );
      ids.add(call.id);
      assert.equal(caller.read(g, 12600, lang), null);
    }
    assert.equal(ids.size, 3);
    assert.equal(caller.read(g, 9020, ""), null);
  }
});
