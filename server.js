import http from "node:http";
import fs from "node:fs";
import { randomBytes, randomInt } from "node:crypto";
import { WebSocketServer } from "ws";
import { valid, squad, start, action, tick } from "./src/game.js";
const { PORT = 8080, HOST = "127.0.0.1", ORIGIN } = process.env;
const origin = (req) => ORIGIN || "http://" + req.headers.host;
const ws = new WebSocketServer({ noServer: true, maxPayload: 4096 });
const rooms = new Map(),
  token = () => randomBytes(24).toString("hex");
const html = fs.readFileSync("public/index.html");
const server = http.createServer((req, res) => {
  if (!["/", "/index.html"].includes(req.url)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-cache",
  });
  res.end(html);
});
server.on("upgrade", (req, socket, head) => {
  if (req.url !== "/live" || req.headers.origin !== origin(req))
    return socket.destroy();
  ws.handleUpgrade(req, socket, head, (s) => connect(s));
});
function send(s, data) {
  if (s?.readyState === 1) s.send(JSON.stringify({ ...data, now: Date.now() }));
}
function sync(r) {
  const online = r.seats.map((p) => !!p?.ws);
  r.seats.forEach((p, i) =>
    send(p?.ws, {
      code: r.code,
      side: i,
      phase: r.phase,
      deadline: r.deadline,
      online,
      ready: r.ready,
      names: r.seats.map((p) => p?.name || ""),
      sides: r.sides,
      g: r.g,
      toss: r.toss,
      opts: r.opts,
    }),
  );
}
function stage(r, phase, seconds) {
  r.phase = phase;
  r.deadline = Date.now() + seconds * 1000;
  r.ready = [false, false];
}
function next(r) {
  if (r.phase === "xi") {
    stage(r, "toss", 15);
    r.toss = randomInt(2);
  } else if (r.phase === "toss") {
    r.g = start(r.opts, r.sides, r.toss);
    r.g.introAt = Date.now();
    stage(r, "match", 0);
  }
}
function pause(g, t) {
  if (!g.paused) g.paused = t;
  else {
    g.at += t - g.paused;
    g.paused = 0;
  }
}
function connect(s) {
  s.on("error", () => s.terminate());
  let r,
    i,
    burst = 0,
    last = Date.now(),
    lag = 0,
    ping = 0;
  s.on("pong", () => {
    lag = Math.min(125, Math.round((Date.now() - ping) / 2));
    s.alive = true;
  });
  s.alive = true;
  const clock = setInterval(() => {
    if (!s.alive) return s.terminate();
    s.alive = false;
    ping = Date.now();
    s.ping();
  }, 5000);
  s.on("close", () => {
    clearInterval(clock);
    if (r && r.seats[i]?.ws === s) {
      r.seats[i].ws = null;
      r.left = Date.now();
      if (r.g && !r.g.paused) pause(r.g, Date.now());
      sync(r);
    }
  });
  s.on("message", (buf) => {
    const now = Date.now(),
      fail = (error) => send(s, { error });
    if (now - last > 1000) {
      burst = 0;
      last = now;
    }
    if (++burst > 75) return;
    try {
      const a = JSON.parse(buf);
      if (a.k === "clock") return send(s, { echo: a.time });
      if (!r) {
        if (a.k === "create") {
          if (rooms.size >= 300) return fail("Room limit reached");
          let code;
          do {
            code = Array.from(
              { length: 6 },
              () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)],
            ).join("");
          } while (rooms.has(code));
          i = 0;
          r = {
            code,
            seats: [null, null],
            sides: [squad(0), squad(1)],
            opts: {
              online: true,
              overs: [5, 10, 20].includes(a.overs) ? a.overs : 5,
              venue: [0, 1, 2, 3].includes(a.venue) ? a.venue : 0,
              day: !!a.day,
              level: 1,
            },
            left: now,
          };
          rooms.set(code, r);
          stage(r, "waiting", 0);
        } else {
          let found = rooms.get(a.code);
          if (!found) return fail("Room unavailable");
          i = found.seats.findIndex((p) => p && p.key === a.key);
          if (i < 0 && a.k !== "join") return fail("Unable to reconnect");
          if (i < 0) {
            if (found.seats[1]) return fail("Room is full");
            i = 1;
          }
          r = found;
        }
        let old = r.seats[i];
        r.seats[i] = {
          ws: s,
          key: old?.key || token(),
          name: old?.name || String(a.name || "Player " + (i + 1)).slice(0, 18),
        };
        old?.ws?.close(4001);
        send(s, { key: r.seats[i].key, code: r.code });
        if (r.seats.every((p) => p?.ws) && r.phase === "waiting")
          stage(r, "xi", 0);
        sync(r);
        return;
      }
      if (r.seats[i]?.ws !== s) return;
      if (r.phase === "xi" && !r.ready[i] && a.k === "xi" && !valid(a.s)) {
        if (r.ready[1 - i] && r.sides[1 - i].team === a.s.team) {
          sync(r);
          return fail("Team taken. Choose another team.");
        }
        r.sides[i] = squad(a.s.team, a.s.xi);
        r.sides[i].keeper = a.s.keeper;
        r.ready[i] = true;
      } else if (r.phase === "toss" && a.k === "toss" && i === r.toss) {
        r.g = start(r.opts, r.sides, a.bowl ? 1 - i : i);
        r.g.introAt = Date.now();
        stage(r, "match", 0);
      } else if (r.g && r.seats.every((p) => p?.ws)) {
        if (a.k === "pause") {
          if (typeof a.paused !== "boolean" || a.paused !== !!r.g.paused)
            pause(r.g, now);
        } else if (a.serial !== r.g.serial || !action(r.g, a, now - lag, i))
          return;
      } else return;
      if (r.ready.every(Boolean)) next(r);
      sync(r);
    } catch {
      fail("Invalid selection");
    }
  });
}
setInterval(() => {
  const now = Date.now();
  for (let [key, r] of rooms) {
    if (!r.seats.every((p) => p?.ws)) {
      if (now - r.left > 900000) {
        rooms.delete(key);
        r.seats.forEach((p) => p?.ws?.close(4002));
        continue;
      }
      if (r.deadline) r.deadline += 25;
      continue;
    }
    if (r.phase === "toss" && now >= r.deadline) {
      next(r);
      sync(r);
    }
    if (r.g && tick(r.g, now)) {
      sync(r);
    }
  }
}, 25);
server.listen(Number(PORT), HOST, () =>
  console.log(
    "BA Sports running at " + (ORIGIN || "http://" + HOST + ":" + PORT),
  ),
);
