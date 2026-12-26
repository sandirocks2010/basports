import test from "node:test";
import assert from "node:assert/strict";
import {
  action,
  tick,
  teams,
  squad,
  valid,
  windowMs,
  arrival,
  start,
  rules,
  choices,
  field,
} from "../src/game.js";
const game = (overs = 5, first = 0) =>
  start({ overs, venue: 0, level: 1 }, [squad(0), squad(1)], first);
test("Default squads and invalid selections", () => {
  assert.equal(teams.length, 10);
  for (let t = 0; t < teams.length; t++) {
    const s = squad(t);
    assert.equal(valid(s), "");
    s.xi[1] = s.xi[0];
    assert.ok(valid(s));
  }
});
test("Timing tightens across overs", () => {
  let g = game(),
    first = windowMs(g);
  g.balls = 5;
  assert.ok(windowMs(g) < first);
  g.balls = 6;
  assert.ok(windowMs(g) < first);
});
test("Both innings, chase, quota and scoring invariants", () => {
  for (let overs of [5, 10, 20])
    for (let first of [0, 1])
      for (let n = 0; n < 7; n++) {
        let g = game(overs, first),
          clock = 100,
          guard = 0;
        while (g.phase !== "over") {
          assert.ok(guard++ < 600);
          clock = Math.max(clock + 20000, g.at + 9000);
          if (g.phase === "break") {
            assert.equal(g.target, g.runs + 1);
            assert.ok(action(g, { k: "next" }, clock));
            continue;
          }
          assert.equal(g.phase, "ready");
          if (g.side === 1 && g.balls % 6 === 0) {
            const available = choices(g);
            assert.ok(available.length);
            const i = available[guard % available.length];
            assert.ok(action(g, { k: "bowler", i }, clock));
            assert.equal(g.bw, i);
          }
          assert.ok(action(g, { k: "go" }, clock));
          if (g.side === 1) {
            assert.equal(g.phase, "meter");
            assert.ok(action(g, { k: "go" }, clock + 580));
            tick(g, g.at + 1);
          } else {
            assert.ok(action(g, { k: "normal" }, g.at + arrival(g)));
            assert.equal(action(g, { k: "power" }, g.at + arrival(g)), false);
          }
          assert.equal(g.phase, "flight");
          tick(g, g.at + arrival(g) + 600);
          assert.equal(g.phase, "play");
          // A pickup locks the return target and can extend the live play clock.
          if (g.run && g.res.pursuit && !g.run.plan)
            tick(g, g.at + g.res.pursuit.collect + 0.01);
          tick(g, g.at + g.duration + 1);
          assert.equal(g.phase, "result");
          assert.equal(
            Object.values(g.stats).reduce((r, p) => r + p.r, 0) + g.extras,
            g.runs,
          );
          assert.ok(g.fig[g.bw].b <= 6 * Math.ceil(overs / 3));
          assert.ok(field(g).attack.includes(g.bw));
          tick(g, g.at + 8500);
        }
        assert.ok(g.w <= rules.wickets && g.first.w <= rules.wickets);
        assert.equal(g.side, 1 - first);
        assert.equal(
          g.winner,
          g.runs >= g.target ? g.side : g.runs === g.target - 1 ? -1 : first,
        );
      }
});
test("Wides and no balls preserve legal count and free hit", () => {
  let g = game(5, 1);
  for (let type of ["No ball", "Wide"]) {
    action(g, { k: "go" }, 0);
    action(g, { k: "go" }, 585);
    Object.assign(g.d, {
      ty: "Full toss",
      v: 40,
      line: type === "Wide" ? 2 : 0,
      turn: 0,
      bounce: 15,
      vy: type === "Wide" ? -1.6 : 0,
    });
    g.shot = { type: "block", time: -5000 };
    tick(g, g.at + arrival(g) + 600);
    tick(g, 11000);
    assert.equal(g.res.extra, type);
    assert.equal(g.balls, 0);
    assert.ok(g.free);
    tick(g, 14000);
  }
});
import { settle } from "../src/game.js";
test("Strike rotation, wicket on over end and extras", () => {
  for (let r = 0; r <= 3; r++)
    for (let end of [true, false]) {
      const g = game();
      g.balls = end ? 5 : 0;
      g.d = { pace: 125 };
      g.res = { r, total: r, legal: true, hit: true, extra: "" };
      settle(g, 100);
      assert.equal(g.on, (r % 2) ^ Number(end));
    }
  const g = game();
  g.balls = 5;
  g.d = { pace: 130 };
  g.res = { r: 0, total: 0, legal: true, hit: false, out: "Bowled", extra: "" };
  settle(g, 100);
  assert.equal(g.on, 1);
  assert.equal(g.off, 2);
});
test("Calling, stopping, sprinting and run out", () => {
  for (const [duration, sprint, r, out] of [
    [3130, true, 1, ""],
    [3130, false, 0, "Run out"],
    [4000, false, 1, ""],
  ]) {
    const g = game();
    Object.assign(g, {
      phase: "play",
      duration,
      d: { pace: 124 },
      run: { time: 0, count: 0, limit: 3, fraction: 0 },
      res: { r: 0, total: 0, out: "", hit: true, legal: true, extra: "" },
    });
    action(g, { k: "run" }, 10);
    action(g, { k: "sprint", v: sprint }, 15);
    action(g, { k: "run" }, 510);
    tick(g, duration + 1);
    assert.equal(g.runs, r);
    assert.equal(g.res.out, out);
  }
});
import { ballAt, chase, resolve, types, player } from "../src/game.js";
test("Ballistics use impact point, rebound and first ground contact for boundaries", () => {
  const g = game();
  action(g, { k: "go" }, 100);
  g.d.bounce = 5;
  g.d.v = 36;
  const t = 14 / 36;
  g.d.vy = (4.905 * t * t - 2.14) / t;
  assert.ok(Math.abs(ballAt(g.d, 5)[1] - 0.04) < 0.0001);
  assert.ok(ballAt(g.d, 6)[1] > 0.04);
  g.fielders = [];
  assert.equal(chase(g, [0, 0.6, 8], 45, 0, 0.68, true).r, 6);
  assert.equal(chase(g, [0, 0.6, 8], 42, 0, 0.12, true).r, 4);
  g.fielders = [[0, 0, 1]];
  assert.equal(chase(g, [0, 0.6, 8], 22, 0, 0.15, true).out, "Caught");
});
test("Bowled, pad in line, stumping and free hit protection", () => {
  for (const [x, z, free, out] of [
    [0, 0, false, "Bowled"],
    [0.17, 0, false, "LBW"],
    [0, 1, false, "Stumped"],
    [0, 0, true, ""],
  ]) {
    const g = game();
    action(g, { k: "go" }, 0);
    const time = 17 / 36;
    Object.assign(g.d, {
      v: 36,
      bounce: 8,
      line: z ? 0.32 : 0,
      turn: 0,
      vy: (4.905 * time * time - 2.14) / time,
      ty: "Fast",
      e: 0.53,
    });
    Object.assign(g, {
      x,
      z,
      free,
      shot: z ? { type: "ground", time: 0 } : null,
    });
    resolve(g, 2600);
    assert.equal(g.res.out, out);
  }
});
test("Squad roles, spin and swing options and online role boundaries", () => {
  const s = squad(1, [0, 1, 2, 3, 4, 7, 10, 11]);
  assert.equal(valid(s), "");
  assert.ok(types(player(s, 10)).includes("Leg spin"));
  assert.ok(types(player(s, 7)).includes("Inswing"));
  const g = game();
  g.opts.online = true;
  assert.equal(action(g, { k: "go" }, 10, 0), false);
  assert.equal(action(g, { k: "target", x: 0, z: 1, p: 130 }, 10, 0), false);
  assert.equal(action(g, { k: "go" }, 10, 1), true);
  assert.equal(action(g, { k: "normal" }, 30, 1), false);
});

