import { pool, rules } from "./roster.js";
export const celebrationMs = 3450;
export function resultCue(g) {
  const { out, r } = g.res;
  return out
    ? "wicket"
    : r === 6
      ? "six"
      : r === 4
        ? "four"
        : celebration(g)?.cue;
}
// Edit or import custom clips here. An optional sound is a URL or a bundled data URI.
// A pose callback receives the Three.js athlete and elapsed seconds.
// A camera callback receives {eye, focus, fov}, athlete and seconds, and returns that view.
export const celebrations = {
  FOUR_CELEBRATION: { cue: "four", sound: null, pose: null, camera: null },
  SIX_CELEBRATION: { cue: "six", sound: null, pose: null, camera: null },
  WICKET_CELEBRATION: { cue: "wicket", sound: null, pose: null, camera: null },
  MATCH_WIN_CELEBRATION: { cue: "win", sound: null, pose: null, camera: null },
};
export function celebration(g) {
  const a = g.res;
  if (
    g.target &&
    (g.runs >= g.target ||
      (g.runs < g.target - 1 &&
        (g.w >= rules.wickets || g.balls >= 6 * g.opts.overs)))
  )
    return celebrations.MATCH_WIN_CELEBRATION;
  return a.out
    ? celebrations.WICKET_CELEBRATION
    : a.r === 6
      ? celebrations.SIX_CELEBRATION
      : a.r === 4
        ? celebrations.FOUR_CELEBRATION
        : null;
}
// Use the striker recorded at contact. An odd winning run or over-end swap
// may already have changed the active batsman by the time the replay starts.

export const isJerseyWave = (g) => special(g, "GANGULY");
export const isDhoni = (g) => special(g, "DHONI");
export const isSalute = (g) => special(g, "KOHLI");
function special(g, jersey) {
  const r = g.res;
  if (!r || r.out || !r.hit || pool[r.whoBat]?.jersey !== jersey) return false;
  if (
    g.target &&
    g.runs < g.target - 1 &&
    (g.balls >= g.opts.overs * 6 || g.w >= rules.wickets)
  )
    return false;
  const score = g.stats?.[r.whoBat]?.r;
  const century = jersey === "KOHLI" && score >= 100 && score - r.r < 100;
  return (
    century || r.r === 4 || r.r === 6 || !!(g.target && g.runs >= g.target)
  );
}

// Mirror the dismissal credited to the bowler in settle(), including an
// over-ending wicket and a wicket that wins the match.
export function bowlerCelebration(card) {
  if (card?.role !== "BWL") return null;
  return card.jersey === "BUMRAH" ? "bumrah" : "pump";
}

export function wicketAnimation(g) {
  if (g.phase !== "result" || !g.res?.out || g.res.out === "Run out")
    return null;
  return bowlerCelebration(pool[g.bw]);
}
export const isBumrahWicket = (g) => wicketAnimation(g) === "bumrah";
