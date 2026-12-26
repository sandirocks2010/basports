import test from "node:test";
import assert from "node:assert/strict";
import { buildSync } from "esbuild";
import { fieldSpeed } from "../src/running.js";
import { runUpMs } from "../src/bowling.js";
import { fileURLToPath } from "node:url";

// Use the shipped player factory, with only browser texture I/O stubbed out.
const code = buildSync({
  stdin: {
    contents:
      'export {divePose} from "./crease.js";export {fistPump,pumpCamera} from "./wicket.js";export {PerspectiveCamera} from "three";export {fieldPlay,fieldBall,keeperPose} from "./fielding.js";export {bumrahTexture} from "./bumrah-head.js";export {bumrahWicket} from "./bumrah.js";export {wave} from "./wave.js";export {batRaise} from "./dhoni.js";export {person} from "./scene.js";export {Group,Vector3} from "three";export {stance} from "./stance.js";export {pose} from "./animation.js";export {teams,ballAt} from "./game.js";export {deliveryPose,inHand} from "./delivery.js";',
    resolveDir: fileURLToPath(new URL("../src/", import.meta.url)),
  },
  bundle: true,
  format: "cjs",
  write: false,
  loader: { ".webp": "dataurl" },
}).outputFiles[0].text;
const mod = {};
const doc = {
  createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }),
  createElement() {
    const ctx = new Proxy(
      {
        canvas: { width: 1024 },
        createLinearGradient: () => ({ addColorStop() {} }),
      },
      { get: (o, k) => o[k] ?? (() => {}) },
    );
    return { getContext: () => ctx };
  },
};
new Function("module", "exports", "document", code)(mod, {}, doc);
const { person, Group, Vector3, pose, stance, teams } = mod.exports;
const build = (mode, team = 0) =>
  person(new Group(), teams[team], "KOHLI", 18, mode);
function checkRig(p) {
  p.root.updateMatrixWorld(true);
  let skins = 0;
  p.root.traverseVisible((o) => {
    assert.ok(o.matrixWorld.elements.every(Number.isFinite));
    if (!o.isSkinnedMesh) return;
    skins++;
    o.skeleton.update();
    const v = new Vector3();
    for (let i = 0; i < o.geometry.attributes.position.count; i += 37) {
      o.getVertexPosition(i, v);
      assert.ok(v.length() < 1.8);
    }
  });
  assert.equal(skins, 2);
}
test("Kohli's two gloves follow the handle across the guard, drive and follow-through", () => {
  const p = build("bat");
  assert.ok(p.detailed);
  const contact = new Vector3(-0.18, 0.37, 0.58);
  for (const drive of [0, 0.45, 1])
    for (const finish of drive === 1 ? [0, 0.6, 1] : [0]) {
      stance(p, { lift: 1, step: drive, drive, finish, contact });
      checkRig(p);
      for (const [i, hand] of p.gloves.entries()) {
        const local = p.blade.worldToLocal(
          hand.getWorldPosition(new Vector3()),
        );
        assert.ok(
          local.distanceTo(new Vector3(0, i ? -0.054 : 0.067, 0)) < 1e-6,
        );
      }
      if (drive === 1 && !finish) {
        const pt = p.blade.worldToLocal(contact.clone());
        assert.ok(Math.hypot(pt.x, pt.z) < 1e-6 && pt.y > 0.16 && pt.y < 0.79);
      }
    }
  pose(p, 1, 0.9);
  checkRig(p);
});
test("Studio, fielding, keeper and celebration use the new Kohli meshes", () => {
  assert.ok(build("studio").studioFit);
  for (const [i, mode] of ["field", "keep", "salute"].entries()) {
    const p = build(mode, i + 1);
    for (const t of [0.38, 1.96, 2.98]) {
      if (mode === "salute") p.salute(p, t);
      else pose(p, t, mode === "field" ? 0.88 : 0);
      checkRig(p);
    }
  }
});

