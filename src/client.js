import { commentator } from "./commentary.js";

const commentary = commentator();
let lastCall;
import {
  binding,
  bindings,
  keyMenu,
  names as shotNames,
  shotLabel,
  editField,
  runOverlay,
} from "./match-ui.js";
import { replayTime, replayFrame, replayMs, replayRate } from "./replay.js";
import { movement, runUpMs, stepMs } from "./bowling.js";
import {
  celebration,
  celebrations,
  resultCue,
  bowlerCelebration,
  isSalute,
} from "./celebrations.js";
import {
  UserRound,
  UsersRound,
  Settings,
  ChevronRight,
  ArrowLeft,
  Volume2,
  VolumeX,
  Maximize,
  MapPin,
  Gamepad2,
  Pause,
  Camera,
  Play,
  Shield,
  Copy,
  Globe2,
  Trophy,
  RotateCcw,
  Check,
  X,
  ArrowUp,
  ArrowDown,
  Clock3,
  SkipForward,
  LogOut,
  BookOpen,
  Radio,
  Activity,
  Target,
  Flag,
  MousePointer2,
} from "lucide";
import { swatch } from "./fabric.js";
import logo from "./brand.svg";
import { world } from "./scene.js";

// prettier-ignore
import { speak,stopVoice,audioScene, enable, volumes, sound, stopMusic } from "./audio.js";
import {
  teams,
  teamOrder,
  venues,
  pool,
  squad,
  valid,
  canBowl,
  rules,
  bat,
  field,
  striker,
  bowler,
  player,
  ov,
  choices,
  types,
  action,
  tick,
  arrival,
  meter,
  shotScale,
  bowledImpactMs,
  windowMs,
  clamp,
  start,
} from "./game.js";
import { network } from "./network.js";
import { advance, byeProgress } from "./running.js";
const $ = (s) => document.querySelector(s),
  main = $("main"),
  canvas = $("canvas");
const data = (key, def) => {
  try {
    return JSON.parse(localStorage.getItem("b8." + key)) ?? def;
  } catch {
    return def;
  }
};
function store(key, v) {
  try {
    localStorage.setItem("b8." + key, JSON.stringify(v));
  } catch {}
}
let prefs = data("prefs", {
  mute: false,
  fx: 76,
  music: 40,
  crowd: 55,
  quality: "Auto",
  name: "Nemesis",
  touch: matchMedia("(pointer:coarse)").matches,
});
prefs.language ??= "en";
prefs.voice ??= true;
let saved = data("match", null),
  sc,
  screen,
  preview,
  g,
  side = 0,
  room,
  online = false,
  timer,
  flash,
  stamp = "",
  camera = "Auto",
  lastSounds = {},
  shot = "normal",
  selection = squad(0),
  opponent = 1,
  opts = { level: 0, overs: 5, day: true, venue: 2 };
let net = network(receive, disconnected, toast);
const now = () => Date.now() + (online ? net.offset : 0);
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (x) => "&#" + x.charCodeAt(0) + ";");
function icon(i) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' +
    i
      .map(
        ([k, v]) =>
          "<" +
          k +
          " " +
          Object.entries(v)
            .map(([a, b]) => a + '="' + b + '"')
            .join(" ") +
          "/>",
      )
      .join("") +
    "</svg>"
  );
}
const btn = (id, label, ic, style = "", disabled = false) =>
  `<button data-do="${id}" class="${style}" ${disabled ? "disabled" : ""}>${ic ? icon(ic) : ""}<span>${label}</span></button>`;
const mini = (id, ic, label) =>
  `<button data-do="${id}" class="mini" title="${label}" aria-label="${label}">${icon(ic)}</button>`;
const badge = `<div class="brand">${logo}<div>BA SPORTS<small>BAKLOL ARTS SPORTS</small></div></div>`;
const audio = () =>
  mini("audio", prefs.mute ? VolumeX : Volume2, "Toggle sound");
function toast(msg) {
  let e = $("#toast");
  e.textContent = msg;
  e.className = "show";
  clearTimeout(flash);
  flash = setTimeout(() => (e.className = ""), 2800);
}
const shell = (id, html, cls = "") => {
  if (
    screen === "studio" ||
    id === "home" ||
    (id === "play" && g.phase === "ready")
  )
    stopMusic();
  screen = id;
  audioScene(id);
  clearTimeout(timer);
  main.className = cls;
  main.innerHTML = html;
  main.scrollTop = 0;
  stamp = "";
  preview = null;
};
function panel(id, title, body, back = "home", tag = "BA SPORTS", cls = "") {
  shell(
    id,
    `<section class="panel ${cls}"><header>${mini(back, ArrowLeft, "Back")}<div><small>${tag}</small><h2>${title}</h2></div>${audio()}</header>${body}</section>`,
    "sub",
  );
}
let studioTeam = 0;
let studioIndex = pool.findIndex((p) => p.jersey === "KOHLI");
function studio(mode = "front") {
  const card = pool[studioIndex],
    dada = card.jersey === "GANGULY",
    celebrationKey =
      {
        KOHLI: "salute",
        DHONI: "dhoni",
        GANGULY: "wave",
      }[card.jersey] ?? bowlerCelebration(card);
  const active = (id, v) => btn(id, v, null, mode === id ? "chosen" : "");
  shell(
    "studio",
    `<div class="studioHead">${mini("home", ArrowLeft, "Main menu")}${badge}</div>${teamMenu("studioTeam", studioTeam, "Studio jersey")}<section class="studioCard">
 <div class="eyebrow"><i></i> PLAYER STUDIO</div>
 <h2>${card.name.split(" ").slice(0, -1).join(" ")}<br><em>${card.jersey}</em></h2>
 <div class="studioStats">#${card.num} &nbsp; / &nbsp; ${card.style === "Bat" ? "Batter" : card.style} &nbsp; / &nbsp; ${card.rating} OVR</div>
 <div class="row${card.role === "BAT" ? " fitTabs" : ""}">${active("fullBody", "Full body")}${active("front", "Portrait")}${active("back", "Jersey")}${card.role === "BAT" ? active("stance", "Stance") : ""}</div>
 ${card.role === "BWL" ? btn("bowl", mode === "bowl" ? "Replay bowling action" : "Play bowling action", Play, "strong") : ""}
 ${celebrationKey ? btn(celebrationKey, "Play Celebration", Play, card.role === "BWL" ? "bumrahPlay" : "strong") : ""}
 <div class="switcher">${mini("prevPlayer", ArrowLeft, "Previous player")}<span>${studioIndex + 1} &nbsp; / &nbsp; ${pool.length}</span>${mini("nextPlayer", ChevronRight, "Next player")}</div></section>
 ${dada ? '<div class="credit">Photo reference · John Gichigi / Getty Images</div>' : ""}`,
    "studio",
  );
  preview = {
    s: { team: studioTeam, kit: 0 },
    id: studioIndex,
    mode,
    start: performance.now() / 1000,
  };
  if (mode === "bumrah" || mode === "pump") sound("wicket");
  if (["wave", "salute", "dhoni"].includes(mode)) sound("six");
}
function changePlayer(dir) {
  studioIndex = (studioIndex + pool.length + dir) % pool.length;
  studio(
    preview.mode === "bowl" && pool[studioIndex].role === "BWL"
      ? "bowl"
      : preview.mode === "stance" && pool[studioIndex].role === "BAT"
        ? "stance"
        : ["back", "front"].includes(preview.mode)
          ? preview.mode
          : "fullBody",
  );
}
function home() {
  net.close();
  online = false;
  matchSettings = false;
  room = g = null;
  side = 0;
  camera = "Auto";
  commentary.reset();
  lastCall = null;
  stopVoice();
  lastSounds = {};
  const link = (id, label, i, cls = "") =>
    `<button data-do="${id}" class="link ${cls}">${icon(i)}<span>${label}</span>${icon(ChevronRight)}</button>`;
  shell(
    "home",
    `<header>${badge}<div class="profile">${icon(Shield)} ${esc(prefs.name)}</div>${audio()}${mini("full", Maximize, "Fullscreen")}</header>
 <section class="menu"><div class="eyebrow"><i></i> SUPER LEAGUE <b>/</b> SEASON 01</div>
 <h1>CRICKET <em>26</em></h1><div class="motto">It's not just a game.</div>
 <nav>${saved ? link("resume", "Resume match", Play, "strong") : ""}${link("solo", "Single player", UserRound, saved ? "" : "strong")}${link("multi", "Multiplayer", UsersRound)}
 <div class="row">${btn("settings", "Settings", Settings)}${btn("help", "How to play", BookOpen)}</div></nav></section>
 <div class="showcase">${btn("studio", "Player studio", Camera)}</div><footer><span>${icon(MapPin)} BENGALURU &nbsp; / &nbsp; NIGHT SESSION</span><span class="end"><i></i> BA SPORTS CRICKET &nbsp; • &nbsp; V 1.18</span></footer>`,
    "home",
  );
}
const choose = (id, values, v) =>
  `<div class="choices">${values.map((s, i) => btn(id + ":" + i, s, null, i === v ? "chosen" : "")).join("")}</div>`;
