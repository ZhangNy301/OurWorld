import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { storage } from "./store.js";
import { live } from "./live.js";
import { fileURLToPath } from "node:url";
const files = new Map();
for (const f of [
  "index.html",
  "app.js",
  "game.js",
  "prediction.js",
  "art.js",
  "land.js",
  "trail.js",
  "echo-view.js",
  "echo-ui.js",
  "sound.js",
  "samoyed.js",
  "style.css",
  "admin.js",
  "admin.html",
])
  files.set("/" + f, "public/" + f);
files.set("/shared/samoyed.js", "shared/samoyed.js");
files.set("/shared/echo.js", "shared/echo.js");
files.set("/shared/world.js", "shared/world.js");
for (const f of ["three.module.min.js", "three.core.min.js"])
  files.set("/" + f, "node_modules/three/build/" + f);
export function start({
  dir,
  port = Number(process.env.PORT || 8787),
  host = process.env.HOST || "127.0.0.1",
  limit = Number(process.env.MAX_PLAYERS || 6),
} = {}) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 32)
    throw Error("MAX_PLAYERS must be 1–32");
  const store = storage(dir),
    rates = new Map(),
    publishing = new Set();
  const origins = (process.env.ORIGINS || "").split(",").filter(Boolean);
  const origin = (req) =>
    origins.length
      ? origins.includes(req.headers.origin) &&
        new URL(req.headers.origin).host === req.headers.host
      : req.headers.origin === "http://" + req.headers.host &&
        /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host);
  const cookie = (req) =>
    req.headers.cookie?.match(/(?:^|;\s*)ow_session=([\w-]+)/)?.[1] || "";
  const auth = (req) => store.who(cookie(req));
  let busy = 0;
  const server = createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
    function reply(status, data) {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
      });
      res.end(JSON.stringify(data));
    }
    const ok = (data) => reply(200, data),
      fail = (msg = "请先登录", code = 403) => reply(code, { error: msg });
    try {
      const path = req.url.split("?")[0],
        post = req.method === "POST";
      if (!post && req.method !== "GET") return fail("不支持的方法", 405);
      if (path === "/health") return ok({ ok: true });
      if (!post && !path.startsWith("/api/")) {
        const file = files.get(
          path === "/"
            ? req.headers.host?.startsWith("dev.")
              ? "/admin.html"
              : "/index.html"
            : path === "/admin"
              ? "/admin.html"
              : path,
        );
        if (!file) return fail("未找到页面", 404);
        const bytes = readFileSync(file);
        res.writeHead(200, {
          "Content-Type":
            (file.endsWith(".js")
              ? "text/javascript"
              : file.endsWith(".css")
                ? "text/css"
                : "text/html") + "; charset=utf-8",
        });
        return res.end(bytes);
      }
      let data = {};
      if (post) {
        if (
          !origin(req) ||
          !req.headers["content-type"]?.startsWith("application/json")
        )
          return fail("来源未获授权");
        let text = "";
        req.setEncoding("utf8");
        for await (const chunk of req) {
          text += chunk;
          if (text.length > 8192) return fail("请求过大", 413);
        }
        try {
          data = JSON.parse(text);
        } catch {
          return fail("格式错误", 400);
        }
        if (!data || typeof data !== "object") return fail("格式错误", 400);
        const ip =
          (process.env.TRUST_PROXY === "1" && req.headers["x-real-ip"]) ||
          req.socket.remoteAddress;
        const key = ip + "-" + path;
        const rate = rates.get(key) || { n: 0, to: 0 };
        if (Date.now() > rate.to) {
          rate.to = Date.now() + 60000;
          rate.n = 0;
        }
        if (rates.size > 5000)
          for (const [k, v] of rates) if (v.to < Date.now()) rates.delete(k);
        if (rates.size > 10000) return fail("稍后重试", 429);
        rates.set(key, rate);
        if (++rate.n > (path === "/api/login" ? 24 : 60))
          return fail("请求太频繁", 429);
      }
      const setCookie = (code) =>
        res.setHeader(
          "Set-Cookie",
          "ow_session=" +
            code +
            "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
            (code ? 604800 : 0) +
            (origins.some((o) => o.startsWith("https://")) ? "; Secure" : ""),
        );
      if (post && path === "/api/login") {
        if (busy >= 6) return fail("稍后重试", 429);
        busy++;
        try {
          setCookie(await store.login(data));
          return ok({ ok: true });
        } catch {
          return fail(
            "昵称或密码不正确，或邀请码已失效。昵称请使用 1–16 个文字、数字、短横或下划线。",
            401,
          );
        } finally {
          busy--;
        }
      }
      const user = auth(req);
      if (path === "/api/me")
        return ok(
          user ? { id: user.id, name: user.name, admin: user.admin } : {},
        );
      if (!user) return fail();
      const { id, admin } = user;
      if (post && path === "/api/logout") {
        store.logout(cookie(req));
        const peer = room.peers.get(id);
        if (peer && peer.session === cookie(req)) peer.ws.close(4001, "已退出");
        setCookie("");
        return ok({ ok: true });
      }
      if (path === "/api/ideas") {
        if (!post)
          return ok(
            store.all(
              `SELECT i.id,name,title,body,coords,issue,count(v.uid) votes,coalesce(max(v.uid=?),0) mine FROM ideas i JOIN users u ON u.id=i.uid LEFT JOIN votes v ON v.idea=i.id GROUP BY i.id ORDER BY i.id DESC LIMIT 100`,
              id,
            ),
          );
        const { title, body } = data;
        if (
          typeof title !== "string" ||
          !title.trim() ||
          title.length > 72 ||
          typeof body !== "string" ||
          !body.trim() ||
          body.length > 1500
        )
          return fail("请填写完整提案", 400);
        const p = room.peers.get(id)?.p;
        store.run(
          "INSERT INTO ideas(uid,title,body,coords) VALUES(?,?,?,?)",
          id,
          title,
          body,
          p ? "X " + Math.round(p.x) + " Z " + Math.round(p.z) : "营地",
        );
        return ok({ ok: true });
      }
      if (
        post &&
        path === "/api/vote" &&
        Number.isSafeInteger(data.id) &&
        store.one("SELECT 1 FROM ideas WHERE id=?", data.id)
      ) {
        if (
          !store.run("DELETE FROM votes WHERE uid=? AND idea=?", id, data.id)
            .changes
        )
          store.run("INSERT INTO votes VALUES(?,?)", id, data.id);
        return ok({ ok: true });
      }
      if (!admin) return fail("需要管理员权限");
      if (path === "/api/status")
        return ok({
          online: [...room.peers.values()].map((x) => x.name),
          limit,
          seed: store.world.seed,
          github: !!process.env.ISSUES_TOKEN,
          version: process.env.RELEASE || "local",
        });
      if (post && path === "/api/invite") return ok({ code: store.invite() });
      if (post && path === "/api/publish" && Number.isSafeInteger(data.id)) {
        const idea = store.one("SELECT * FROM ideas WHERE id=?", data.id);
        if (
          !idea ||
          idea.issue ||
          publishing.has(idea.id) ||
          !process.env.ISSUES_TOKEN
        )
          return fail("无法发布或已发布", 409);
        publishing.add(idea.id);
        try {
          const r = await fetch(
            "https://api.github.com/repos/ZhangNy301/OurWorld/issues",
            {
              method: "POST",
              signal: AbortSignal.timeout(12000),
              headers: {
                Authorization: "Bearer " + process.env.ISSUES_TOKEN,
                "Content-Type": "application/json",
                "User-Agent": "OurWorld",
              },
              body: JSON.stringify({
                title: idea.title,
                body:
                  idea.body +
                  "\n\n位置 " +
                  idea.coords +
                  " · OurWorld #" +
                  idea.id,
              }),
            },
          );
          if (r.status !== 201)
            return fail("GitHub 发布失败，请检查 Issues 权限", 502);
          const { number } = await r.json();
          store.run("UPDATE ideas SET issue=? WHERE id=?", number, idea.id);
          return ok({ number });
        } finally {
          publishing.delete(idea.id);
        }
      }
      return fail("未知操作", 404);
    } catch (e) {
      console.error(e.message);
      if (!res.headersSent) fail("请求失败", 500);
    }
  });
  const room = live(server, store, auth, origin, limit, cookie);
  server.listen(port, host, () =>
    console.log("OurWorld listening on " + host + ":" + server.address().port),
  );
  return {
    server,
    store,
    room,
    stop() {
      room.stop();
      server.close(() => store.db.close());
      server.closeAllConnections();
    },
  };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const app = start();
  for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, app.stop);
}
