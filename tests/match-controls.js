import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildSync } from "esbuild";
import { fileURLToPath } from "node:url";
import { celebrationMs } from "../src/celebrations.js";
import {
  start,
  squad,
  deliver,
  arrival,
  resolve,
  settle,
} from "../src/game.js";

// Exercise the real client dispatch and HUD with a deterministic clock. Replace
// graphics and audio I/O only. The scene gets the same draw parameters as in play.
function harness() {
  const src = fileURLToPath(new URL("../src/", import.meta.url));
  let contents = readFileSync(src + "client.js", "utf8")
    .replace(
      /import \{ world \} from "\.\/scene.js";/,
      "const world=()=>({draw(...args){fixture.draw=args}});",
    )
    .replace(
      /import [^\n]+ from "\.\/audio.js";/,
      "const sound=()=>{},enable=sound,volumes=sound,stopMusic=sound,audioScene=sound,speak=c=>fixture.calls.push(c),stopVoice=sound;",
    );
  contents += "\nfixture.open=game=>{g=game;launch()};fixture.loop=loop;";
  const js = buildSync({
    stdin: { contents, resolveDir: src },
    write: false,
    bundle: true,
    format: "iife",
    loader: { ".svg": "text", ".webp": "dataurl" },
  }).outputFiles[0].text;
  const main = { innerHTML: "" },
    listeners = {},
    store = {},
    fixture = { clock: 10000, main, calls: [], store };
  const doc = {
    querySelector(s) {
      if (s === "main") return main;
      if (s === "canvas") return {};
      if (
        s.startsWith("#") &&
        main.innerHTML.includes('id="' + s.slice(1) + '"')
      )
        return { style: {}, setAttribute() {} };
      return null;
    },
  };
  const scope = {
    document: doc,
    fixture,
    matchMedia: (q) => ({ matches: q.includes("fine") }),
    innerWidth: 1200,
    localStorage: {
      getItem: (k) => store[k] ?? null,
      setItem: (k, v) => (store[k] = v),
    },
    addEventListener: (k, v) => (listeners[k] = v),
    Date: { now: () => fixture.clock },
    setTimeout: () => 0,
    requestAnimationFrame: () => {},
  };
  new Function(...Object.keys(scope), js)(...Object.values(scope));
  fixture.click = (id) => {
    assert(
      main.innerHTML.includes('data-do="' + id + '"'),
      "Missing control " + id,
    );
    main.onclick({
      target: { closest: () => ({ dataset: { do: id }, blur() {} }) },
    });
  };
  fixture.key = (key) =>
    listeners.keydown({
      key,
      target: { tagName: "BODY" },
      preventDefault() {},
    });
  return fixture;
}
test("Match Settings edits labels, preserves time, and returns to batting or bowling", () => {
  const ui = harness();
  for (const side of [0, 1]) {
    const g = start(
      { overs: 5, level: 1, venue: 2 },
      [squad(0), squad(2)],
      side,
    );
    ui.open(g);
    ui.click("go");
    const phase = g.phase,
      at = g.at;
    ui.click("matchSettings");
    assert.equal(g.paused, ui.clock);
    ui.clock += 4500;
    ui.click("matchCamera:3");
    ui.click("keyboard");
    ui.click("assign:0");
    ui.key("j");
    ui.click("keyDone");
    ui.click("resumeMatch");
    assert.equal(g.at, at + 4500);
    assert.equal(g.phase, phase);
    assert(!g.paused);
    ui.loop(600);
    assert.equal(ui.draw[3], "Side");
    if (!side) assert.match(ui.main.innerHTML, /J<\/b>.*Drive/);
  }
});
test("Match Settings freezes the replay, Skip restores the user camera, and Auto replay can be disabled", () => {
  const ui = harness();
  for (const auto of [true, false]) {
    const g = start({ overs: 5, level: 1, venue: 2 }, [squad(0), squad(2)]);
    deliver(g, 0, 0);
    const v = 36,
      bounce = 7,
      tb = 16 / v;
    Object.assign(g.d, {
      v,
      bounce,
      turn: 0,
      line: 0.08,
      vy: (4.905 * tb * tb - 2.14) / tb,
      e: 0.59,
    });
    resolve(g, g.at + arrival(g) + 160);
    settle(g, ui.clock);
    assert.equal(g.res.out, "Bowled");
    ui.open(g);
    ui.click("matchSettings");
    ui.click("matchCamera:2");
    ui.click("replays:" + Number(auto));
    ui.click("resumeMatch");
    ui.clock += celebrationMs + 600;
    ui.loop(100);
    if (auto) {
      assert.equal(ui.draw[1].replayAngle, "wicket");
      const t = ui.draw[2];
      ui.click("matchSettings");
      ui.clock += 10000;
      ui.click("resumeMatch");
      ui.loop(101);
      assert.equal(ui.draw[2], t);
      ui.click("skipReplay");
    }
    ui.clock += 20;
    ui.loop(120);
    assert.equal(g.phase, "ready");
    assert.equal(ui.draw[3], "Bowler");
    assert.equal(g.w, 1);
  }
});

test("Match commentary language, captions only, and Off persist across deliveries", () => {
  const ui = harness(),
    g = start({ overs: 5, level: 1, venue: 2 }, [squad(0), squad(2)]);
  ui.open(g);
  ui.click("matchSettings");
  ui.click("language:2");
  ui.click("resumeMatch");
  assert.equal(JSON.parse(ui.store["b8.prefs"]).language, "hi");
  ui.click("go");
  ui.clock = g.at - 1550;
  ui.loop(1);
  ui.loop(2);
  assert.equal(ui.calls.length, 1);
  assert.match(ui.calls[0].text, /[\u0900-\u097F]/);
  ui.click("matchSettings");
  ui.click("voice:0");
  ui.click("language:1");
  ui.click("resumeMatch");
  ui.loop(3);
  assert.equal(ui.calls.length, 1);
  assert.equal(JSON.parse(ui.store["b8.prefs"]).voice, false);
  ui.click("matchSettings");
  ui.click("language:0");
  assert.equal(JSON.parse(ui.store["b8.prefs"]).language, "");
});