const label = (s, v) => `<label>${s}</label>${v}`;
const levels = ["Easy", "Medium", "Hard"],
  overs = [5, 10, 20],
  qualities = ["Auto", "Low", "High"];
function teamMenu(id, active, caption, omit = -1) {
  return `<select aria-label="${caption}" id="${id}">${teamOrder
    .filter((i) => i !== omit)
    .map(
      (i) =>
        `<option value="${i}" ${i === active ? "selected" : ""}>${teams[i].code} · ${teams[i].name}</option>`,
    )
    .join("")}</select>`;
}
function difficulty() {
  if (opponent === selection.team) opponent = (opponent + 1) % teams.length;
  panel(
    "solo",
    "Choose your team",
    clubs() +
      `<div class="matchOptions"><div>${label("AI opponent", teamMenu("opponent", opponent, "AI opponent", selection.team))}</div><div>${label("AI difficulty", choose("level", levels, opts.level))}</div></div>` +
      `<p>${["Slower deliveries, a wider timing window and more mistakes from the AI.", "Balanced timing and an opponent that adapts to the chase.", "Quicker deliveries, tighter timing and more accurate batting."][opts.level]}</p>` +
      btn("draft", "Select squad", ChevronRight, "cta"),
    "home",
    "MATCH SETUP  /  01",
    "teamSetup",
  );
}
function clubs() {
  return `<div class="clubs">${teamOrder
    .map((i) => {
      const kit = teams[i],
        active = i === selection.team;
      return `<button data-do="team:${i}" aria-pressed="${active}" class="${active ? "chosen" : ""}" style="--cloth:${kit.color}"><img alt="" src="${swatch(kit)}"><span><b>${kit.code}</b>${kit.name}</span>${active ? icon(Check) : ""}</button>`;
    })
    .join("")}</div>`;
}
function claimedTeam() {
  return room.ready[1 - side] ? room.sides[1 - side].team : -1;
}
function lobbyNames() {
  return room.names
    .map(
      (n, i) =>
        esc(n) +
        (i === side ? " (you)" : "") +
        " · " +
        (!room.online[i]
          ? "Offline"
          : room.ready[i]
            ? teams[room.sides[i].team].code + " ready"
            : "Selecting"),
    )
    .join(" &nbsp; / &nbsp; ");
}
function updateLobby() {
  if ($("#lobbyNames")) $("#lobbyNames").innerHTML = lobbyNames();
}
function draft() {
  const ids = selection.xi;
  function list(b, n, title) {
    let count = ids.filter((i) => canBowl(pool[i]) === b).length;
    return `<label>${title} <em>${count} / ${n}</em></label><div class="cards">${pool
      .filter((p) => canBowl(p) === b)
      .map((p) => {
        const on = ids.includes(p.id);
        return btn(
          "pick:" + p.id,
          `<strong>${p.num}</strong><div>${p.name}<small>${b ? p.style : "Batter"}  ·  ${p.rating} OVR</small></div>${on ? icon(Check) : ""}`,
          null,
          on ? "picked" : "",
          !on && count >= n,
        );
      })
      .join("")}</div>`;
  }
  panel(
    "draft",
    "Choose your squad",
    (online
      ? '<div id="lobbyNames">' +
        lobbyNames() +
        "</div>" +
        label(
          "Your team",
          teamMenu("roomTeam", selection.team, "Your team", claimedTeam()),
        )
      : "") +
      `<p>Remove a card to make a swap. Set your batting order on the next screen. Pick bowlers in bowling order.</p>` +
      list(false, rules.batters, "Batters") +
      list(true, rules.bowlers, "Bowlers") +
      btn(
        "confirm",
        online ? "Review squad" : "Confirm squad",
        Check,
        "cta",
        !!valid(selection),
      ),
    online ? "leave" : "solo",
    online ? "ROOM  /  " + room.code : "MATCH SETUP  /  02",
    "wide",
  );
}
function format() {
  return (
    label(
      "Overs per innings",
      choose("overs", overs, overs.indexOf(opts.overs)),
    ) +
    label(
      "Ground",
      choose(
        "venue",
        venues.map((v) => v[1]),
        opts.venue,
      ),
    ) +
    label("Lighting", choose("day", ["Night", "Day"], +opts.day))
  );
}
function review() {
  panel(
    "review",
    teams[selection.team].name,
    '<label>Batting order</label><div class="lineup">' +
      selection.xi
        .slice(0, rules.batters)
        .map(
          (id, i) =>
            `<div class="lineupRow"><em>${i + 1}</em><b>${esc(pool[id].name)}${id === selection.keeper ? " (WK)" : ""}</b>${btn("up:" + i, "", ArrowUp, "", i === 0)}${btn("down:" + i, "", ArrowDown, "", i === rules.batters - 1)}</div>`,
        )
        .join("") +
      '</div><label>Bowling order</label><div class="order">' +
      selection.attack
        .map((id, i) => `<span><em>${i + 1}</em> ${name(pool[id])}</span>`)
        .join("") +
      "</div>" +
      (online
        ? `<p>${room.opts.overs} overs · ${venues[room.opts.venue][0]} · ${rules.wickets} wickets</p>`
        : format()) +
      btn(
        online ? "lock" : "toss",
        online ? "Ready to play" : "Coin toss",
        Check,
        "cta",
      ),
    "draft",
    online ? "CONFIRM SQUAD" : "MATCH SETUP  /  03",
    "teamReview",
  );
  main
    .querySelectorAll?.(".lineupRow button")
    .forEach((el, i) =>
      el.setAttribute(
        "aria-label",
        "Move " +
          pool[selection.xi[Math.floor(i / 2)]].name +
          (i % 2 ? " down" : " up"),
      ),
    );
}
function toss() {
  let win = online ? room.toss === side : Math.random() < 0.5,
    bowl = Math.random() < 0.5;
  panel(
    "toss",
    win
      ? "You won the toss"
      : online
        ? "Opponent won the toss"
        : teams[opponent].code + " won the toss",
    `<div class="coin">${logo}</div><p>${win ? (online ? "Choose within 15 seconds or you will bat first." : "Choose how to open the match.") : online ? "Waiting for their decision. The toss winner bats after 15 seconds." : "Your opponent chose to " + (bowl ? "bowl" : "bat") + " first."}</p>` +
      (win
        ? `<div class="row">${btn("begin:0", "Bat first", Play, "cta")}${btn("begin:1", "Bowl first", Target, "cta")}</div>`
        : online
          ? ""
          : btn("begin:" + Number(!bowl), "Start match", Play, "cta")),
    online ? "leave" : "review",
    "COIN TOSS  /  " + (online ? room.opts.overs : opts.overs) + " OVERS",
  );
}
function begin(first) {
  if (online) return net.send({ k: "toss", bowl: !!first });
  const take = (b, n) =>
    pool
      .filter((p) => canBowl(p) === b)
      .sort(() => Math.random() - 0.5)
      .slice(0, n)
      .map((p) => p.id);
  const ai = squad(opponent, [
    ...take(false, rules.batters),
    ...take(true, rules.bowlers),
  ]);
  g = start({ ...opts }, [selection, ai], first);
  side = 0;
  g.introAt = now();
  launch();
}
let capturing = -1,
  matchSettings = false;
