import test from "node:test";
import assert from "node:assert/strict";
import { crossfadeLoop, crowdLevel } from "../src/crowd.js";

test("Crowd crossfade joins consecutive samples on both sides of the loop", () => {
  const rate = 8000,
    n = rate * 6,
    fade = Math.round(1.08 * rate);
  const channels = [1, -1].map((sign) =>
    Float32Array.from({ length: n }, (_, i) => (sign * i) / n),
  );
  const end = crossfadeLoop({
    numberOfChannels: 2,
    getChannelData: (i) => channels[i],
    length: n,
    sampleRate: rate,
  });
  assert.equal(Math.round(end * rate), n - fade);
  for (const [c, x] of channels.entries()) {
    assert.equal(x[0], x[n - fade]);
    assert.ok(Math.abs(x[0] - x[n - fade - 1]) < 2 / n);
    assert.ok(Math.abs(x[fade - 1] - x[fade]) < 2 / n);
    assert.ok(Math.abs(x[fade / 2] - (c ? -1 : 1) * Math.SQRT1_2) < 0.001);
  }
});
test("Crowd fades out for pause and hidden tabs, with a full-level preview in Settings", () => {
  for (const screen of ["play", "studio", "settings"]) {
    assert.equal(crowdLevel(screen, false), 1);
    assert.equal(crowdLevel(screen, true), 0);
  }
  assert.equal(crowdLevel("paused", false), 0);
  assert.ok(crowdLevel("home", false) < crowdLevel("play", false));
});