import { pool } from "../src/roster.js";
import { isJerseyWave } from "../src/celebrations.js";
test("All 12 shirt labels and numbers match the draft", () => {
  assert.deepEqual(
    pool.map((p) => p.jersey + " " + p.num),
    [
      "KOHLI 18",
      "DHONI 7",
      "SHARMA 45",
      "GAYLE 333",
      "GANGULY 99",
      "WARNER 31",
      "SURYAVANSHI 9",
      "BUMRAH 93",
      "CUMMINS 30",
      "LEE 58",
      "NARINE 74",
      "SINGH 3",
    ],
  );
});
test("Ganguly wave uses the scorer even after strike rotation", () => {
  const g = game();
  g.on = 0;
  g.res = { whoBat: 4, hit: true, r: 4 };
  assert.ok(isJerseyWave(g));
  g.res.r = 6;
  assert.ok(isJerseyWave(g));
  g.res.r = 1;
  assert.equal(isJerseyWave(g), false);
  g.target = 15;
  g.runs = 15;
  assert.ok(isJerseyWave(g));
  g.res.whoBat = 0;
  g.on = 4;
  assert.equal(isJerseyWave(g), false);
  g.res.whoBat = 4;
  g.res.out = "Run out";
  assert.equal(isJerseyWave(g), false);
});