test("Every roster member uses the shared body and their own face in the studio and match", () => {
  for (const card of teams[0].players) {
    const team = teams[card.id % teams.length];
    const make = (mode) => {
      const p = person(new Group(), team, card.jersey, card.num, mode);
      assert.equal(p.root.name, card.jersey + " " + card.num + " / " + mode);
      if (card.jersey !== "KOHLI")
        assert.ok(p.root.getObjectByName(card.jersey + " face"));
      p.hand = card.hand;
      return p;
    };
    assert.ok(make("studio").studioFit);
    const fielder = make("field");
    assert.ok(fielder.detailed);
    pose(fielder, 0.47, 0.93);
    checkRig(fielder);
    if (card.role === "BAT") {
      const bat = make("bat");
      assert.ok(bat.detailed);
      for (const drive of [0, 1]) {
        stance(bat, {
          step: drive,
          drive,
          contact: new Vector3(0.2, 0.46, 0.58),
        });
        checkRig(bat);
        for (const [i, hand] of bat.gloves.entries()) {
          const local = bat.blade.worldToLocal(
            hand.getWorldPosition(new Vector3()),
          );
          const leading = (i ? 1 : -1) === card.hand;
          assert.ok(
            local.distanceTo(new Vector3(0, leading ? -0.054 : 0.067, 0)) <
              1e-6,
          );
        }
      }
      const keeper = make("keep");
      pose(keeper, 0.45);
      checkRig(keeper);
    } else {
      const bowler = make("bowl");
      assert.ok(bowler.detailed);
      for (const ms of [-1350, -776, -365, -180, -55, 0, 90, 220, 550, 930]) {
        mod.exports.deliveryPose(bowler, ms, card.style !== "Pace");
        checkRig(bowler);
      }
    }
  }
});
test("Dhoni's bat raise and Ganguly's jersey wave use the articulated hands", () => {
  const dhoni = person(new Group(), teams[3], "DHONI", 7, "dhoni");
  const dada = person(new Group(), teams[1], "GANGULY", 99, "wave");
  assert.ok(dhoni.raising && dada.waving);
  for (const t of [0, 0.43, 1, 1.4, 2.7]) {
    mod.exports.batRaise(dhoni, t);
    mod.exports.wave(dada, t);
    checkRig(dhoni);
    checkRig(dada);
    const hand = dada.root.worldToLocal(
      dada.gloves[0].getWorldPosition(new Vector3()),
    );
    const anchor = new Vector3().fromBufferAttribute(
      dada.wave.cloth.geometry.attributes.position,
      dada.wave.w / 2,
    );
    assert.ok(hand.distanceTo(anchor) < 1e-6);
  }
});

test("All five bowlers plant the front foot, release at the flight origin and follow through without stretching", () => {
  const { deliveryPose, inHand, ballAt } = mod.exports;
  const pos = (o) => o.getWorldPosition(new Vector3());
  const cards = teams[0].players.filter((p) => p.role === "BWL");
  assert.equal(cards.length, 5);
  for (const card of cards) {
    const p = person(new Group(), teams[0], card.jersey, card.num, "bowl");
    const spin = card.style !== "Pace";
    const frame = (t) => deliveryPose(p, t, spin);
    const origin = new Vector3(
      ...ballAt(
        { spin, v: spin ? 22 : 38, line: 0.2, bounce: 4, vy: -3.5, turn: 0.1 },
        -9,
      ),
    );
    frame(0);
    const anchor = pos(p.boots[1]);
    assert.ok(anchor.y < 0.1);
    assert.ok(inHand(p).distanceTo(origin) < 1e-6);
    assert.ok(inHand(p).y > pos(p.head).y + 0.45);
    frame(spin ? -360 : -300);
    assert.ok(inHand(p).x < p.root.position.x - 0.25);
    assert.ok(p.boots.every((o) => pos(o).y > 0.15));
    frame(-190);
    assert.ok(pos(p.gloves[1]).y > pos(p.head).y);
    frame(-1);
    assert.ok(inHand(p).z < origin.z && inHand(p).distanceTo(origin) < 0.035);
    frame(150);
    assert.ok(pos(p.boots[0]).y > 0.65);
    assert.ok(pos(p.head).z > p.root.position.z + 0.32);
    let last;
    for (let t = -runUpMs(spin); t <= 930; t += 5) {
      frame(t);
      const points = [...p.gloves, ...p.boots, ...p.knees, p.head].map(pos);
      if (last)
        points.forEach((pt, i) =>
          assert.ok(
            pt.distanceTo(last[i]) < 0.16,
            card.name + " joint " + i + " at " + t,
          ),
        );
      last = points;
      if (t >= -65 && t <= 55)
        assert.ok(pos(p.boots[1]).distanceTo(anchor) < 1e-6);
      if (t >= -80 && t <= 45) {
        const upper = pos(p.elbows[0]).sub(pos(p.arms[0]));
        const fore = pos(p.gloves[0]).sub(pos(p.elbows[0]));
        assert.ok(upper.angleTo(fore) < 0.02);
        assert.ok(Math.abs(upper.length() - p.elbowRest.length()) < 1e-6);
        assert.ok(Math.abs(fore.length() - p.wristRest.length()) < 1e-6);
      }
    }
    // Rewind after a dismissal or switching the studio view.
    pose(p, 1, 0, 1);
    frame(0);
    assert.ok(inHand(p).distanceTo(origin) < 1e-6);
  }
});

