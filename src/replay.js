import { celebrationMs } from "./celebrations.js";
import { clamp } from "./common.js";

export const replayMs = 3600;
export const replayRate = 0.4;

// Reuse the resolved path and delivery. The run clock also needs the state at
// each input change because the last sprint/turn alone cannot rewind a run.
export function recordRun(g) {
  const log = (g.runLog ??= []);
  if (log.at(-1)?.time === g.run.time) log.pop();
  log.push({ ...g.run });
  const cutoff = g.duration - replayMs * replayRate;
  while (log.length > 1 && log[1].time <= cutoff) log.shift();
  if (log.length > 96) log.shift();
}

export function captureReplay(g) {
  const a = g.res;
  if (
    !(a.out || (a.hit && (a.r === 4 || a.r === 6))) ||
    !g.d?.v ||
    !a.path?.length ||
    !g.duration ||
    !Number.isFinite(g.contactAt)
  )
    return null;
  return { skipped: 0, runs: g.runs, extra: a.total - a.r };
}

export function replayDelay(g) {
  return g.replay && g.replay.skipped !== 3 ? replayMs : 0;
}

export function replayTime(g, now) {
  if (g.phase !== "result" || !replayDelay(g)) return -1;
  return Math.min(replayMs, (g.paused || now) - g.at - celebrationMs);
}

// Build a render-only delivery. Never feed a replay through action, tick or
// settle. In particular, on/off may already have changed at the end of an over.
export function replayFrame(g, elapsed) {
  const a = g.res;
  const ms = clamp(elapsed, 0, replayMs);
  // Leave the last instant of the catch, crossing or run-out on screen
  // for 150 ms, even if the display skips the final frame.
  const remaining = Math.max(0, replayMs - ms - 150) * replayRate;
  let angle = "bat",
    dt = ms * replayRate - 390;
  if (a.out === "Run out") {
    angle = "run";
    dt = g.duration - remaining;
  } else if (a.out === "Caught" || !a.out) {
    if (ms >= 2000) {
      angle = a.out ? "catch" : "rope";
      dt = g.duration - remaining;
    }
  } else {
    angle = "wicket";
    dt = a.out === "Bowled" ? ms * replayRate - 420 : g.duration - remaining;
  }
  const flight = dt < 0;
  let run = null;
  for (const entry of g.runLog ?? []) {
    if (entry.time > dt) break;
    run = entry;
  }
  const view = {
    ...g,
    on: a.whoBat,
    off: a.whoOff,
    bw: a.whoBowl,
    at: 0,
    paused: 0,
    phase: flight ? "flight" : "play",
    run: run ? { ...run } : null,
    runs: run ? g.replay.runs : g.runs,
    res: flight ? null : run ? { ...a, r: 0, total: g.replay.extra } : a,
    replayAngle: angle,
  };
  return {
    view,
    now: flight ? Math.max(0, g.contactAt + dt) : dt,
    seconds: (g.contactAt + dt) / 1000,
    progress: ms / replayMs,
  };
}