function openMatchSettings() {
  if (screen !== "play" || !g) return;
  held.clear();
  matchSettings = true;
  if (online) {
    net.send({ k: "pause", paused: true });
    settings();
  } else pause();
}
function resumeMatch() {
  matchSettings = false;
  capturing = -1;
  if (online) {
    net.send({ k: "pause", paused: false });
    hud();
  } else if (g.paused) pause();
  else hud();
}
const extraKeys = bindings(data("shortcut", []));
function keyboard() {
  panel(
    "keyboard",
    "Shot shortcuts",
    keyMenu(extraKeys, btn, capturing) + btn("keyDone", "Done", Check, "cta"),
    "keyDone",
    "SETTINGS / DESKTOP",
  );
}
function settings() {
  const close = matchSettings ? "resumeMatch" : "home";
  panel(
    "settings",
    "Settings",
    (matchSettings
      ? label(
          "Camera",
          choose(
            "matchCamera",
            ["End on", ...views.slice(1)],
            views.indexOf(camera),
          ),
        )
      : label(
          "Player name",
          `<input id="name" maxlength="18" value="${esc(prefs.name)}">`,
        )) +
      label(
        "Commentary",
        choose(
          "language",
          ["Off", "English", "हिन्दी"],
          ["", "en", "hi"].indexOf(prefs.language),
        ),
      ) +
      (prefs.language
        ? label(
            "Voice commentary",
            choose("voice", ["Off", "On"], Number(prefs.voice)),
          )
        : "") +
      label(
        "Auto replay",
        choose("replays", ["Off", "On"], Number(prefs.replay !== false)),
      ) +
      label(
        "Graphics",
        choose("quality", qualities, qualities.indexOf(prefs.quality)),
      ) +
      label(
        "On-screen controls",
        choose("touch", ["Off", "On"], +prefs.touch),
      ) +
      ["crowd", "fx", "music"]
        .map(
          (k) =>
            `<div class="row range"><label>${k === "fx" ? "Effects" : k}</label><input type="range" min="0" max="100" data-vol="${k}" value="${prefs[k]}"></div>`,
        )
        .join("") +
      (matchMedia("(pointer:fine), (any-pointer:fine)").matches
        ? btn("keyboard", "Shot shortcuts", Settings, "keySetup")
        : "") +
      btn(
        close,
        matchSettings ? "Resume match" : "Done",
        matchSettings ? Play : Check,
        "cta",
      ),
    close,
    matchSettings ? "MATCH PAUSED" : "BA SPORTS",
    matchSettings ? "matchPrefs" : "",
  );
}
function help() {
  panel(
    "help",
    "How to play",
    `<article><h3>Batting</h3><p>Press Space or click the field to face a ball. Watch the blue ring for two seconds to see where the delivery will pitch. A full toss has no ring. After the run-up, swing once as the marker enters green. Yellow gives controlled contact. Red risks an edge. Outside the colours you miss.</p><p>Move with WASD. Aim with ← and →. Follow the gold arrow on the field map. Press X to loft, C for a ground shot or Z to defend. Space plays a drive. Use Shift + Space for power. Add optional keys under Settings on desktop.</p>
 <h3>Running</h3><p>After contact, press R to call runs. Press R again to finish the current run and stop. Hold Shift for quicker starts and turns. Both batters run at the chasing fielder’s pace. Watch both runners and the return clock in the corner inset. Boundaries score automatically.</p>
 <h3>Bowling</h3><p>Point at the pitch or use the arrow keys to place the yellow ring. W/S adjust speed. A bends pace deliveries left and D bends them right from the bowler’s view. The cyan guide shows the intended path before release error. Use Set field to change the field before each ball. Choose a variation. Press Space once to start the meter and again in green to release. In multiplayer the bowler starts each ball.</p>
 <h3>Match</h3><p>Reorder your five batters on the squad review screen. Each team has ${rules.wickets} wickets. The innings ends when the last wicket falls, the overs run out or the chasing team reaches its target. Six legal balls per over. Wides and no-balls add a run and repeat the ball. Highest total wins. V changes camera and Esc pauses. The lime ring marks the fielder chasing the ball. Use the gear to change settings during play. Choose English or Hindi commentary and turn off Voice commentary for captions only. Fours, sixes and wickets get a slow-motion replay after the celebration. Skip it with Esc or Skip replay, or turn off Auto replay in Settings. Solo progress saves locally between deliveries.</p><p>For touch, use landscape orientation. Tap the pitch to aim, then use the action buttons.</p></article>` +
      btn("home", "Back to menu", ArrowLeft, "cta"),
  );
}
function launch() {
  matchSettings = false;
  skipRequested = -1;
  held.clear();
  shell("play", "", "game");
  shot = "normal";
  commentary.reset();
  lastCall = null;
  stopVoice();
  lastSounds = {};
  checkpoint();
  hud();
}
function checkpoint() {
  if (!online && ["ready", "break", "over"].includes(g.phase)) {
    saved = g.phase === "over" ? null : structuredClone(g);
    store("match", saved);
  }
}
const batting = () => g.side === side;
const name = (p) => p.name.split(" ").at(-1);
function scorecard() {
  let end = g.phase === "over",
    list = end ? [g.first, g] : [g.first],
    top = [],
    best = [];
  let body = list
    .map((s) => {
      const a = g.sides[s.side],
        f = g.sides[1 - s.side];
      const lines = a.xi
        .slice(0, rules.batters)
        .map((i) => {
          const p = s.stats[i],
            n = player(a, i).name;
          top.push({ name: n, points: p.r, info: p.r + " (" + p.b + ")" });
          return `<div class="line"><span>${n}</span><small>${p.out || (p.b ? "Not out" : "—")}</small><b>${p.r} (${p.b})</b></div>`;
        })
        .join("");
      const figs = f.attack
        .map((i) => {
          const p = s.fig[i],
            n = player(f, i).name;
          if (p.b || p.r)
            best.push({
              name: n,
              points: p.w * 14 - p.r / (p.b || 1),
              info: p.w + "/" + p.r,
            });
          return `<div class="line"><span>${n}</span><small>${ov(p.b)} ov</small><b>${p.w}/${p.r}</b></div>`;
        })
        .join("");
      return `<section><h3>${teams[a.team].code} &nbsp; ${s.runs}/${s.w} <small>${ov(s.balls)} ov · ${s.extras} extras</small></h3>${lines}<label>Bowling</label>${figs}</section>`;
    })
    .join("");
  const sort = (a, b) => b.points - a.points;
  top.sort(sort);
  best.sort(sort);
  const winner =
      g.winner < 0
        ? "Match tied"
        : g.winner === side
          ? "Match won!"
          : "Match lost",
    title = end ? winner : "Innings complete";
  panel(
    "score",
    title,
    `<div class="scoregrid">${body}</div>` +
      (end
        ? `<p>${g.winner < 0 ? "Level scores" : teams[g.sides[g.winner].team].name + " win by " + (g.winner === g.side ? rules.wickets - g.w + (rules.wickets - g.w === 1 ? " wicket" : " wickets") : g.target - 1 - g.runs + " runs")}</p><div class="awards">${[top[0], best[0], [...top, ...best].sort(sort)[0]].map((p, i) => `<div><small>${["Best batter", "Best bowler", "Player of the match"][i]}</small>${p?.name ?? "—"} <em>${p?.info ?? ""}</em></div>`).join("")}</div><div class="row">${btn("home", "Main menu", ArrowLeft)}${btn("again", "Play again", RotateCcw, "cta")}</div>`
        : btn("next", "Start chase  ·  Target " + g.target, Play, "cta")),
    "home",
    end ? "FINAL SCORECARD" : "INNINGS BREAK",
    end ? "wide" : "",
  );
  if (end) {
    if (!celebration(g)) sound("win");
    if (online) store("key", null);
  }
}
function cmd(k, o = {}) {
  if (!g) return;
  const a = { k, ...o, serial: g.serial };
  if (online) {
    net.send(a);
    return;
  }
  if (action(g, a, now(), side)) {
    if (k === "field" || k === "bowler" || k === "skipIntro") checkpoint();
    hud();
  }
}
const views = ["Auto", "Batter", "Bowler", "Side", "Broadcast"];
function changeView() {
  camera = views[(views.indexOf(camera) + 1) % views.length];
  toast((camera === "Auto" ? "End on" : camera) + " camera");
}
function pause() {
  if (!g || ["over", "break"].includes(g.phase)) return;
  held.clear();
  if (online) return net.send({ k: "pause" });
  if (g.paused) {
    g.at += now() - g.paused;
    g.paused = 0;
  } else g.paused = now();
  hud();
}
const bar = (title, role) =>
  `<div class="gauge"><div class="gcap"><b>${title}</b><small>${role}</small></div><div class="track"><div id="zones"></div><i id="marker"></i></div></div>`;
