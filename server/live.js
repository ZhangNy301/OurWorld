import { WebSocketServer } from "ws";
import {
  place,
  expedition,
  prepare,
  walk,
  step,
  act,
  actions,
} from "../shared/echo.js";
import { world, spawn } from "../shared/world.js";
export function live(server, store, auth, origin, limit, cookie) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 }),
    peers = new Map(),
    map = world(store.world.seed);
  const L = place(map);
  store.db.exec(
    "CREATE TABLE IF NOT EXISTS bell(id INTEGER PRIMARY KEY, state TEXT)",
  );
  const row = store.one("SELECT state FROM bell WHERE id=1");
  const w = row ? JSON.parse(row.state) : expedition(L);
  const party = () => Array.from(peers.values(), (a) => a.p);
  let hour = store.world.hour;
  function save(peer) {
    store.run(
      "UPDATE users SET pos=? WHERE id=?",
      JSON.stringify(peer.p),
      peer.id,
    );
  }
  function checkpoint() {
    store.db.exec("BEGIN");
    try {
      for (const peer of peers.values()) save(peer);
      store.run("UPDATE world SET hour=?", hour);
      store.run("INSERT OR REPLACE INTO bell VALUES(1,?)", JSON.stringify(w));
      store.db.exec("COMMIT");
    } catch (e) {
      store.db.exec("ROLLBACK");
      throw e;
    }
  }
  server.on("upgrade", (req, socket, head) => {
    const user = auth(req);
    if (req.url !== "/live" || !user || !origin(req)) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.on("error", () => ws.terminate());
      if (peers.has(user.id))
        return ws.close(4001, "该角色已经在线，请先关闭原窗口");
      if (peers.size >= limit)
        return ws.close(4003, "当前营地已满，请稍后再试");
      const p = user.pos ? JSON.parse(user.pos) : spawn(user.id);
      prepare(p);
      p.id = user.id;
      const peer = {
        session: cookie(req),
        id: user.id,
        name: user.name,
        p,
        ws,
        keys: {},
        seq: 0,
        held: 0,
        last: Date.now(),
        count: 0,
      };
      peers.set(user.id, peer);
      ws.send(
        JSON.stringify({
          type: "hello",
          id: user.id,
          state: p,
          adventure: w,
          seed: map.seed,
          hour,
        }),
      );
      ws.on("message", (buf) => {
        if (++peer.count > 100) return ws.close(4003, "请求太频繁");
        let a;
        try {
          a = JSON.parse(buf.toString());
        } catch {
          return;
        }
        if (Number.isSafeInteger(a?.ping)) {
          ws.send(JSON.stringify({ pong: a.ping }));
          return;
        }
        if (actions.includes(a?.action)) {
          if (Date.now() - (peer.lastAction || 0) < 55) return;
          peer.lastAction = Date.now();
          act(map, L, w, p, party(), a.action);
          return;
        }
        if (a?.home === true) {
          act(map, L, w, p, party(), "home");
          peer.keys = {};
          return;
        }
        if (
          !a ||
          ![a.f, a.r, a.yaw].every(Number.isFinite) ||
          Math.abs(a.f) > 1 ||
          Math.abs(a.r) > 1 ||
          Math.abs(a.yaw) > 1e7
        )
          return;
        if (a.seq !== undefined) {
          if (!Number.isSafeInteger(a.seq) || a.seq <= peer.seq) return;
          peer.seq = a.seq;
          peer.held = 0;
        }
        peer.keys = {
          f: a.f,
          r: a.r,
          climb: a.climb === true,
          guard: a.guard === true,
          wing: a.wing === true,
          run: a.run === true,
          yaw: a.yaw,
          jump: peer.keys.jump || a.jump === true,
        };
        peer.last = Date.now();
      });
      ws.on("close", () => {
        if (peers.get(user.id) === peer) {
          checkpoint();
          peers.delete(user.id);
        }
      });
      let alive = true;
      ws.on("pong", () => (alive = true));
      peer.heartbeat = () => {
        if (!alive || !auth(req)) return ws.terminate();
        alive = false;
        ws.ping();
      };
    });
  });
  let tick = 0,
    lastTick = performance.now(),
    peak = 0,
    lag = 0;
  const timer = setInterval(() => {
    const now = performance.now();
    if (!peers.size) {
      lastTick = now;
      return;
    }
    peak = Math.max(peak, now - lastTick - 25);
    lastTick = now;
    if (tick % 40 === 0) {
      lag = Math.round(peak);
      peak = 0;
    }
    hour = (hour + 1 / 2400) % 24;
    tick++;
    const players = [];
    for (const a of peers.values()) {
      if (Date.now() - a.last > 500) a.keys = {};
      walk(map, w, a.p, a.keys, 1 / 40);
      a.held++;
      a.keys.jump = false;
      if (tick % 40 === 0) a.count = 0;
      if (tick % 800 === 0) a.heartbeat();
    }
    step(map, L, w, party(), 1 / 40);
    if (tick % 2 === 0) {
      for (const a of peers.values())
        players.push({
          ...a.p,
          seq: a.seq,
          held: a.held,
          id: a.id,
          name: a.name,
        });
      const payload = JSON.stringify(
        { players, hour, lag, adventure: tick % 4 === 0 ? w : undefined },
        (key, v) =>
          typeof v === "number" && !Number.isInteger(v)
            ? Math.round(v * 1000) / 1000
            : v,
      );
      for (const { ws } of peers.values())
        if (ws.readyState === 1 && ws.bufferedAmount < 65536) ws.send(payload);
    }
    if (tick % 200 === 0) checkpoint();
  }, 25);
  return {
    peers,
    stop() {
      clearInterval(timer);
      checkpoint();
      for (const { ws } of peers.values()) ws.terminate();
      peers.clear();
      wss.close();
    },
  };
}
