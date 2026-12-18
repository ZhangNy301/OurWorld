import { test } from "node:test";
import assert from "node:assert/strict";
import { world, spawn } from "../shared/world.js";
import {
  place,
  expedition,
  prepare,
  walk,
  step,
  act,
  boss,
  fire,
  guide,
  plates,
  distance,
  tide,
  weather,
} from "../shared/echo.js";

const map = world(87122),
  L = place(map);
function start() {
  const p = prepare(spawn()),
    w = expedition(L),
    party = [p];
  function at({ x, z }) {
    Object.assign(p, { x, z, y: p.cave ? 0 : map.height(x, z), vy: 0 });
  }
  function go(n, keys = {}) {
    for (let i = 0; i < n; i++) {
      walk(map, w, p, keys, 0.025);
      step(map, L, w, party, 0.025);
    }
  }
  function doIt(action) {
    act(map, L, w, p, party, action);
  }
  function use(s) {
    at(s);
    doIt("use");
    go(12);
  }
  return { w, p, party, at, go, doIt, use };
}
test("campaign checkpoints, cook, forge, push both weights, fight with bow and sword, hand in once", () => {
  const { p, w, at, go, use, doIt } = start();
  use(guide);
  assert.equal(p.hero.quest, 1);
  use(L.nodes[0]);
  use(L.nodes[0]);
  assert.equal(p.hero.fruit, 1);
  use(L.nodes[1]);
  use(fire);
  assert.equal(p.hero.meal, 3);
  use(L.nodes[2]);
  use(L.nodes[5]);
  doIt("craft");
  assert.equal(p.hero.level, 1);
  use(L.gate);
  assert.equal(p.cave, true);
  at({ x: 0, z: 2 });
  go(36, { f: 1, yaw: 0 });
  assert.ok(p.z > 0.6);
  for (const b of w.boxes) {
    use({ x: b.x, z: b.z + 1.7 });
    go(90);
  }
  assert.ok(w.open);
  at({ x: 0, z: 1 });
  go(50, { f: 1, yaw: 0 });
  assert.ok(p.z < 0);
  const e = boss(w);
  doIt("equip");
  for (let i = 0; i < 4; i++) {
    p.yaw = Math.atan2(e.x - p.x, p.z - e.z);
    doIt("hit");
    go(28);
  }
  assert.ok(e.hp < e.max && e.hp > 0);
  doIt("equip");
  for (let i = 0; i < 40 && !e.dead; i++) {
    if (p.hero.hp < 70) doIt("eat");
    p.yaw = Math.atan2(e.x - p.x, p.z - e.z);
    if (distance(p, e) < 3.5) doIt("hit");
    go(18, { yaw: p.yaw, f: distance(p, e) > 3.5 ? 1 : 0 });
  }
  assert.ok(e.dead);
  assert.equal(w.victory, 1);
  use({ x: 0, z: -13 });
  assert.equal(p.cave, false);
  use(guide);
  assert.equal(p.hero.crowns, 1);
  assert.equal(p.hero.quest, 3);
  use(L.gate);
  use({ x: 0, z: -13 });
  assert.equal(p.cave, true);
});
test("dual plates, shield, evasion, revive and shared tide", () => {
  const { w, p, party, go, at, doIt } = start();
  const q = prepare(spawn(2));
  party.push(q);
  Object.assign(q, plates[0], { cave: true, y: 0 });
  p.cave = true;
  at(plates[1]);
  go(1);
  assert.ok(w.open);
  at({ x: 0, z: -11 });
  const e = boss(w);
  e.wind = 0.01;
  e.radius = 5;
  go(1, { guard: true });
  assert.equal(p.hero.hp, 95);
  go(25);
  e.wind = 0.01;
  doIt("roll");
  go(2);
  assert.equal(p.hero.hp, 95);
  Object.assign(q, { x: p.x, z: p.z });
  q.hero.hp = 0;
  doIt("use");
  assert.equal(q.hero.hp, 50);
  go(15);
  doIt("home");
  w.time = 208;
  at(L.fall);
  assert.ok(tide(w));
  doIt("use");
  assert.ok(!tide(w));
  assert.equal(q.hero.ore, 1);
  assert.equal(weather({ ...w, time: 139 }), "阵雨");
});
test("the lookout requires climbing, logs require vaulting", () => {
  const { p, at, go } = start();
  at({ x: 0, z: 9 });
  go(22, { f: 1, yaw: Math.PI });
  assert.ok(p.z < 10);
  go(45, { f: 1, yaw: Math.PI, climb: true });
  assert.ok(p.z > 10 && p.y > 9);
  at({ x: 6, z: 4 });
  go(24, { f: 1, yaw: Math.PI });
  assert.ok(p.z < 6);
  go(19, { f: 1, yaw: Math.PI, climb: true });
  assert.ok(p.z > 6.5);
});

test("bell strikes fixed locations, waits for looters, then resets the dungeon", () => {
  const { p, w, at, go } = start();
  p.cave = true;
  w.open = true;
  at({ x: 0, z: -3 });
  const e = boss(w);
  go(1);
  e.nextEcho = 0;
  go(1);
  assert.equal(e.marks.length, 1);
  at({ x: 8, z: -2 });
  go(64);
  assert.equal(p.hero.hp, 100);
  assert.equal(e.marks.length, 0);
  e.nextEcho = 0;
  go(66);
  assert.equal(p.hero.hp, 78);
  e.dead = 0.01;
  go(8);
  assert.ok(w.open && e.dead);
  p.cave = false;
  go(1);
  assert.ok(!w.open && !e.dead && !e.awake);
});
