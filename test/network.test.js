import { test } from "node:test";
import assert from "node:assert/strict";
import { prediction } from "../public/prediction.js";
import { prepare, walk, home } from "../shared/echo.js";
import { spawn } from "../shared/world.js";

const map = { height: () => 4.8, blocked: () => false, shrines: [] };
function setup() {
  const p = prepare(spawn());
  return { p, net: prediction(map), server: structuredClone(p) };
}
for (const delay of [40, 80, 104])
  test(
    "running and stopping with " +
      delay * 25 +
      " ms RTT, including burst delivery",
    () => {
      const { p, net, server } = setup(),
        queue = [];
      let command,
        held = 0,
        maxError = 0,
        backwards = 0;
      const view = { ...p };
      for (let i = 0; i < 360; i++) {
        const time = i / 40;
        if (i % 2 === 0) {
          command = net.input(
            { f: i < 160 ? 1 : 0, r: 0, run: true, yaw: 0 },
            time,
          );
          held = 0;
        }
        if (i < 125 || i > 151) {
          while (queue.length && queue[0].due <= i)
            net.receive(queue.shift().snapshot);
        }
        net.reconcile(p, {}, time);
        walk(map, {}, server, command, 0.025);
        walk(map, {}, p, command, 0.025);
        held++;
        if (i % 2 === 1)
          queue.push({
            due: i + 1 + delay,
            snapshot: { ...structuredClone(server), seq: command.seq, held },
          });
        const last = view.z;
        net.display(p, 0.025, view);
        if (view.z - last > 0.01) backwards++;
        maxError = Math.max(maxError, Math.abs(view.z - server.z));
      }
      assert.equal(backwards, 0);
      assert.ok(maxError < 0.01, String(maxError));
    },
  );
test("late correction is visual only, superseded packets and explicit home are handled", () => {
  const { p, net, server } = setup();
  net.input({ f: 0, r: 0, yaw: 0 }, 0);
  net.input({ f: 0, r: 0, yaw: 0 }, 0.05);
  const prev = p.x;
  net.receive({ ...server, x: prev + 12, seq: 2, held: 2 });
  net.receive({ ...server, x: prev - 12, seq: 1, held: 2 });
  net.reconcile(p, {}, 0.1);
  assert.equal(p.x, prev + 12);
  assert.ok(Math.abs(net.display(p, 0.025, {}).x - prev) < 0.16);
  home(server);
  net.receive({ ...server, seq: 2, held: 4 });
  net.reconcile(p, {}, 0.15);
  assert.equal(net.display(p, 0.025, {}).x, prev);
  net.reset();
  assert.equal(net.input({ f: 1 }, 0).seq, 1);
});
test("expired prediction history still accepts authoritative position and damage", () => {
  const { p, net, server } = setup();
  for (let i = 0; i < 160; i++) net.input({ f: 0, r: 0, yaw: 0 }, i * 0.05);
  server.hero.hp = 53;
  net.receive({ ...server, x: 8, seq: 2, held: 1 });
  net.reconcile(p, {}, 8);
  assert.equal(p.hero.hp, 53);
  assert.equal(p.x, 8);
});
