import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { WebSocket } from "ws";
import { planMs, runUpMs } from "../src/bowling.js";
import { squad, arrival, preset } from "../src/game.js";
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
test(
  "Two room clients, toss, shot, matching score, pause, reconnect and finish both innings",
  { timeout: 70000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), "ba-test-")),
      port = 15000 + Math.floor(Math.random() * 30000),
      url = "http://127.0.0.1:" + port;
    const host = spawn(
      process.execPath,
      ["--require", "./tests/clock.cjs", "server.js"],
      {
        stdio: ["ignore", "pipe", "inherit", "ipc"],
        env: {
          ...process.env,
          PORT: String(port),
          HOST: "127.0.0.1",
          ORIGIN: url,
          DATA_DIR: dir,
          ADMIN_PASSWORD: "",
        },
      },
    );
    const clients = [];
    t.after(() => {
      clients.forEach((s) => s.terminate());
      host.kill();
      rmSync(dir, { recursive: true, force: true });
    });
    await once(host.stdout, "data");
    async function client(a) {
      const s = new WebSocket(url.replace("http", "ws") + "/live", {
        origin: url,
      });
      clients.push(s);
      const api = {
        send(packet) {
          s.send(JSON.stringify({ serial: api.state?.g?.serial, ...packet }));
        },
        s,
      };
      s.on("message", (bytes) => {
        const d = JSON.parse(bytes);
        if (d.key) api.key = d.key;
        else api.state = d;
      });
      await once(s, "open");
      api.send(a);
      return api;
    }
    async function until(ok) {
      for (let n = 0; n < 600; n++) {
        if (ok()) return;
        await wait(15);
      }
      assert.fail("Room state timed out");
    }
    const a = await client({ k: "create" });
    await until(() => a.state?.phase === "waiting");
    const code = a.state.code;
    assert.match(code, /^[A-Z0-9]{6}$/);
    const b = await client({ k: "join", code });
    let pair = [a, b];
    const phase = (name) =>
      until(() => pair.every((x) => x.state?.phase === name));
    await phase("xi");
    pair.forEach((p, i) =>
      p.send({ k: "xi", s: squad([9, 7][i], [0, 1, 2, 3, 4, 7, 10, 11]) }),
    );
    await phase("toss");
    pair[a.state.toss].send({ k: "toss", bowl: a.state.toss === 1 });
    await phase("match");
    assert.deepEqual(
      a.state.g.sides.map((s) => s.team),
      [9, 7],
    );
    const step = (name) =>
      until(() => pair.every((x) => x.state.g.phase === name));
    assert.ok(a.state.g.introAt);
    b.send({ k: "skipIntro" });
    await until(() => pair.every((x) => !x.state.g.introAt));
    const points = preset(b.state.g, "Attack");
    b.send({ k: "field", points });
    await until(() => pair.every((x) => x.state.g.fieldPlan));
    for (const p of pair) assert.deepEqual(p.state.g.fielders, points);
    b.send({ k: "bowler", i: 10 });
    await until(() => pair.every((p) => p.state.g.bw === 10));
    b.send({ k: "go" });
    await step("meter");
    await wait(585);
    b.send({ k: "go" });
    await step("flight");
    const g = a.state.g;
    assert.equal(g.d.spin, true);
    assert.equal(g.at, b.state.g.at);
    await wait(Math.max(0, g.at + arrival(g) - Date.now()));
    a.send({ k: "loft" });
    await step("result");
    assert.deepEqual(a.state.g, b.state.g);
    assert.ok(a.state.g.shot);
    a.send({ k: "pause" });
    await until(() => b.state.g.paused);
    b.s.close();
    await until(() => !a.state.online[1]);
    const c = await client({ k: "join", code, key: b.key });
    await until(() => c.state?.online?.[1]);
    assert.equal(c.state.side, 1);
    assert.equal(c.state.g.runs, a.state.g.runs);
    c.send({ k: "pause" });
    await until(() => !a.state.g.paused);
    pair = [a, c];
    let innings = 1;
    for (let i = 0; i < 100; i++) {
      host.send(8500);
      await until(() =>
        pair.every((p) => ["ready", "over", "break"].includes(p.state.g.phase)),
      );
      if (a.state.g.phase === "over") break;
      if (a.state.g.phase === "break") {
        innings++;
        a.send({ k: "next" });
        await step("ready");
      }
      let batter = pair[a.state.g.side],
        bowling = pair[1 - a.state.g.side];
      assert.deepEqual(a.state.g, c.state.g);
      bowling.send({ k: "target", x: 0.03, z: 2, p: 135 });
      bowling.send({ k: "go" });
      await step("meter");
      host.send(560);
      await wait(15);
      bowling.send({ k: "go" });
      await step("flight");
      host.send(
        Math.ceil(
          planMs +
            runUpMs(batter.state.g.d.spin) +
            arrival(batter.state.g) +
            700,
        ),
      );
      await step("play");
      host.send(6000);
      await step("result");
    }
    assert.equal(innings, 2);
    assert.equal(a.state.g.phase, "over");
    assert.deepEqual(a.state.g, c.state.g);
    assert.ok([-1, 0, 1].includes(a.state.g.winner));
  },
);