import {
  isSalute,
  isBumrahWicket,
  bowlerCelebration,
  wicketAnimation,
  celebration,
  celebrations,
  resultCue,
  celebrationMs,
} from "../src/celebrations.js";
test("Kohli celebrates the shot recorded at contact, including a century by running", () => {
  const g = game();
  g.res = { whoBat: 0, hit: true, r: 4 };
  g.on = 1;
  assert.ok(isSalute(g));
  assert.equal(isJerseyWave(g), false);
  g.res.r = 6;
  assert.ok(isSalute(g));
  g.res.r = 2;
  assert.equal(isSalute(g), false);
  g.stats[0].r = 100;
  assert.ok(isSalute(g));
  g.stats[0].r = 102;
  assert.equal(isSalute(g), false);
  g.target = 10;
  g.runs = 10;
  assert.ok(isSalute(g));
  g.res.out = "Run out";
  assert.equal(isSalute(g), false);
});
test("Match-winning fours, sixes and wickets retain their own music cue", () => {
  for (const [r, out, cue] of [
    [4, "", "four"],
    [6, "", "six"],
    [0, "Bowled", "wicket"],
  ]) {
    const g = game();
    Object.assign(g, {
      res: { r, out, whoBat: 0, hit: !out },
      phase: "result",
      at: 300,
      target: 4,
      runs: r,
      w: out ? rules.wickets : 0,
    });
    assert.equal(celebration(g), celebrations.MATCH_WIN_CELEBRATION);
    assert.equal(resultCue(g), cue);
    tick(g, 300 + celebrationMs - 1);
    assert.equal(g.phase, "result");
    tick(g, 300 + celebrationMs + 1);
    assert.equal(g.phase, "over");
  }
  const g = game();
  g.res = { r: 1 };
  assert.equal(resultCue(g), undefined);
});

import { isDhoni } from "../src/celebrations.js";
test("Dhoni's bat raise follows scoring hits, including a winning single", () => {
  const g = game();
  g.on = 0;
  g.res = { whoBat: 1, hit: true, r: 4 };
  assert.ok(isDhoni(g));
  assert.equal(isSalute(g) || isJerseyWave(g), false);
  g.res.r = 6;
  assert.ok(isDhoni(g));
  g.res.hit = false;
  assert.equal(isDhoni(g), false);
  g.res.hit = true;
  g.res.r = 1;
  assert.equal(isDhoni(g), false);
  g.runs = g.target = 9;
  assert.ok(isDhoni(g));
  g.res.out = "Run out";
  assert.equal(isDhoni(g), false);
  g.res.out = "";
  g.res.r = 4;
  g.balls = 30;
  g.target = 22;
  assert.equal(isDhoni(g), false);
  g.res.whoBat = 0;
  g.target = 0;
  g.on = 1;
  assert.equal(isDhoni(g), false);
});

function scoreDelivery(g, r = 0, out = "") {
  assert.equal(g.phase, "ready");
  g.d = { pace: 130 };
  g.res = { r, total: r, legal: true, hit: !out, out, extra: "", whoBat: g.on };
  settle(g, 100);
  tick(g, 10000);
}

test("The fifth batter enters at three down and the fourth wicket ends each innings", () => {
  for (const online of [false, true]) {
    const g = game();
    g.opts.online = online;
    for (const side of [0, 1]) {
      assert.equal(g.side, side);
      assert.equal(g.w, 0);
      if (side === 0) scoreDelivery(g, 4);
      scoreDelivery(g, 0, "Bowled");
      scoreDelivery(g, 0, "Caught");
      scoreDelivery(g, 0, "Run out");
      assert.equal(g.w, 3);
      assert.equal(g.phase, "ready");
      assert.equal(g.off, g.sides[side].xi[4]);
      assert.notEqual(g.on, g.off);
      scoreDelivery(g, 0, "Bowled");
      assert.equal(g.w, 4);
      assert.equal(g.phase, side === 0 ? "break" : "over");
      if (side === 0) {
        assert.equal(g.target, 5);
        assert.ok(action(g, { k: "next" }, 11000));
      }
    }
    assert.equal(g.winner, 0);
  }
});

