import test from "node:test";
import assert from "node:assert/strict";
import { Group, Vector3 } from "three";
import { stance } from "../src/stance.js";
import { batRaise } from "../src/dhoni.js";
import { pool } from "../src/roster.js";
const v = (...xyz) => new Vector3(...xyz);
function rig(hand) {
  function joint(parent, ...xyz) {
    const obj = new Group();
    parent.add(obj);
    obj.position.set(...xyz);
    return obj;
  }
  const root = new Group(),
    body = joint(root, 0, 0.91, 0);
  const p = {
    hand,
    root,
    body,
    hips: joint(root, 0, 0.89, 0),
    head: joint(body, 0, 0.687, 0.014),
    blade: joint(body, 0, 0, 0),
    arms: [],
    elbows: [],
    gloves: [],
    forearms: [],
    legs: [],
    knees: [],
    boots: [],
  };
  for (const s of [-1, 1]) {
    const arm = joint(body, s * 0.222, 0.436, 0),
      elbow = joint(arm, 0, -0.255, 0.018);
    p.arms.push(arm);
    p.elbows.push(elbow);
    p.forearms.push(joint(elbow, 0, 0, 0));
    p.gloves.push(joint(elbow, 0, -0.266, 0.139));
    const thigh = joint(root, s * 0.114, 0.91, 0),
      knee = joint(thigh, 0, -0.43, 0.052);
    p.legs.push(thigh);
    p.knees.push(knee);
    p.boots.push(joint(knee, 0, -0.384, -0.052));
  }
  return p;
}
function inBat(p, node) {
  return p.blade.worldToLocal(node.getWorldPosition(v()));
}
function grip(p) {
  for (let i = 0; i < 2; i++) {
    const front = (i ? 1 : -1) === p.hand;
    assert.ok(
      inBat(p, p.gloves[i]).distanceTo(v(0, front ? -0.074 : 0.053, 0)) < 1e-6,
    );
  }
}
test("Raised guards mirror with a level gaze and stationary soles throughout the pickup", () => {
  for (const card of pool.filter((p) => p.role === "BAT")) {
    const p = rig(card.hand);
    for (const lift of [0, 0.25, 0.7, 1]) {
      stance(p, { lift });
      grip(p);
      const toe = p.blade.localToWorld(v(0, 0.79, 0)),
        handle = p.blade.getWorldPosition(v());
      assert.ok(toe.y > handle.y + 0.2 && toe.z < handle.z - 0.6);
      assert.ok(handle.x * p.hand < -0.4);
      assert.ok(p.head.getWorldDirection(v()).z > 0.985);
      for (const boot of p.boots) {
        const pos = boot.getWorldPosition(v());
        assert.ok(Math.abs(pos.y - 0.107) < 1e-6);
        assert.ok(Math.abs(Math.abs(pos.z) - 0.247) < 1e-6);
        assert.ok(Math.abs(boot.getWorldDirection(v()).y) < 1e-6);
      }
    }
  }
});
test("Contact sample lies on the bat for both hands, varying lines and heights", () => {
  for (const h of [-1, 1]) {
    const p = rig(h);
    for (const x of [-0.75, -0.2, 0, 0.45, 0.75])
      for (const y of [0.11, 0.64, 1.08, 1.57]) {
        const contact = v(x - 0.313 * h, y, 0.58);
        for (const drive of [0, 0.35, 0.65, 0.9, 1]) {
          stance(p, { step: 1, lift: 1, drive, contact });
          grip(p);
        }
        const pt = p.blade.worldToLocal(contact.clone());
        assert.ok(
          Math.hypot(pt.x, pt.z) < 1e-6 && pt.y >= 0.14 && pt.y <= 0.7945,
        );
      }
  }
});
test("Bat raise keeps both gloves attached through the forward point, lift and recovery", () => {
  const p = rig(1);
  for (let frame = 0; frame < 104; frame++) {
    batRaise(p, frame / 30);
    const onGrip = inBat(p, p.gloves[1]),
      onBlade = inBat(p, p.gloves[0]);
    assert.ok(onGrip.length() < 0.01);
    assert.ok(
      Math.hypot(onBlade.x, onBlade.z) < 1e-6 &&
        onBlade.y >= 0.35 &&
        onBlade.y <= 0.41,
    );
    const dir = p.blade
      .localToWorld(v(0, -1, 0))
      .sub(p.blade.getWorldPosition(v()));
    if (frame === 19) assert.ok(dir.z > 0.75);
    if (frame === 37) assert.ok(dir.y > 0.94);
  }
});