test("Bumrah's portrait stays on the 3D head, including his fielding cap and wicket close-up", () => {
  const { bumrahTexture } = mod.exports;
  for (const mode of ["studio", "field", "bowl", "bumrah"]) {
    const p = person(new Group(), teams[2], "BUMRAH", 93, mode);
    const face = p.head.getObjectByName("Bumrah portrait");
    assert.equal(face.material.map, bumrahTexture);
    const { position, uv } = face.geometry.attributes;
    let min = 1,
      max = -1;
    for (let i = 0; i < position.count; i++) {
      assert.ok(uv.getX(i) > 0.39 && uv.getX(i) < 0.62);
      assert.ok(uv.getY(i) > 0.43 && uv.getY(i) < 0.96);
      min = Math.min(min, position.getZ(i));
      max = Math.max(max, position.getZ(i));
    }
    assert.ok(max - min > 0.09);
    checkRig(p);
  }
  const other = person(new Group(), teams[2], "CUMMINS", 30, "bowl");
  assert.ok(!other.head.getObjectByName("Bumrah portrait"));
});
test("Bumrah spreads both hands palm-up, holds his gaze, then returns to the delivery rig", () => {
  const { bumrahWicket, deliveryPose, inHand } = mod.exports;
  const p = person(new Group(), teams[2], "BUMRAH", 93, "bowl");
  const pos = (o) => o.getWorldPosition(new Vector3());
  deliveryPose(p, 1000);
  for (let t of [0, 0.17, 0.54, 0.85, 1.2, 1.85, 2.05, 3.4]) {
    bumrahWicket(p, t);
    checkRig(p);
    const [r, l] = p.gloves.map(pos);
    if (t < 0.1 || t > 3.3) assert.ok(l.x - r.x < 1);
    if (t >= 0.85 && t <= 2.05) {
      assert.ok(l.x - r.x > 1.45);
      assert.ok(l.y > r.y && r.y > 1.31);
      assert.ok(p.head.rotation.y < -0.31);
      for (const hand of p.gloves) {
        assert.ok(
          new Vector3(0, 0, 1).transformDirection(hand.matrixWorld).y > 0.8,
        );
      }
    }
  }
  deliveryPose(p, 0);
  assert.ok(inHand(p).distanceTo(new Vector3(0.39, 2.18, -9)) < 1e-6);
});
test("Collection, overarm release and keeper catch agree with the live rig across four directions", () => {
  const { fieldPlay, fieldBall, keeperPose } = mod.exports;
  const p = person(new Group(), teams[2], "CUMMINS", 30, "field");
  const keep = person(new Group(), teams[2], "DHONI", 7, "keep");
  for (const [x, z] of [
    [18, 0],
    [-12, 0],
    [0, -19],
    [0, 25],
  ]) {
    const stop = [x, 0.06, z];
    const a = {
      stop,
      hit: true,
      pickup: 2,
      back: 1.2,
      path: [[0, 0.37, 8.45], stop, ...Array(14).fill([0.21, 0.99, 11.21])],
    };
    const g = { res: a, duration: 2520, phase: "play", run: {} };
    const start = [x + 6, 0, z - 4];
    const at = (u) => {
      const { glove } = keeperPose(keep, g, 1, u * g.duration, 0, u);
      const state = fieldPlay(p, start, g, u, glove, false);
      const point = fieldBall(a, state, u);
      assert.ok(point.toArray().every(Number.isFinite));
      return { ...state, point };
    };
    const { grab, release } = at(0);
    at(grab * 0.5);
    const heading = new Vector3(0, 0, 1).applyQuaternion(p.root.quaternion);
    assert.ok(heading.dot(new Vector3(-6, 0, 4).normalize()) > 0.97);
    const pickup = at(grab);
    assert.ok(pickup.point.distanceTo(pickup.hand) < 1e-6);
    assert.ok(pickup.point.distanceTo(new Vector3(...stop)) < 0.14);
    checkRig(p);
    const sent = at(release);
    assert.ok(sent.point.y > 1.68);
    const caught = at(1);
    assert.ok(sent.point.distanceTo(caught.launch) < 1e-6);
    assert.ok(caught.point.distanceTo(caught.target) < 1e-6);
    assert.ok(caught.point.z > 10.06);
    for (const hand of keep.gloves)
      assert.ok(
        hand.getWorldPosition(new Vector3()).distanceTo(caught.point) < 0.15,
      );
    checkRig(keep);
    const direct = fieldPlay(p, start, g, 1, caught.target, true);
    assert.equal(fieldBall(a, direct, 1).z, 10.06);
  }
});
test("The official uses articulated arms and hands, and the wave uses a separate kit", () => {
  const u = person(new Group(), teams[1], "", 0, "ump");
  assert.deepEqual(
    [u.arms.length, u.elbows.length, u.gloves.length],
    [2, 2, 2],
  );
  pose(u, 0.5);
  checkRig(u);
  const p = person(new Group(), teams[1], "GANGULY", 99, "lords");
  for (let t of [0, 0.5, 1.6, 3.9]) {
    mod.exports.wave(p, t);
    checkRig(p);
  }
  assert.ok(p.wave && p.waving);
  const normal = person(new Group(), teams[1], "GANGULY", 99, "bat");
  assert.ok(!normal.waving && normal.blade);
});

