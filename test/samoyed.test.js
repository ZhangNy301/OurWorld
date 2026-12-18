import test from "node:test";
import assert from "node:assert/strict";
import { spawn, world } from "../shared/world.js";
import {
  act,
  step,
  place,
  prepare,
  expedition,
  distance,
} from "../shared/echo.js";
const map = world(87122),
  layout = place(map);
function room() {
  const w = expedition(layout),
    p = prepare({ ...spawn(), id: 1 }),
    q = prepare({ ...spawn(2), id: 2 }),
    party = [p, q];
  function advance(n, people = party) {
    for (let i = 0; i < n; i++) step(map, layout, w, people, 0.025);
  }
  function command(player, action) {
    act(map, layout, w, player, party, action);
  }
  return { p, q, w, advance, command };
}
test("an island without a dog upgrades in place, the nearest player can pet it but not steal it", () => {
  const { p, q, w, advance, command } = room();
  delete w.dog;
  w.victory = 3;
  advance(1);
  assert.equal(w.victory, 3);
  assert.deepEqual([w.dog.x, w.dog.z], [1, 3]);
  p.x = 80;
  command(p, "buddy");
  assert.equal(w.dog.owner, 0);
  p.x = 0;
  advance(15);
  command(p, "buddy");
  command(q, "buddy");
  assert.equal(w.dog.owner, 1);
  advance(15);
  command(q, "pat");
  assert.equal(w.dog.turn, 2);
  command(p, "buddy");
  assert.equal(w.dog.owner, 0);
  advance(15);
  command(q, "buddy");
  assert.equal(w.dog.owner, 2);
  advance(480, [p]);
  advance(2, [p]);
  assert.deepEqual([w.dog.owner, w.dog.x, w.dog.z], [0, 1, 3]);
});
test("fetch returns a ball, stays out of inventory and cannot target another layer", () => {
  const { p, q, w, advance, command } = room();
  q.cave = true;
  command(q, "pat");
  assert.equal(w.dog.joy, 0);
  command(p, "fetch");
  assert.ok(w.dog.ball);
  let caught = false;
  for (let i = 0; i < 160; i++) {
    advance(1);
    caught ||= !!w.dog.ball?.caught;
  }
  assert.ok(caught && !w.dog.ball && w.dog.joy > 0);
  assert.ok(distance(w.dog, p) < 1.55);
  assert.equal(p.hero.ore, 0);
  advance(1240);
  assert.deepEqual([w.dog.x, w.dog.z], [1, 3]);
});
test("catch up after gliding, swim and wait without activating dungeon plates", () => {
  const { p, w, advance, command } = room();
  command(p, "buddy");
  p.x = 0;
  p.z = -37;
  p.y = -1.03;
  advance(40);
  assert.ok(w.dog.swim && distance(w.dog, p) < 3);
  Object.assign(p, { x: 0, y: 0, z: 13, cave: true });
  advance(40);
  assert.ok(w.dog.cave && distance(w.dog, p) < 3);
  command(p, "buddy");
  Object.assign(w.dog, { x: 4, z: 3 });
  Object.assign(p, { x: -4, z: 3 });
  advance(5);
  assert.equal(w.open, false);
  advance(1200);
  assert.ok(!w.dog.cave && !w.dog.owner);
});