function hud() {
  if (!g) return;
  let p = g.phase,
    a = g.res,
    t = batting(),
    ready = p === "ready",
    me = g.sides[g.side],
    b = bowler(g),
    st = striker(g),
    f = g.fig[g.bw],
    rem = g.opts.overs * 6 - g.balls,
    off = player(me, g.off),
    s = g.stats[g.on],
    n = g.stats[g.off],
    offline = online && room.online.includes(false);
  if (matchSettings) {
    if (g.paused && !offline && !["break", "over"].includes(p)) {
      if (!["settings", "keyboard"].includes(screen)) settings();
      return;
    }
    matchSettings = false;
    capturing = -1;
  }
  const replaying = replayTime(g, now()) >= 0;
  const skipped = !!(g.replay?.skipped & (1 << side));
  let key = [
    replaying,
    skipped,
    p,
    g.serial,
    g.paused,
    g.bw,
    g.type,
    g.shot?.type,
    g.run?.request,
    shot,
    offline,
    prefs.mute,
  ].join("|");
  const intro =
    g.introAt && ready && now() - g.introAt < 15000 && !offline && !g.paused;
  if (intro) {
    if (screen !== "venue") {
      const [ground, city] = venues[g.opts.venue];
      shell(
        "venue",
        `<section><small>${city} · INDIA &nbsp; / &nbsp; ${g.opts.day ? "DAY" : "NIGHT"} MATCH</small><h1>${ground}${g.opts.venue === 2 ? " Stadium" : ""}</h1><b>${teams[g.sides[0].team].code} &nbsp; v &nbsp; ${teams[g.sides[1].team].code}</b></section>${btn("skipIntro", "Skip intro", Play)}`,
        "flyover",
      );
    }
    return;
  }
  key += "|" + (ready && !t ? JSON.stringify(g.fielders) : "");
  if (stamp === key) return;
  document.querySelector("dialog.fieldEdit[open]")?.close?.();
  if (["break", "over"].includes(p)) {
    scorecard();
    stamp = key;
    return;
  }
  if (g.paused || offline) {
    panel(
      "paused",
      offline ? "Player disconnected" : "Match paused",
      `<p>${offline ? "Waiting for your opponent to reconnect." : online ? "Both players can resume." : "Your progress saves automatically at the start of each delivery."}</p>` +
        btn("pause", "Resume", Play, "cta", offline) +
        btn("leave", online ? "Leave room" : "Save & exit", LogOut, "exit"),
      "pause",
      "BA SPORTS  /  TIME OUT",
    );
    stamp = key;
    return;
  }
  let delivery = t
    ? ready
      ? online
        ? "Waiting for bowler"
        : "Face delivery"
      : p === "meter"
        ? "Bowler preparing"
        : g.shot
          ? "Shot played"
          : "Play shot"
    : ready
      ? "Start run-up"
      : p === "meter"
        ? "Release"
        : "Bowling";
  let ctrl = "";
  if (ready && !t) {
    ctrl = `<div class="bowling"><label>Bowling attack</label>${
      g.balls % 6 === 0
        ? `<select id="bowler">${choices(g)
            .map(
              (i) =>
                `<option value="${i}" ${i === g.bw ? "selected" : ""}>${name(player(field(g), i))}</option>`,
            )
            .join("")}</select>`
        : ""
    }<select id="variation">${types(b)
      .map((v) => `<option ${v === g.type ? "selected" : ""}>${v}</option>`)
      .join("")}</select>
 <label>Speed · W / S</label><input id="pace" type="range" min="${b.style === "Pace" ? 103 : 65}" max="${b.style === "Pace" ? 152 : 101}"><b id="speed"></b>
 <label>Movement · A / D</label><input id="bend" type="range" min="-1" max="1" step=".01"><b id="curve"></b>${btn("placement", "Set field", Target, "setField")}</div>`;
  }
  if (t && ["flight", "meter", "ready"].includes(p))
    ctrl += `<div class="shots">${shotNames.map((v, i) => btn("shot:" + i, shotLabel(i, extraKeys), null, shots[i] === shot ? "chosen" : "")).join("")}</div>`;
  let touching = prefs.touch;
  if (touching && t && ["ready", "meter", "flight"].includes(p))
    ctrl += `<div class="pad">${["↶", "↑", "↷", "←", "↓", "→"].map((v, i) => btn("move:" + i, v)).join("")}</div>`;
  if (p === "play" && g.run && t)
    ctrl += `<div class="dock running">${btn("run", g.run.request ? "R · Stop after run" : "R · Run", Play, "strong")}${btn("sprint", "Shift · Sprint", Activity)}<b id="runs"></b></div>`;
  if (["ready", "meter", "flight"].includes(p)) {
    const active = t
      ? (p === "flight" && !g.shot) || (ready && !online)
      : p !== "flight";
    ctrl += `<div class="dock">${p === "flight" && t ? bar(g.shot ? "Shot locked" : "Time your shot", g.d.pace + " km/h") : p === "meter" && !t ? bar("Release in green", g.pace + " km/h") : `<div class="hint"><b>${t ? "Batting" : "Bowling"} · ${g.free ? "Free hit" : venues[g.opts.venue][1]}</b><small>${t ? (touching ? "Arrows to move · Curved arrows to aim" : "WASD move  /  ← → aim  /  R run") : touching ? "Tap pitch to aim" : "Mouse to aim  /  W S speed  /  A D movement"}</small></div>`}
 ${btn("go", delivery + (active && !touching ? " &nbsp; <kbd>Space</kbd>" : ""), active ? Play : Clock3, active ? "strong" : "", !active)}</div>`;
  }
  let call = "";
  if (replaying) {
    const event = a.out || (a.r === 6 ? "Six" : "Four");
    call = skipped
      ? `<div class="feedback">Waiting for opponent · Replay</div>`
      : `<div class="replayBar"><div><b>REPLAY</b><span>${event.toUpperCase()} <em>${replayRate}×</em></span></div>${btn("skipReplay", "Skip replay", SkipForward)}<i><i id="replayProgress"></i></i></div>`;
  } else if (p === "result") {
    let txt =
      celebration(g) === celebrations.MATCH_WIN_CELEBRATION
        ? (g.runs >= g.target ? t : !t)
          ? "Match won!"
          : "Match lost"
        : a.out
          ? "Wicket!"
          : a.r === 6
            ? "Six!"
            : a.r === 4
              ? "Four!"
              : a.extra
                ? a.extra + "!"
                : a.r
                  ? a.r + (a.r === 1 ? " run" : " runs")
                  : "Dot ball";
    const century =
      isSalute(g) &&
      g.stats[a.whoBat].r >= 100 &&
      g.stats[a.whoBat].r - a.r < 100;
    if (century && celebration(g) !== celebrations.MATCH_WIN_CELEBRATION)
      txt = "Century!";
    call = `<div class="call"><strong>${txt}</strong><span>${[a.out, a.hit ? a.shot : "", a.timing, g.d.pace + " km/h", a.legal && g.balls % 6 === 0 ? "Over complete" : ""].filter(Boolean).join(" · ")}</span></div>`;
  } else if (p === "play")
    call = `<div class="feedback">${!t ? g.d.release + " release · " : ""}${a.timing} · ${a.shot || g.d.ty}</div>`;
  const team = teams[me.team];
  shell(
    "play",
    `<div class="top"><div class="actions">${replaying ? "" : mini("camera", Camera, "Camera")}${audio()}${btn("matchSettings", "Settings", Settings, "mini matchGear")}${mini("pause", Pause, "Pause")}</div>
    <div class="ticker">${team.code} v ${teams[field(g).team].code} · ${g.target ? "2ND" : "1ST"} INN &nbsp; CRR ${((g.runs * 6) / (g.balls || 1)).toFixed(2)} ${online ? " · " + net.ping + " MS" : ""}
    ${g.last.map((x) => "<i>" + x.label + "</i>").join("")}</div></div>
    <div id="commentary" role="status" hidden></div>
    <div class="scores">
      <div class="names"><span>${name(st)} * <b>${s.r} (${s.b})</b></span><span>${name(off)} <b>${n.r} (${n.b})</b></span></div>
      <div class="total" style="--batColor:${team.color};--batTrim:${team.trim}"><b>${team.code}</b><strong>${g.runs}/${g.w}</strong></div>
      <div class="overs"><b>${ov(g.balls)}</b><small>of ${g.opts.overs} ov</small></div>
      <div class="need">${g.target ? `<b>Target ${g.target}</b><small>Need ${Math.max(0, g.target - g.runs)} · RRR ${((Math.max(0, g.target - g.runs) * 6) / (rem || 1)).toFixed(2)}</small>` : `<b>${rem} left</b><small>Extras ${g.extras}</small>`}</div>
      <div class="names"><span>${name(b)} <b>${f.w}/${f.r} (${ov(f.b)})</b></span><span>${g.target ? `${rem} left · Ex ${g.extras}` : g.d?.ty || g.type}<b id="deliveryPace"></b></span></div>
    </div>
    ${
      ["ready", "meter", "flight"].includes(p)
        ? `<svg class="radar" viewBox="-52 -52 104 104" aria-label="Field positions">
    <circle r="50" fill="#0c100eda" stroke="#ffffff47" stroke-width=".6"/>
    <circle r="23" fill="none" stroke="#ffffff80" stroke-width=".6"/>
    <rect x="-3" y="-8" width="6" height="16" fill="#e7c37c55" stroke="#fff8" stroke-width=".4"/>
    ${[...g.fielders, [0.65, 0, -9], [0, 0, 11.92]].map(([x, , z]) => `<circle cx="${-x * 0.72}" cy="${-z * 0.72}" r="2.25" fill="#f7f8f4"/>`).join("")}
    ${t ? `<g id="aimCone"><path d="M0 -6 L-8 35 L8 35 Z" fill="#ffb13450"/><path d="M0 0v29m-3-5 3 5 3-5" stroke="#ffc342" fill="none" stroke-width="1.6"/></g>` : ""}
    <circle r="2.8" cy="-6" fill="#ff562c"/><circle r="2" cy="6" fill="#ff562c"/></svg>`
        : ""
    }
    ${p === "play" && (g.run || a.r === 1) ? '<canvas id="runInset" width="520" height="160" aria-label="Live runners and time to return" hidden></canvas>' : ""}
    ${p === "flight" && t ? '<div id="planClock" hidden></div><div id="pitchMarker" aria-hidden="true" hidden></div>' : ""}
    ${call}${ctrl}`,
    "game",
  );
  stamp = key;
}
const shots = ["normal", "loft", "ground", "block", "power"];
function go(type) {
  if (!g || screen !== "play") return;
  if (g.phase === "flight" && batting())
    cmd(type || (held.has("Shift") ? "power" : shot));
  else if (["ready", "meter"].includes(g.phase)) cmd("go");
}
function move(x, z, a) {
  const sign = ["Auto", "Bowler"].includes(camera) ? -1 : 1;
  cmd("move", { x: g.x + sign * x, z: g.z + z, aim: g.aim + sign * a });
}
function target(x = g.line, z = g.len, p = g.pace, bend = g.bend) {
  cmd("target", { x, z, p, bend });
}
function pointer(e) {
  if (
    screen !== "play" ||
    batting() ||
    g.phase !== "ready" ||
    e.target !== canvas
  )
    return;
  let o = sc.ground(e.clientX, e.clientY);
  if (o && Math.abs(o.x) < 3 && o.z > -4 && o.z < 11) target(o.x, 9 - o.z);
}
const held = new Set();
addEventListener("keydown", (e) => {
  if (document.querySelector("dialog.fieldEdit[open]")?.open) return;
  if (screen === "keyboard" && capturing >= 0) {
    if (e.repeat || e.key === "Shift") return;
    if (e.key === "Escape") {
      capturing = -1;
      keyboard();
      return;
    }
    const key = binding(e);
    if (!key) return toast("Reserved key. Try J or Shift + V.");
    e.preventDefault();
    if (extraKeys.some((v, i) => v === key && i !== capturing))
      return toast("Already assigned to another shot.");
    extraKeys[capturing] = key;
    store("shortcut", extraKeys);
    capturing = -1;
    keyboard();
    return;
  }
  if (
    screen === "venue" &&
    [" ", "Escape", "Enter"].includes(e.key) &&
    !e.repeat
  ) {
    e.preventDefault();
    cmd("skipIntro");
    return;
  }
  if (e.key === "Escape" && screen === "keyboard") return settings();
  if (e.key === "Escape" && screen === "settings" && matchSettings)
    return resumeMatch();
  if (e.key === "Escape" && screen === "play" && $("#replayProgress"))
    return cmd("skipReplay");
  if (screen === "studio" && e.key === "Escape") return home();
  if (e.key === "Escape" && ["play", "paused"].includes(screen)) {
    pause();
    return;
  }
  if (
    screen !== "play" ||
    (e.target.tagName === "SELECT" && e.target.matches(":focus-visible"))
  )
    return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if ([" ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(k))
    e.preventDefault();
  if (batting() && !e.ctrlKey && !e.altKey && !e.metaKey) {
    const key = binding(e),
      id = key ? extraKeys.indexOf(key) : -1;
    if (id !== -1) {
      e.preventDefault();
      if (!e.repeat) go(shots[id]);
      return;
    }
  }
  held.add(k);
  if (e.repeat) return;
  if (
    [
      "w",
      "a",
      "s",
      "d",
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
    ].includes(k)
  ) {
    lastInput = -100;
    controls(performance.now());
  }
  if (k === " ") go();
  if (k === "v") changeView();
  if (k === "r") {
    cmd("run");
    if (held.has("Shift")) cmd("sprint", { v: true });
  }
  if (k === "Shift") cmd("sprint", { v: true });
  if (batting() && ["x", "c", "z"].includes(k))
    go({ x: "loft", c: "ground", z: "block" }[k]);
});
addEventListener("keyup", (e) => {
  held.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  if (e.key === "Shift" && screen === "play") cmd("sprint", { v: false });
});
addEventListener("blur", () => {
  held.clear();
  if (screen === "play" && !online) pause();
});
let lastInput = 0;
function controls(time) {
  if (time - lastInput < 48 || !held.size) return;
  lastInput = time;
  const diff = (a, b) => +held.has(a) - held.has(b),
    x = diff("d", "a"),
    z = diff("w", "s"),
    y = diff("ArrowRight", "ArrowLeft"),
    u = diff("ArrowUp", "ArrowDown");
  if (!x && !z && !y && !u) return;
  if (batting()) move(0.095 * x, 0.105 * z, 0.105 * y);
  else if (g.phase === "ready")
    target(
      g.line - 0.07 * y,
      g.len - 0.31 * u,
      g.pace + z,
      bowler(g).style !== "Pace"
        ? g.bend + x * 0.08
        : x && x * g.bend <= 0
          ? x * 0.55
          : g.bend + x * 0.16,
    );
}
canvas.onpointermove = (e) => {
  if (e.pointerType === "mouse" && performance.now() - lastInput >= 36) {
    pointer(e);
    lastInput = performance.now();
  }
};
canvas.onpointerdown = (e) => {
  if (screen !== "play" || e.button !== 0) return;
  pointer(e);
  if (!batting() && e.pointerType !== "mouse" && g.phase === "ready") return;
  go();
};
main.oninput = (e) => {
  const el = e.target,
    v = el.value;
  if (el.id === "pace") target(g.line, g.len, +v);
  if (el.id === "bend") target(g.line, g.len, g.pace, +v);
  if (el.id === "name" || el.id === "nickname")
    prefs.name = v.trim() || "Player";
  if (el.dataset.vol) prefs[el.dataset.vol] = +v;
  volumes(prefs);
  store("prefs", prefs);
};
main.onchange = (e) => {
  const el = e.target;
  if (el.id === "opponent") opponent = +el.value;
  if (el.id === "roomTeam") selection.team = +el.value;
  if (el.id === "studioTeam") {
    studioTeam = +el.value;
    studio(
      ["back", "stance", "fullBody", "bowl", "bumrah", "pump"].includes(
        preview.mode,
      )
        ? preview.mode
        : "front",
    );
  }
  if (el.id === "bowler") cmd("bowler", { i: +el.value });
  if (el.id === "variation") cmd("type", { v: el.value });
  if (el.tagName === "SELECT") el.blur();
};
function setChoice(id, i) {
  if (id === "up" || id === "down") {
    const j = i + (id === "up" ? -1 : 1);
    if (j < 0 || j >= rules.batters) return;
    const ids = selection.xi;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    const y = main.scrollTop;
    review();
    main.scrollTop = y;
    return;
  }
  if (id === "assign") {
    capturing = i;
    keyboard();
    return;
  }
  if (id === "clear") {
    extraKeys[i] = "";
    store("shortcut", extraKeys);
    capturing = -1;
    keyboard();
    return;
  }
  if (id === "level") {
    opts.level = i;
    const scroll = main.scrollTop;
    difficulty();
    main.scrollTop = scroll;
  }
  if (id === "team") {
    if (opponent === i) opponent = selection.team;
    selection.team = i;
    const scroll = main.scrollTop;
    difficulty();
    main.scrollTop = scroll;
  }
  if (id === "pick") {
    let ids = [...selection.xi];
    if (ids.includes(i)) ids.splice(ids.indexOf(i), 1);
    else ids.push(i);
    selection = squad(selection.team, ids);
    let scroll = main.scrollTop;
    draft();
    main.scrollTop = scroll;
  }
  if (["overs", "day", "venue"].includes(id)) {
    opts[id] = id === "overs" ? overs[i] : i;
    screen === "multi" ? multi() : review();
  }
  if (id === "language" || id === "voice") {
    prefs[id] = id === "voice" ? !!i : ["", "en", "hi"][i];
    store("prefs", prefs);
    const y = main.scrollTop;
    settings();
    main.scrollTop = y;
    return;
  }
  if (id === "matchCamera" || id === "replays") {
    if (id === "language" || id === "voice") {
      prefs[id] = id === "voice" ? !!i : ["", "en", "hi"][i];
      store("prefs", prefs);
      const y = main.scrollTop;
      settings();
      main.scrollTop = y;
      return;
    }
    if (id === "matchCamera") camera = views[i];
    else {
      prefs.replay = !!i;
      store("prefs", prefs);
    }
    settings();
    return;
  }
  if (["quality", "touch"].includes(id)) {
    prefs[id] = id === "quality" ? qualities[i] : !!i;
    store("prefs", prefs);
    settings();
  }
  if (id === "begin") begin(i);
  if (id === "shot" && !g.shot) {
    shot = shots[i];
    hud();
  }
  if (id === "move")
    move(
      ...[
        [0, 0, -0.25],
        [0, 0.16, 0],
        [0, 0, 0.25],
        [-0.14, 0, 0],
        [0, -0.16, 0],
        [0.14, 0, 0],
      ][i],
    );
}
function saveExit() {
  if (!online && g && g.phase !== "over") {
    saved = structuredClone(g);
    store("match", saved);
  }
  home();
}
main.onpointerdown = (e) => {
  if (e.target.closest("[data-do=sprint]")) {
    cmd("sprint", { v: true });
    let end = () => cmd("sprint", { v: false });
    window.addEventListener("pointerup", end, { once: true });
  }
};
main.onclick = (e) => {
  let el = e.target.closest("button");
  if (!el || el.disabled) return;
  enable(prefs);
  el.blur();
  const [id, v] = el.dataset.do.split(":");
  if (!["go", "move", "run", "sprint"].includes(id)) sound("click");
  if (v !== undefined) return setChoice(id, +v);
  const acts = {
    studio: () => {
      studioTeam = selection.team;
      studioIndex = pool.findIndex((p) => p.jersey === "KOHLI");
      studio("fullBody");
    },
    fullBody: () => studio("fullBody"),
    front: () => studio(),
    back: () => studio("back"),
    bumrah: () => studio("bumrah"),
    pump: () => studio("pump"),
    bowl: () => studio("bowl"),
    stance: () => studio("stance"),
    dhoni: () => studio("dhoni"),
    salute: () => studio("salute"),
    wave: () => studio("wave"),
    nextPlayer: () => changePlayer(1),
    prevPlayer: () => changePlayer(-1),
    home,
    review,
    solo: difficulty,
    draft,
    confirm: review,
    toss,
    settings,
    keyboard,
    keyDone: () => {
      capturing = -1;
      settings();
    },
    skipIntro: () => cmd("skipIntro"),
    skipReplay: () => cmd("skipReplay"),
    matchSettings: openMatchSettings,
    resumeMatch,
    placement: () => {
      held.clear();
      editField(g, (points) => cmd("field", { points }));
    },
    help,
    go: () => go(),
    pause,
    camera: changeView,
    run: () => {
      cmd("run");
      if (held.has("Shift")) cmd("sprint", { v: true });
    },
    leave: saveExit,
    next: () => cmd("next"),
    again: () => {
      if (online) {
        home();
        multi();
      } else {
        g = null;
        toss();
      }
    },
    resume: () => {
      g = structuredClone(saved);
      opts = g.opts;
      selection = g.sides[0];
      opponent = g.sides[1].team;
      delete g.introAt;
      launch();
      if (g.paused) pause();
    },
    audio: () => {
      prefs.mute = !prefs.mute;
      store("prefs", prefs);
      volumes(prefs);
      el.outerHTML = audio();
    },
    full: async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        toast("Use your browser’s fullscreen control");
      }
    },
    multi,
    create: () => join("create"),
    join: () => join("join"),
    reconnect: () => join("reconnect"),
    copy: async () => {
      try {
        await navigator.clipboard.writeText(room.code);
        toast("Room code copied");
      } catch {
        toast(room.code);
      }
    },
    lock: () => net.send({ k: "xi", s: selection }),
  };
  acts[id]?.();
};
function animateHUD() {
  const clock = now(),
    time = clock - g.at;
  const call = commentary.read(g, clock, prefs.language);
  const subtitle = $("#commentary");
  if (subtitle) {
    subtitle.hidden = !call;
    if (call && subtitle.textContent !== call.text) {
      subtitle.lang = call.lang;
      subtitle.textContent = call.text;
    }
  }
  if (call !== lastCall) {
    if (call && prefs.voice && !prefs.mute) speak(call, prefs);
    else if (g.phase !== "ready") stopVoice();
    lastCall = call;
  }
  $("#aimCone")?.setAttribute(
    "transform",
    "rotate(" + (g.aim * 180) / Math.PI + " 0 -6)",
  );
  if ($("#deliveryPace"))
    $("#deliveryPace").textContent = g.d
      ? g.d.pace + " km/h"
      : batting()
        ? ""
        : g.pace + " km/h";
  if ($("#marker")) {
    let t = batting(),
      mid = t ? 0.76 : 0.78,
      w = t ? (windowMs(g) / arrival(g)) * mid : 0.195;
    const loc = t
      ? clamp(((g.shot?.time ?? time) / arrival(g)) * mid, 0, 1)
      : meter(time);
    if (t) w *= shotScale(g.shot?.type || shot);
    w = Math.min(0.235, w);
    Object.assign($("#zones").style, {
      width: 200 * w + "%",
      left: 100 * (mid - w) + "%",
    });
    $("#marker").style.left = 100 * loc + "%";
  }
  if ($("#pace")) {
    $("#pace").value = g.pace;
    $("#speed").textContent = g.pace + " km/h";
    $("#bend").value = g.bend;
    const swing = movement(bowler(g), g.type, g.bend);
    $("#curve").textContent =
      bowler(g).style === "Pace"
        ? (swing < 0 ? "D · Right" : "A · Left") +
          " · " +
          Math.round(Math.abs(swing) * 100) +
          " cm"
        : (g.bend > 0 ? "+" : "") + g.bend.toFixed(1);
  }
  const inset = $("#runInset");
  if (inset) {
    let r = g.run
      ? { ...g.run }
      : { count: 0, fraction: byeProgress(time), active: true };
    const projected = { ...g, run: r };
    if (g.run) advance(projected, time);
    runOverlay(inset, r, projected.duration - time);
    if ($("#runs"))
      $("#runs").textContent =
        r.count +
        " runs · " +
        Math.max(0, (projected.duration - time) / 1000).toFixed(1) +
        "s left";
  }
  const once = (k, v, file) => {
    if (lastSounds[k] !== g.serial) {
      lastSounds[k] = g.serial;
      sound(v, file);
    }
  };
  if (g.phase === "flight") {
    const clock = $("#planClock"),
      approach = runUpMs(g.d.spin);
    if (clock) {
      clock.hidden = time >= -approach;
      if (!clock.hidden)
        clock.textContent =
          (g.d.ty === "Full toss" ? "Full toss" : "Plan shot") +
          " · " +
          ((-time - approach) / 1000).toFixed(1) +
          " s";
    }
    if (time < 0 && time >= -approach)
      once("foot" + Math.floor((time + 60) / stepMs), "step");
    if (time >= ((g.d.bounce + 9) * 1850) / g.d.v && g.d.bounce < 8.45 - g.z)
      once("bounce", "bounce");
  }
  if (g.phase === "play") {
    if (g.res.hit) once("bat", "hit");
    if (g.res.out === "Bowled" && time >= bowledImpactMs) once("out", "stumps");
    if (g.run?.request) once("run" + Math.floor(time / 170), "step");
  }
  if (g.phase === "result") {
    let a = g.res,
      event = celebration(g);
    if (a.out === "Run out") once("out", "stumps");
    once(
      "call",
      resultCue(g) || (isSalute(g) ? "win" : a.extra ? "call" : "click"),
      event?.sound,
    );
  }
}
let skipRequested = -1;
function loop(time) {
  requestAnimationFrame(loop);
  if (document.hidden) return;
  if (
    screen === "studio" &&
    preview?.mode === "wave" &&
    time / 1000 - preview.start >= 4.16
  )
    studio("fullBody");
  if (screen === "venue" && (!g.introAt || now() - g.introAt >= 15000)) hud();
  if (screen === "play") {
    controls(time);
    if (!online && tick(g, now())) {
      hud();
      checkpoint();
    }
    if (screen === "play") {
      if (g.phase === "result" && g.replay) {
        const ms = replayTime(g, now());
        if (
          ms >= 0 &&
          prefs.replay === false &&
          skipRequested !== g.serial &&
          !(g.replay.skipped & (1 << side))
        ) {
          skipRequested = g.serial;
          cmd("skipReplay");
        }
        if (ms >= 0) {
          hud();
          const progress = $("#replayProgress");
          if (progress)
            progress.style.transform = "scaleX(" + ms / replayMs + ")";
        }
      }
      animateHUD();
    }
  }
  if (
    sc &&
    ["home", "play", "paused", "intro", "studio", "venue"].includes(screen)
  ) {
    const game = ["play", "paused", "venue"].includes(screen) ? g : null;
    const clock = g?.paused || now();
    const ms = game ? replayTime(game, clock) : -1;
    const replay =
      ms >= 0 && !(game.replay.skipped & (1 << side))
        ? replayFrame(game, ms)
        : null;
    const marker = sc.draw(
      replay?.seconds ?? time / 1000,
      replay?.view ?? game,
      replay?.now ?? clock,
      replay ? "Auto" : camera,
      side,
      {},
      preview,
      prefs.quality === "Low" ||
        (prefs.quality === "Auto" && (sc.software || innerWidth < 900)),
    );
    if (screen === "play" && g.phase === "flight" && batting()) {
      const ring = $("#pitchMarker");
      if (ring) {
        ring.hidden = !marker;
        if (marker) {
          ring.style.transform = `translate3d(${marker.x}px, ${marker.y}px, 0) translate(-50%, -50%)`;
          ring.style.opacity = marker.opacity;
        }
      }
    }
  }
}
function multi() {
  const local = location.protocol === "file:";
  panel(
    "multi",
    "Multiplayer",
    local
      ? `<p>Room play needs the included Node.js host. Extract the project and run <b>node host.cjs</b> in the project folder. Then open <a href="http://127.0.0.1:8080">the hosted game</a> and select Multiplayer.</p>` +
          btn("home", "Back", ArrowLeft, "cta")
      : `<input id="nickname" maxlength="18" value="${esc(prefs.name)}" placeholder="Player name">${format()}${btn("create", "Create room", Globe2, "cta")}<div class="row"><input id="code" maxlength="6" placeholder="Room code">${btn("join", "Join room", UsersRound)}</div>${data("key", null) ? btn("reconnect", "Reconnect", RotateCcw, "exit") : ""}`,
    "home",
    "PRIVATE ROOMS",
  );
}
function join(k) {
  let name = $("#nickname").value.trim() || "Player",
    code = $("#code").value.trim().toUpperCase();
  if (k === "join" && code.length !== 6)
    return toast("Enter a six-character code");
  prefs.name = name;
  store("prefs", prefs);
  net.connect(
    k === "reconnect" ? { k, ...data("key", {}) } : { k, code, name, ...opts },
  );
}
function disconnected() {
  matchSettings = false;
  capturing = -1;
  if (!online) return;
  online = false;
  room = null;
  g = null;
  side = 0;
  multi();
  toast("Connection lost. Reconnect to rejoin.");
}
function receive(r) {
  if (r.key) {
    store("key", { code: r.code, key: r.key });
    return;
  }
  online = true;
  side = r.side;
  let fresh = room?.phase !== r.phase || room?.code !== r.code;
  room = r;
  if (r.phase === "match") {
    g = r.g;
    if (fresh) launch();
    else hud();
    return;
  }
  if (r.phase === "toss") {
    if (fresh) toss();
    return;
  }
  if (r.phase === "xi" && !r.ready[side]) {
    if (fresh) {
      selection = squad(side === claimedTeam() ? 1 - side : side);
      draft();
    } else if (selection.team === claimedTeam()) {
      const taken = teams[selection.team].code;
      selection.team = teamOrder.find((i) => i !== claimedTeam());
      draft();
      toast(taken + " was just selected. Choose another team.");
    } else if (screen === "draft") {
      updateLobby();
      if ($("#roomTeam"))
        $("#roomTeam").outerHTML = teamMenu(
          "roomTeam",
          selection.team,
          "Your team",
          claimedTeam(),
        );
    }
    return;
  }
  panel(
    "lobby",
    "Room " + room.code,
    `<div class="row">${btn("copy", "Copy room code", Copy, "cta")}</div>${room.names.map((n, i) => `<div class="line"><b>${esc(n || "Waiting for player…")}</b><em>${!r.online[i] ? "Offline" : r.ready[i] ? "Ready" : "Connected"}</em></div>`).join("")}<p>${r.phase === "waiting" ? "Share the room code with your opponent." : "Waiting for both squads to be ready."}</p>`,
    "leave",
    "PRIVATE MATCH  /  " + r.opts.overs + " OVERS",
  );
}
shell(
  "intro",
  `<div class="intro">${logo}<h2>BA SPORTS</h2><small>BAKLOL ARTS SPORTS</small><p>It's not just a game.</p></div>`,
  "splash",
);
try {
  sc = world(
    canvas,
    prefs.quality === "Low" || (prefs.quality === "Auto" && innerWidth < 900),
  );
  requestAnimationFrame(loop);
  timer = setTimeout(home, 2200);
} catch (err) {
  console.error(err);
  shell(
    "error",
    "<article><h2>WebGL 2 needed</h2><p>Enable graphics acceleration and restart your browser, or try a device with WebGL 2.</p></article>",
    "sub",
  );
}