test("Pace adds ten planted strides and spin starts close to the umpire", () => {
  const pos = (o) => o.getWorldPosition(new Vector3());
  for (const card of teams[0].players.filter((p) => p.role === "BWL")) {
    const p = person(new Group(), teams[0], card.jersey, card.num, "bowl");
    const spin = card.style !== "Pace";
    const frame = (t) => mod.exports.deliveryPose(p, t, spin);
    const begin = -runUpMs(spin);
    frame(begin - 2000);
    const start = p.root.position.clone();
    const distance = -10.06 - start.z;
    assert.ok(
      spin ? distance > 2.5 && distance < 3.2 : distance > 14 && distance < 16,
    );
    frame(begin);
    assert.ok(start.distanceTo(p.root.position) < 1e-6);
    let z = start.z;
    for (let t = begin + 10; t <= 0; t += 10) {
      frame(t);
      assert.ok(
        p.root.position.z >= z - 1e-6 && p.root.position.z - z < 0.062,
        card.name + " " + t,
      );
      z = p.root.position.z;
    }
    for (let t = begin + 290, i = 0; t <= -460; t += 200, i++) {
      // The slower spin gather moves its final running contact 20 ms earlier.
      const contact = spin && t === -460 ? -480 : t;
      frame(contact - 18);
      const foot = pos(p.boots[i % 2]);
      frame(contact + 18);
      assert.ok(
        foot.distanceTo(pos(p.boots[i % 2])) < 1e-5 && foot.y < 0.101,
        card.name + " plant " + t,
      );
    }
  }
});

test("Wicket pump sweeps down, closes into a fist and resets before the next ball", () => {
  const { fistPump, deliveryPose, inHand, pumpCamera, PerspectiveCamera } =
    mod.exports;
  for (const [name, num, spin] of [
    ["CUMMINS", 30, false],
    ["LEE", 58, false],
    ["NARINE", 74, true],
    ["SINGH", 3, true],
  ]) {
    const p = person(new Group(), teams[1], name, num, "bowl");
    const pos = (o) => o.getWorldPosition(new Vector3());
    deliveryPose(p, 1000, spin);
    const root = p.root.position.clone();
    for (const t of [0, 0.55, 1.29, 1.55, 1.64, 1.91, 2.45, 3.09, 3.44]) {
      fistPump(p, t);
      checkRig(p);
      const h = pos(p.gloves[0]),
        e = pos(p.elbows[0]);
      assert.deepEqual(root, p.root.position);
      assert.ok(p.pumpHands[0].palm.visible && !p.pumpHands[0].rest.visible);
      if (t === 0) assert.ok(h.y > 1.6 && !p.shout.visible);
      if (t === 1.29) assert.ok(e.y > 1.46 && e.z < pos(p.head).z);
      if (t === 1.91) assert.ok(h.y < 0.95);
      if (t > 3)
        assert.ok(
          h.y > e.y + 0.22 &&
            p.shout.visible &&
            p.pumpHands[0].fingers[0].tip.rotation.x < -1.5,
        );
      for (const aspect of [16 / 9, 4 / 3, 844 / 390, 390 / 844, 1, 1.02])
        for (const studio of [false, true]) {
          const { eye, focus, fov } = pumpCamera(p, t, aspect, studio);
          const cam = new PerspectiveCamera(
            fov + Math.max(0, 1.4 - aspect) * 22,
            aspect,
            0.045,
            480,
          );
          cam.position.copy(eye);
          cam.lookAt(focus);
          cam.updateMatrixWorld();
          for (const point of [
            pos(p.head).add(new Vector3(0, 0.17, 0)),
            h.clone(),
            e.clone(),
          ]) {
            point.project(cam);
            assert.ok(
              Math.abs(point.x) < 1 && Math.abs(point.y) < 1,
              JSON.stringify({ t, aspect, studio, point }),
            );
          }
        }
    }
    const hands = p.pumpHands;
    deliveryPose(p, 0, spin);
    assert.ok(
      !p.shout.visible && hands.every((x) => x.rest.visible && !x.palm.visible),
    );
    assert.ok(inHand(p).distanceTo(new Vector3(0.39, 2.18, -9)) < 1e-6);
    fistPump(p, 0);
    assert.equal(p.pumpHands, hands);
    assert.ok(!p.shout.visible);
  }
});

