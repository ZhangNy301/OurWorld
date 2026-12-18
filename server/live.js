import { WebSocketServer } from "ws";
import { world, move, spawn } from "../shared/world.js";
export function live(server, store, auth, origin, limit, cookie) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 }),
    peers = new Map(),
    map = world(store.world.seed);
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
      const peer = {
        session: cookie(req),
        id: user.id,
        name: user.name,
        p,
        ws,
        keys: {},
        last: Date.now(),
        count: 0,
      };
      peers.set(user.id, peer);
      ws.send(
        JSON.stringify({
          type: "hello",
          id: user.id,
          state: p,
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
        if (a?.home === true) {
          Object.assign(p, spawn(user.id), { seals: p.seals, tired: false });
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
        peer.keys = {
          f: a.f,
          r: a.r,
          wing: a.wing === true,
          run: a.run === true,
          yaw: a.yaw,
          jump: peer.keys.jump || a.jump === true,
        };
        peer.last = Date.now();
      });
      ws.on("close", () => {
        if (peers.get(user.id) === peer) {
          save(peer);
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
  let tick = 0;
  const timer = setInterval(() => {
    if (!peers.size) return;
    hour = (hour + 1 / 2400) % 24;
    tick++;
    const players = [];
    for (const a of peers.values()) {
      if (Date.now() - a.last > 500) a.keys = {};
      move(map, a.p, a.keys, 1 / 40);
      a.keys.jump = false;
      if (tick % 40 === 0) a.count = 0;
      if (tick % 800 === 0) a.heartbeat();
      players.push({ ...a.p, id: a.id, name: a.name });
    }
    if (tick % 2 === 0) {
      const payload = JSON.stringify({ players, hour });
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
