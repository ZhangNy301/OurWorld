import { test } from "node:test";
import assert from "node:assert/strict";
import { world, spawn, move } from "../shared/world.js";
test("seed replay, safe camp, peaks and coast", () => {
  const map = world(141);
  assert.deepEqual(map.grid, world(141).grid);
  assert.notDeepEqual(map.grid, world(142).grid);
  assert.ok(Math.max(...map.grid) > 60);
  assert.ok(map.height(-495, 495) < 0);
  for (let i = 1; i <= 6; i++) {
    const { x, z } = spawn(i);
    assert.ok(!map.blocked(x, z));
    assert.ok(Math.abs(map.height(x, z) - 4.8) < 0.01);
  }
});
test("run, jump, land, swim, edge, solid tent", () => {
  const m = world(1),
    p = spawn();
  move(m, p, { jump: true }, 0.025);
  assert.ok(p.y > 4.9);
  for (let i = 0; i < 48; i++) move(m, p, {}, 0.025);
  assert.equal(p.vy, 0);
  const q = { ...p };
  for (let i = 0; i < 14; i++) {
    move(m, p, { f: -1 }, 0.025);
    move(m, q, { f: -1, run: true }, 0.025);
  }
  assert.ok(q.z > p.z);
  assert.ok(m.blocked(-5, -4));
  Object.assign(q, { x: 0, z: m.river(0), y: 0 });
  for (let i = 0; i < 30; i++) move(m, q, {}, 0.025);
  assert.ok(q.swim);
  Object.assign(q, { x: 499.99, z: 490 });
  move(m, q, { r: 1 }, 0.025);
  assert.equal(q.x, 500);
});