test("The diving batter keeps the handle in the glove and grounds the blade behind the crease", () => {
  const p = build("bat");
  const { divePose } = mod.exports;
  for (const hand of [-1, 1])
    for (const speed of [fieldSpeed(70) / 1000, fieldSpeed(99) / 1000]) {
      p.hand = hand;
      const d = {
        speed,
        finish: 3000,
        takeoff: 3000 - 5.2 / speed,
        groundAt: 3000 - 1.8 / speed,
      };
      for (let i = 0; i <= 20; i++) {
        const t = d.takeoff + ((d.groundAt - d.takeoff) * i) / 20;
        pose(p, t / 1000, 0.9);
        divePose(p, d, t);
        const toe = p.blade.localToWorld(new Vector3(0, 0.788, 0.026));
        const grip = p.gloves[1].getWorldPosition(new Vector3());
        assert.ok(
          grip.distanceTo(p.blade.getWorldPosition(new Vector3())) < 1e-5,
        );
        assert.ok(toe.y >= -1e-5);
        if (i === 20) {
          checkRig(p);
          assert.ok(toe.z > 8.84 && toe.y < 0.005);
          assert.ok(p.head.getWorldPosition(new Vector3()).y > 0.17);
          assert.ok(p.gloves[0].getWorldPosition(new Vector3()).y > 0.08);
        }
      }
    }
});

test("The shirt tapers at the waist in both the studio and match rigs", () => {
  for (const mode of ["studio", "bat", "bowl", "field", "keep"]) {
    const p = person(new Group(), teams[0], "TEST", 21, mode);
    p.root.updateMatrixWorld(true);
    let shirt;
    p.root.traverse((obj) => {
      if (obj.material?.map && obj.material.vertexColors) shirt = obj;
    });
    assert.ok(shirt, mode);
    const { position, color } = shirt.geometry.attributes;
    assert.equal(position.count, color.count);
    const v = new Vector3();
    let waist = 0,
      chest = 0;
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(shirt.matrixWorld);
      assert.ok(Number.isFinite(v.length()) && color.getX(i) > 0);
      if (Math.abs(v.y - 1.12) < 0.022) waist = Math.max(waist, Math.abs(v.x));
      if (Math.abs(v.y - 1.4) < 0.022) chest = Math.max(chest, Math.abs(v.x));
    }
    assert.ok(waist > 0.13 && waist < chest * 0.86, mode);
  }
});

test("Guards follow both shins during a drive and keep their shape", () => {
  for (const mode of ["bat", "keep", "field", "bowl"]) {
    const p = person(new Group(), teams[1], "TEST", 21, mode);
    for (const knee of p.knees) {
      const guard = knee.getObjectByName("Shin guard");
      if (mode === "field" || mode === "bowl") {
        assert.equal(guard, undefined);
        continue;
      }
      assert.equal(guard.parent, knee);
      assert.equal(guard.children.length, 1);
      const local = guard.position.clone();
      for (const drive of [0, 0.5, 1]) {
        if (mode === "bat") stance(p, { step: drive, drive });
        else pose(p, drive, 0.7);
        checkRig(p);
        const center = knee.worldToLocal(guard.getWorldPosition(new Vector3()));
        assert.ok(center.distanceTo(local) < 1e-6);
      }
    }
  }
});
