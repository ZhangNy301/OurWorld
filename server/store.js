import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  createHash,
  randomInt,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
const stretch = promisify(scrypt);
const token = () => randomBytes(24).toString("base64url");
const hash = (value) => createHash("sha256").update(value).digest("hex");
export function storage(dir = process.env.DATA_DIR || "data") {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(dir, "world.sqlite"));
  db.exec(`PRAGMA busy_timeout=3000;
 PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS world(version INTEGER PRIMARY KEY,seed INTEGER,hour REAL);
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT UNIQUE COLLATE NOCASE,salt TEXT,key BLOB,admin INTEGER,pos TEXT);
 CREATE TABLE IF NOT EXISTS invites(code TEXT PRIMARY KEY,admin INTEGER,until INTEGER);
 CREATE TABLE IF NOT EXISTS sessions(code TEXT PRIMARY KEY,uid INTEGER,until INTEGER);
 CREATE TABLE IF NOT EXISTS ideas(id INTEGER PRIMARY KEY,uid INTEGER,title TEXT,body TEXT,coords TEXT,issue INTEGER);
 CREATE TABLE IF NOT EXISTS votes(uid INTEGER,idea INTEGER,PRIMARY KEY(uid,idea));`);
  const run = (q, ...p) => db.prepare(q).run(...p),
    one = (q, ...p) => db.prepare(q).get(...p),
    all = (q, ...p) => db.prepare(q).all(...p);
  run(
    "INSERT OR IGNORE INTO world VALUES(1,?,9.3)",
    Number(process.env.WORLD_SEED) || randomInt(1, 2147483647),
  );
  const world = one("SELECT * FROM world");
  if (world.version !== 1) throw Error("存档版本不兼容");
  function invite(admin = false) {
    const code = token();
    run(
      "INSERT INTO invites VALUES(?,?,?)",
      hash(code),
      +admin,
      Date.now() + 7 * 86400000,
    );
    return code;
  }
  async function login({ name, password, invite }) {
    if (
      typeof name !== "string" ||
      !/^[\p{L}\p{N}_-]{1,16}$/u.test(name) ||
      typeof password !== "string" ||
      password.length < 10 ||
      password.length > 128
    )
      throw Error("昵称限 1–16 个文字、数字、下划线或短横，密码至少 10 位");
    let user = one("SELECT * FROM users WHERE name=?", name);
    const salt = user?.salt || token(),
      key = await stretch(password, salt, 64, {
        N: 32768,
        maxmem: 64 * 1024 * 1024,
      });
    if (!user) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const ticket = one(
          "DELETE FROM invites WHERE code=? AND until>? RETURNING admin",
          hash(String(invite)),
          Date.now(),
        );
        if (!ticket) throw Error();
        user = {
          id: run(
            "INSERT INTO users(name,salt,key,admin) VALUES(?,?,?,?)",
            name,
            salt,
            key,
            ticket.admin,
          ).lastInsertRowid,
        };
        db.exec("COMMIT");
      } catch {
        db.exec("ROLLBACK");
        throw Error("邀请码无效、已使用或昵称已占用");
      }
    } else if (!timingSafeEqual(user.key, key))
      throw Error("登录失败，请检查昵称和密码");
    const code = token();
    run("DELETE FROM sessions WHERE until<?", Date.now());
    run(
      "INSERT INTO sessions VALUES(?,?,?)",
      hash(code),
      user.id,
      Date.now() + 7 * 86400000,
    );
    return code;
  }
  return {
    db,
    world,
    all,
    one,
    run,
    invite,
    login,
    who: (code) =>
      one(
        "SELECT id,name,admin,pos FROM users JOIN sessions ON id=uid WHERE code=? AND until>?",
        hash(code),
        Date.now(),
      ),
    logout: (code) => run("DELETE FROM sessions WHERE code=?", hash(code)),
  };
}