test("The over limit still applies and the last pair can win a chase", () => {
  const g = game();
  g.balls = 29;
  scoreDelivery(g, 2);
  assert.equal(g.phase, "break");
  assert.equal(g.target, 3);
  assert.ok(action(g, { k: "next" }, 11000));
  for (let i = 0; i < 3; i++) scoreDelivery(g, 0, "Bowled");
  assert.equal(g.on, g.sides[1].xi[4]);
  scoreDelivery(g, 2);
  assert.equal(g.phase, "ready");
  scoreDelivery(g, 1);
  assert.equal(g.phase, "over");
  assert.equal(g.winner, 1);
  assert.equal(rules.wickets - g.w, 1);
});

import { teamOrder } from "../src/roster.js";
test("Ten teams use the requested order, preserve save IDs and support all 90 matchups", () => {
  assert.deepEqual(
    teamOrder.map((i) => teams[i].code),
    ["KKR", "MI", "CSK", "RCB", "RR", "SRH", "DC", "PBKS", "LSG", "GT"],
  );
  assert.deepEqual(
    teams.slice(0, 4).map((t) => t.code),
    ["RCB", "KKR", "MI", "CSK"],
  );
  for (const i of teamOrder) {
    for (const part of ["color", "shoulder", "pants", "trim", "helmet", "ink"])
      assert.match(teams[i][part], /^#[a-f0-9]{6}$/i);
    for (const j of teamOrder) {
      if (i === j) continue;
      const g = start({ overs: 5, venue: 0, level: 1 }, [squad(i), squad(j)]);
      assert.equal(field(g).team, j);
      for (let w = 0; w < 4; w++) scoreDelivery(g, 0, "Bowled");
      assert.equal(g.phase, "break");
      assert.ok(action(g, { k: "next" }, 11000));
      assert.equal(field(g).team, i);
      scoreDelivery(g, 1);
      assert.equal(g.winner, 1);
    }
  }
});

test("Only wickets credited to Bumrah use his celebration, including over-ending wickets", () => {
  for (const out of [
    "Bowled",
    "Caught",
    "LBW",
    "Stumped",
    "Hit wicket",
    "Run out",
    "",
  ]) {
    const g = game();
    g.bw = 7;
    g.balls = 5;
    g.d = { pace: 140 };
    g.res = {
      out,
      r: 0,
      total: 0,
      hit: out === "Caught",
      legal: true,
      extra: "",
      whoBat: g.on,
      whoOff: g.off,
    };
    assert.equal(isBumrahWicket(g), false);
    settle(g, 200);
    assert.equal(isBumrahWicket(g), g.fig[7].w === 1);
    assert.equal(isBumrahWicket(g), !!out && out !== "Run out");
    g.bw = 8;
    assert.equal(isBumrahWicket(g), false);
  }
});

test("The default pump follows wicket credit, with signature priority even at match point", () => {
  assert.equal(bowlerCelebration({ role: "BWL", jersey: "NEW" }), "pump");
  assert.equal(bowlerCelebration({ role: "BAT", jersey: "KOHLI" }), null);
  for (const id of [7, 8, 9, 10, 11])
    for (const out of [
      "Caught",
      "Bowled",
      "Stumped",
      "LBW",
      "Hit wicket",
      "Run out",
      "",
    ]) {
      const g = start({ overs: 1, venue: 0, level: 1 }, [
        squad(0),
        squad(1, [
          0,
          1,
          2,
          3,
          4,
          id,
          ...[7, 8, 9].filter((k) => k !== id).slice(0, 2),
        ]),
      ]);
      g.bw = id;
      g.balls = 5;
      g.target = 10;
      g.d = { pace: 125 };
      g.res = {
        out,
        r: 0,
        total: 0,
        legal: true,
        extra: "",
        hit: out === "Caught",
        whoBat: g.on,
        whoOff: g.off,
      };
      assert.equal(wicketAnimation(g), null);
      settle(g, 1000);
      assert.equal(celebration(g), celebrations.MATCH_WIN_CELEBRATION);
      assert.equal(
        wicketAnimation(g),
        g.fig[id].w ? (id === 7 ? "bumrah" : "pump") : null,
      );
      if (out) {
        assert.equal(resultCue(g), "wicket");
        tick(g, 1000 + celebrationMs - 1);
        assert.equal(g.phase, "result");
        tick(g, 1000 + celebrationMs + 1);
        assert.equal(wicketAnimation(g), null);
      }
    }
});
