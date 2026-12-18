import { test } from "node:test";
import assert from "node:assert/strict";
import { start } from "../server/index.js";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { spawn, world } from "../shared/world.js";
import { place, plates } from "../shared/echo.js";
import { setTimeout as pause } from "node:timers/promises";

test(
  "legacy characters enter, open the shared gate, reconnect and survive a server restart",
  { timeout: 18000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), "ow-coop-"));
    let app, origin;
    async function boot() {
      app = start({ dir, port: 0 });
      await once(app.server, "listening");
      origin = "http://127.0.0.1:" + app.server.address().port;
    }
    async function stop() {
      const done = once(app.server, "close");
      app.stop();
      await done;
    }
    await boot();
    t.after(async () => {
      if (app.server.listening) await stop();
      rmSync(dir, { recursive: true, force: true });
    });
    const map = world(app.store.world.seed),
      L = place(map);
    async function connect(cookie) {
      const ws = new WebSocket(origin.replace("http", "ws") + "/live", {
        origin,
        headers: { cookie: "ow_session=" + cookie },
      });
      const peer = { ws, send: (data) => ws.send(JSON.stringify(data)) };
      ws.on("message", (raw) => {
        const data = JSON.parse(raw);
        if (data.adventure) peer.w = data.adventure;
        if (data.players) peer.players = data.players;
        if (data.type === "hello") peer.hello = data;
      });
      await once(ws, "message");
      return peer;
    }
    const cookies = [],
      clients = [];
    for (let i = 0; i < 2; i++) {
      const ticket = await app.store.login({
        name: "crew" + i,
        password: "simulation-only",
        invite: app.store.invite(),
      });
      cookies.push(ticket);
      const old = {
        ...spawn(),
        ...L.gate,
        y: map.height(L.gate.x, L.gate.z),
        seals: 5,
      };
      app.store.run(
        "UPDATE users SET pos=? WHERE id=?",
        JSON.stringify(old),
        i + 1,
      );
      clients.push(await connect(ticket));
    }
    async function until(fn) {
      for (let n = 0; n < 80; n++) {
        if (fn()) return;
        await pause(50);
      }
      assert.fail("timed out waiting for shared state");
    }
    // Both clients have old saves by the gate. Return to camp, interact, then resume there.
    const before = clients.map((c) => ({ ...c.hello.state }));
    for (const c of clients) c.send({ home: true });
    await until(() =>
      clients.every(
        (c) =>
          c.players?.length === 2 &&
          c.players.every((p) => Math.abs(p.z - 2) < 0.1),
      ),
    );
    clients[0].send({ action: "buddy", owner: 2 });
    await until(() => clients.every((c) => c.w.dog?.owner === 1));
    clients[1].send({ action: "buddy" });
    await until(() => clients[1].players[1].hero.msg?.includes("同伴"));
    assert.equal(clients[1].w.dog.owner, 1);
    await pause(400);
    clients[1].send({ action: "pat" });
    await until(() =>
      clients.every((c) => c.w.dog.turn === 2 && c.w.dog.portrait),
    );
    clients[0].send({ action: "fetch" });
    await until(() => clients.every((c) => c.w.dog.ball?.caught));
    await until(() =>
      clients.every((c) => !c.w.dog.ball && c.w.dog.turn === 1),
    );
    for (let i = 0; i < 2; i++) {
      const { x, y, z } = before[i];
      Object.assign(app.room.peers.get(i + 1).p, { x, y, z });
    }
    for (const c of clients) c.send({ action: "use" });
    await until(() =>
      clients.every(
        (c) => c.players?.length === 2 && c.players.every((p) => p.cave),
      ),
    );
    await until(() =>
      clients.every((c) => c.w.dog.cave && c.w.dog.owner === 1),
    );
    clients[0].send({ seq: 7, f: 0, r: 0, yaw: 0 });
    await until(() =>
      clients[0].players.some((p) => p.id === 1 && p.seq === 7 && p.held >= 1),
    );
    // Walk around the two boxes using ordinary input messages from both clients.
    async function steer(c, id, target) {
      await until(() => {
        const p = c.players.find((q) => q.id === id);
        const arrived = Math.hypot(p.x - target.x, p.z - target.z) < 0.55;
        c.send({
          f: arrived ? 0 : 1,
          r: 0,
          yaw: Math.atan2(target.x - p.x, p.z - target.z),
        });
        return arrived;
      });
    }
    await Promise.all(
      clients.map(async (c, i) => {
        await steer(c, i + 1, { x: 0, z: 3 });
        await steer(c, i + 1, plates[i]);
      }),
    );
    await until(() => clients.every((c) => c.w.open));
    clients[0].send({ action: "equip" });
    await until(() => clients[1].players[0].hero.weapon === "bow");
    clients[0].ws.close();
    await once(clients[0].ws, "close");
    await until(() => !app.room.peers.has(1));
    const re = await connect(cookies[0]);
    assert.ok(re.w.open && re.hello.state.cave);
    assert.equal(re.w.dog.owner, 1);
    await stop();
    await boot();
    const back = await connect(cookies[0]);
    assert.ok(back.w.open && back.hello.state.cave);
    assert.equal(back.hello.state.hero.weapon, "bow");
    assert.equal(back.hello.state.seals, 5);
    assert.equal(back.hello.seed, map.seed);
    assert.equal(back.w.dog.owner, 1);
  },
);
