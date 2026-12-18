import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { start } from "../server/index.js";
test(
  "five players, auth boundaries, voting, disconnect and restart",
  { timeout: 20000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), "ow-"));
    let app, origin;
    async function boot() {
      app = start({ dir, port: 0, limit: 5 });
      await once(app.server, "listening");
      origin = "http://127.0.0.1:" + app.server.address().port;
    }
    async function shutdown() {
      const closed = once(app.server, "close");
      app.stop();
      await closed;
    }
    await boot();
    t.after(async () => {
      if (app.server.listening) await shutdown();
      rmSync(dir, { recursive: true, force: true });
    });
    function request(path, cookie = "", body, site = origin) {
      return fetch(origin + "/api/" + path, {
        headers: { cookie, origin: site, "Content-Type": "application/json" },
        method: body ? "POST" : "GET",
        body: JSON.stringify(body),
      });
    }
    const cookies = [],
      clients = [];
    function connect(cookie) {
      const ws = new WebSocket(origin.replace("http", "ws") + "/live", {
        origin,
        headers: { cookie },
      });
      const msgs = [];
      ws.on("message", (m) => msgs.push(JSON.parse(m)));
      clients.push({ ws, msgs });
      return ws;
    }
    const credentials = (i, invite) => ({
      name: "冒险者" + i,
      password: "correct-phrase-" + i,
      invite,
    });
    const code = app.store.invite(true);
    assert.equal(
      (await request("login", "", credentials(0, code), "https://other.test"))
        .status,
      403,
    );
    const registrations = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        request("login", "", credentials(i, i ? app.store.invite() : code)),
      ),
    );
    for (const [i, r] of registrations.entries()) {
      assert.equal(r.status, 200);
      cookies.push(r.headers.get("set-cookie").split(";")[0]);
      if (i < 5) {
        const ws = connect(cookies[i]);
        await once(ws, "message");
      }
    }
    assert.equal(
      (await request("login", "", credentials(8, code))).status,
      401,
    );
    assert.equal((await request("invite", cookies[1], {})).status, 403);
    assert.equal((await request("invite", cookies[0], {})).status, 200);
    assert.equal((await request("ideas")).status, 403);
    assert.equal((await once(connect(cookies[5]), "close"))[0], 4003);
    assert.equal((await once(connect(cookies[0]), "close"))[0], 4001);
    const a = clients[0];
    a.ws.send(
      JSON.stringify({ x: 440, z: 120, f: -1, r: 0, yaw: 0, run: true }),
    );
    await new Promise((r) => setTimeout(r, 440));
    for (const { msgs } of clients.slice(0, 5)) {
      const s = msgs.at(-1).players;
      assert.equal(s.length, 5);
      assert.equal(new Set(s.map((x) => x.name)).size, 5);
      assert.ok(
        s[0].z > a.msgs[0].state.z + 1 && s[0].z < a.msgs[0].state.z + 6,
      );
      assert.equal(s[0].x, a.msgs[0].state.x);
    }
    await request("ideas", cookies[3], { title: "滑翔", body: "从峰顶出发" });
    await request("vote", cookies[1], { id: 1 });
    const rows = await (await request("ideas", cookies[0])).json();
    assert.equal(rows[0].votes, 1);
    assert.equal((await request("publish", cookies[2], { id: 1 })).status, 403);
    const manager = await request("login", "", credentials(0, ""));
    const otherSession = manager.headers.get("set-cookie").split(";")[0];
    await request("logout", otherSession, {});
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(a.ws.readyState, 1);
    const seed = app.store.world.seed;
    await shutdown();
    await boot();
    assert.equal(app.store.world.seed, seed);
    assert.equal(
      (await (await request("ideas", cookies[1])).json())[0].mine,
      1,
    );
    const ws = connect(cookies[0]),
      hello = JSON.parse((await once(ws, "message"))[0]);
    assert.ok(hello.state.z > 3);
    assert.equal((await request("logout", cookies[0], {})).status, 200);
    assert.equal((await request("ideas", cookies[0])).status, 403);
  },
);
