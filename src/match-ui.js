import { venues, striker, field } from "./common.js";
import { pool } from "./roster.js";
import { fieldError, preset, pp, deep } from "./field.js";
export const names = ["Drive", "Loft", "Ground", "Block", "Power"],
  defaults = ["Space", "X", "C", "Z", "Shift + Space"];
export function shotLabel(i, keys) {
  return (
    '<b class="shotKey">' +
    (keys[i] || defaults[i]) +
    '</b><span class="keyDash"> – </span>' +
    names[i]
  );
}
export function binding(e) {
  const key = e.key.toLowerCase();
  if (
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    !/^[a-z0-9]$/.test(key) ||
    "wasdr".includes(key) ||
    (!e.shiftKey && "zxcv".includes(key))
  )
    return "";
  return (e.shiftKey ? "Shift + " : "") + key.toUpperCase();
}
export function bindings(saved) {
  const keys = names.map(() => ""),
    used = new Set();
  keys.forEach((_, i) => {
    const k = saved?.[i];
    if (
      typeof k === "string" &&
      k &&
      binding({ key: k.slice(-1), shiftKey: k.startsWith("Shift + ") }) === k &&
      !used.has(k)
    ) {
      keys[i] = k;
      used.add(k);
    }
  });
  return keys;
}
export function keyMenu(keys, button, selected) {
  return (
    "<p>Assign an extra letter or number to each shot. Plain Z, X, C and V keep their existing actions. Try Shift + Z or J. Escape cancels an assignment.</p>" +
    names
      .map(
        (n, i) =>
          '<div class="binding"><b>' +
          n +
          "</b><kbd>" +
          defaults[i] +
          "</kbd>" +
          button(
            "assign:" + i,
            selected === i ? "Press key…" : keys[i] || "Assign",
            null,
            selected === i ? "strong" : "",
          ) +
          button("clear:" + i, "Clear", null, "", !keys[i]) +
          "</div>",
      )
      .join("")
  );
}
export function editField(g, apply) {
  const dialog = document.createElement("dialog");
  let pts = g.fielders.map((p) => p.slice()),
    index = 0,
    drag = null;
  const radius = venues[g.opts.venue][2],
    hand = striker(g).hand;
  const players = field(g)
    .xi.filter((i) => i !== g.bw && i !== field(g).keeper)
    .map((i) => pool[i].name);
  dialog.className = "fieldEdit";
  dialog.innerHTML =
    '<div class="pitchEdit"><canvas width="800" height="800" aria-label="Field map"></canvas></div><section><small>' +
    (pp(g) ? "POWERPLAY" : "OPEN FIELD") +
    " · " +
    (hand === 1 ? "RIGHT" : "LEFT") +
    ' HAND</small><h2>Set field</h2><p>Drag a player or choose one and tap a position. The field resets at the next over.</p><div class="presets">' +
    ["Balanced", "Attack", "Defend"]
      .map((k) => "<button>" + k + "</button>")
      .join("") +
    '</div><select aria-label="Move fielder">' +
    players
      .map(
        (n, i) =>
          '<option value="' + i + '">' + (i + 1) + " · " + n + "</option>",
      )
      .join("") +
    '</select><b class="limits"></b><p role="status"></p><div class="row"><button class="cancel">Cancel</button><button class="strong saveField">Apply field</button></div></section>';
  document.body.appendChild(dialog);
  const q = (k) => dialog.querySelector(k),
    cv = q("canvas"),
    c = cv.getContext("2d"),
    scale = 376 / radius;
  const message = (s, warn = false) => {
    q("[role=status]").textContent = s;
    q("[role=status]").style.color = warn ? "#ffa388" : "#bfe9ff";
  };
  function draw() {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, 800, 800);
    c.translate(400, 400);
    c.scale(scale, scale);
    const dot = (x, z, r, col) => {
      c.fillStyle = col;
      c.beginPath();
      c.arc(x, -z, r, 0, Math.PI * 2);
      c.fill();
    };
    const label = (s, x, z, size = 3.3, col = "#fff") => {
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = col;
      c.font = "bold " + size + "px Arial";
      c.fillText(s, x, -z);
    };
    dot(0, 0, radius + 0.4, "#fffae1");
    for (let i = radius; i > 0; i -= 5)
      dot(0, 0, i, Math.round((radius - i) / 5) % 2 ? "#196846" : "#1c7855");
    c.strokeStyle = "#c1e6bb";
    c.setLineDash([1.3, 1]);
    c.lineWidth = 0.48;
    c.beginPath();
    c.roundRect(-27.43, -37.49, 54.86, 74.98, 27.43);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = "#d1b77a";
    c.fillRect(-2.4, -11.7, 4.8, 23.4);
    c.fillStyle = "#fff";
    for (let s of [-1, 1]) c.fillRect(-3, 8.84 * s, 6, 0.4);
    label("OFF", -43 * hand, 0);
    label("LEG", 43 * hand, 0);
    label("STRIKER", 0, radius - 7);
    for (let [z, s] of [
      [14, "WK"],
      [-15, "B"],
    ]) {
      dot(0, z, 3.6, "#0b1b3c");
      label(s, 0, z, 2.6);
    }
    pts.forEach(([x, , z], i) => {
      dot(-x, z, 4.4, "#051329");
      dot(
        -x,
        z,
        3.97,
        i === index ? "#d2ff3e" : deep(pts[i]) ? "#ffc667" : "white",
      );
      label(i + 1, -x, z, 3.9, "#0a1c32");
    });
    q("select").value = index;
    q(".limits").textContent =
      pts.filter(deep).length +
      " / " +
      (pp(g) ? 2 : 5) +
      " deep  ·  " +
      pts.filter(([x]) => x * hand < 0).length +
      " / 5 leg side";
  }
  for (const btn of dialog.querySelectorAll(".presets button"))
    btn.onclick = () => {
      pts = preset(g, btn.textContent);
      message(btn.textContent + " selected.");
      draw();
    };
  q("select").onchange = (e) => {
    index = +e.target.value;
    draw();
  };
  function xy(e) {
    const r = cv.getBoundingClientRect();
    return [
      (-((e.clientX - r.left) / r.width - 0.5) * 800) / scale,
      0,
      ((0.5 - (e.clientY - r.top) / r.height) * 800) / scale,
    ];
  }
  function move(e) {
    const copy = pts.slice();
    copy[index] = xy(e);
    const error = fieldError(g, copy);
    if (error) return message(error, true);
    pts = copy;
    message(players[index] + " moved.");
    draw();
  }
  cv.onpointerdown = (e) => {
    const [x, , z] = xy(e);
    const j = pts.findIndex(([u, , v]) => Math.hypot(u - x, v - z) < 5);
    if (j >= 0) {
      index = j;
      draw();
      message(players[index] + " selected.");
    } else move(e);
    drag = e.pointerId;
    cv.setPointerCapture(drag);
  };
  cv.onpointermove = (e) => {
    if (drag === e.pointerId) move(e);
  };
  cv.onpointerup = cv.onpointercancel = () => (drag = null);
  q(".saveField").onclick = () => {
    const error = fieldError(g, pts);
    if (error) return message(error, true);
    dialog.close();
    apply(pts);
  };
  q(".cancel").onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  draw();
  message("Keeper and bowler stay fixed.");
  dialog.showModal();
}
export function runOverlay(canvas, r, ms) {
  canvas.hidden = !r.active;
  if (!r.active) return;
  const c = canvas.getContext("2d");
  c.setTransform(2, 0, 0, 2, 0, 0);
  c.clearRect(0, 0, 260, 80);
  c.textBaseline = "middle";
  c.textAlign = "left";
  c.fillStyle = "#d2ff3e";
  c.font = "bold 14px Arial";
  c.fillText("RUN " + (r.count + 1), 12, 14);
  c.textAlign = "right";
  c.fillStyle = "white";
  c.fillText((Math.max(0, ms) / 1000).toFixed(1) + " s", 248, 14);
  c.fillStyle = "#916c45";
  c.fillRect(9, 26, 242, 46);
  c.fillStyle = "#fff";
  for (const x of [25, 234]) c.fillRect(x, 27, 1.5, 44);
  c.textAlign = "center";
  c.font = "bold 11px Arial";
  for (let i = 0; i < 2; i++) {
    const d = (r.count + i) % 2 ? -1 : 1,
      x = 25 + 210 * (d === 1 ? r.fraction : 1 - r.fraction),
      y = 38 + i * 22;
    c.fillStyle = i ? "#69eeff" : "#d2ff3e";
    c.beginPath();
    c.arc(x, y, 8.5, 0, 2 * Math.PI);
    c.fill();
    c.beginPath();
    c.moveTo(x + 10 * d, y - 5);
    c.lineTo(x + 18 * d, y);
    c.lineTo(x + 10 * d, y + 5);
    c.fill();
    c.fillStyle = "#0c1625";
    c.fillText(i ? "N" : "S", x, y + 0.3);
  }
}
