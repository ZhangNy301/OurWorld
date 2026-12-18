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
test("legacy position unlocks wind platforms, launches, glides and recovers", () => {
  const m = world(87122),
    p = spawn();
  delete p.energy;
  delete p.seals;
  for (const [i, s] of m.shrines.entries()) {
    Object.assign(p, { x: s.x, y: s.y, z: s.z, vy: 0 });
    move(m, p, { jump: true }, 0.025);
    assert.equal(p.seals, (2 << i) - 1);
    assert.ok(p.vy > 30);
    for (let j = 0; j < 95; j++) move(m, p, { wing: true }, 0.025);
    assert.ok(p.glide && p.y > s.y + 20 && p.energy < 100);
    const prev = p.energy;
    for (let j = 0; j < 30; j++) move(m, p, { wing: true, f: 1 }, 0.025);
    assert.ok(p.energy < prev && p.z < s.z - 8);
    for (let j = 0; j < 240; j++) move(m, p, {}, 0.025);
    assert.ok(!p.glide && p.energy === 100);
  }
});
test("all three seals unlock a charged jump away from the platforms", () => {
  const m = world(87122),
    p = spawn();
  p.seals = 7;
  move(m, p, { run: true, jump: true }, 0.025);
  assert.ok(p.vy > 20 && p.energy < 60);
});
