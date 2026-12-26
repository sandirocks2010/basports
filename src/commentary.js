import { lines } from "./calls.js";
import { runUpMs } from "./bowling.js";
import { replayTime } from "./replay.js";

// IDs index both the caption bank and locally bundled audio. Never forecast
// a wicket, run or boundary from the precomputed path before settlement.
function matchCalls(g, time) {
  const a = g.res;
  if (g.phase === "flight") {
    if (time < -Math.max(2250, runUpMs(g.d.spin)) || time > -1350) return null;
    if (g.d.spin) return [26, 24, 27];
    if (
      g.d.ty === "Slower ball" ||
      (g.oldPace && Math.abs(g.oldPace - g.d.pace) > 15)
    )
      return [25, 24, 27];
    return [24, 27];
  }
  if (g.phase === "play") {
    if (!a.hit || time < 90 || time > g.duration - 2100) return null;
    if (g.run?.request && time < 450 && g.duration < 3500) return [2];
    if (a.shot === "Lofted drive") return [3, 5];
    if (a.shot === "Straight drive" && g.d.bounce >= 4) return [0];
    if (a.shot === "Cut" && !g.d.spin) return [18];
    if (a.shot === "Defensive block") return null;
    if (
      a.shot === "Late cut" ||
      (a.stop?.[2] > 15 && a.timing === "Late" && Math.abs(a.stop[0]) < 7)
    )
      return [1];
    if (a.stop?.[2] > 13 && Math.abs(a.stop[0]) < 15) return [17];
    if (a.stop && Math.hypot(a.stop[0], a.stop[2]) > 39) return [4, 37];
    return null;
  }
  if (g.phase !== "result" || time > 750) return null;
  if (a.out === "Run out") {
    if (g.run?.plan?.kind === "carry") return [7, 19];
    return g.run?.direct && g.run.fraction < 0.74 ? [6, 8, 13] : [8, 13];
  }
  if (a.out === "Caught") return [9, 20, 13];
  if (a.out === "Bowled") return [28, 39];
  if (a.out === "Stumped") return [19, 39];
  if (a.out) return [29, 39];
  if (a.r === 6) return a.pursuit?.nearMiss ? [16, 15, 35] : [15, 35];
  if (a.r === 4) return [10, 21, 36];
  if (a.extra === "Wide") return [30];
  if (a.extra === "No ball") return [38];
  if (a.extra) return [];
  if (g.run?.dive || (g.run?.direct && a.r > 0)) return [33, 34];
  if (a.r === 1) return [12, 22];
  if (a.r > 1) return [];
  if (!a.hit) return [31, 32];
  return [23];
}
function fallback(g, lang) {
  const a = g.res;
  if (a.extra)
    return lang === "hi"
      ? {
          Wide: "वाइड गेंद।",
          "No ball": "नो बॉल, अगली गेंद फ़्री हिट।",
          Bye: "बाई का एक रन।",
          "Leg bye": "लेग बाई से एक रन।",
        }[a.extra] || a.extra
      : a.extra + " · " + a.total;
  if (lang === "hi")
    return ["इस बार कोई रन नहीं।", "एक रन।", "दो रन पूरे।", "दौड़कर तीन रन!"][a.r];
  return [
    "No run this time.",
    "A single.",
    "Back for two.",
    "They’ve run three!",
  ][a.r];
}
// Independent of match state. Rebuilding the HUD or receiving a duplicate
// server snapshot cannot advance the rotation or start the same call again.
export function commentator() {
  let recent = [],
    seen = new Set(),
    serial,
    live;
  return {
    reset() {
      serial = null;
      recent = [];
      live = null;
      seen.clear();
    },
    read(g, now, lang) {
      if (serial !== g.serial) {
        serial = g.serial;
        seen.clear();
        live = null;
      }
      if (!lang || g.paused || g.replayAngle || replayTime(g, now) >= 0)
        return null;
      const t = now - g.at;
      if (live && live.lang !== lang) {
        live = null;
        seen.delete(g.phase);
      }
      if (live && (live.phase !== g.phase || t > live.until)) live = null;
      if (seen.has(g.phase)) return live;
      const ids = matchCalls(g, t);
      if (!ids) return null;
      seen.add(g.phase);
      let id = ids.find((i) => !recent.includes(i));
      if (id == null && ids.length > 1)
        id = ids.reduce((a, b) =>
          recent.indexOf(a) > recent.indexOf(b) ? a : b,
        );
      if (id == null && g.phase !== "result") return null;
      if (id == null && (g.res.out || g.res.r >= 4)) id = ids[0];
      if (id != null)
        recent = [id, ...recent.filter((n) => n !== id)].slice(0, 6);
      live = {
        lang,
        id,
        text: id != null ? lines[lang][id] : fallback(g, lang),
        phase: g.phase,
        until: t + (g.phase === "result" ? 3150 : 2200),
      };
      return live;
    },
  };
}
