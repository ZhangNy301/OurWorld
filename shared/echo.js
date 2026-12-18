// Echoes of the Drowned Bell. All mutable rules run on the server or solo host.
import { dogActions, puppy, interactDog, stepDog } from "./samoyed.js";
import { clamp, move, spawn, random } from "./world.js";
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const guide = { x: 2.55, z: 0.35, name: "守灯人 · 岚" },
  fire = { x: 0, z: -3, name: "营火" },
  exit = { x: 0, z: 15, name: "归途" },
  keeper = { x: 4, z: 13, name: "石匠 · 砾" };
export const plates = [
  { x: -4, z: 3 },
  { x: 4, z: 3 },
];
const boxes = () => plates.map(({ x }) => ({ x, z: 9, vx: 0, vz: 0 }));
export const actions = [
  "use",
  "hit",
  "roll",
  "equip",
  "eat",
  "craft",
  "reset",
  "home",
  "flare",
  ...dogActions,
];
export function prepare(p) {
  p.hero ??= {
    hp: 100,
    level: 0,
    fruit: 0,
    leaf: 0,
    meal: 1,
    ore: 0,
    arrow: 12,
    weapon: "sword",
    quest: 0,
    crowns: 0,
  };
  p.cave ??= false;
  p.seals ??= 0;
  p.energy ??= 100;
  return p;
}
export function place(map) {
  const rnd = random(map.seed + 999),
    nodes = [];
  function clear(x, z) {
    for (let i = 0; i < 400; i++) {
      const a = x + Math.round(Math.sqrt(i) * Math.cos(i * 2.4)),
        b = z + Math.round(Math.sqrt(i) * Math.sin(i * 2.4));
      if (
        map.height(a, b) > 1.4 &&
        !map.blocked(a, b) &&
        !nodes.some((n) => Math.hypot(n.x - a, n.z - b) < 2)
      )
        return { x: a, z: b };
    }
    return { x: 8, z: 2 };
  }
  const shrine = map.shrines[1];
  const gate = clear(shrine.x + 6, shrine.z - 4);
  for (let i = 0; i < 64; i++) {
    const r = 11 + rnd() * 145,
      a = i * 2.4;
    const [x, z] = [
      [-6, 3],
      [6, 3],
      [-8, -6],
      [8, -6],
      [-7, 7],
      [8, 7],
      [5, -12],
      [-8, -12],
    ][i] || [Math.round(Math.sin(a) * r), Math.round(Math.cos(a) * r)];
    nodes.push({ ...clear(x, z), kind: ["fruit", "leaf", "ore"][i % 3] });
  }
  return { gate, nodes, fall: clear(-22, 18) };
}
function enemy(x, z, boss = false) {
  const max = boss ? 255 : 44;
  return {
    x,
    z,
    hx: x,
    hz: z,
    boss,
    cave: boss,
    hp: max,
    max,
    cd: 1,
    wind: 0,
    flash: 0,
    yaw: 0,
    dead: 0,
    cycle: 0,
  };
}
export function expedition(layout) {
  const { gate } = layout;
  return {
    time: 0,
    dog: puppy(),
    open: false,
    boxes: boxes(),
    cool: {},
    victory: 0,
    arrows: [],
    enemies: [
      enemy(0, -13, true),
      enemy(gate.x - 5, gate.z + 4),
      enemy(gate.x + 6, gate.z - 3),
      enemy(-23, 19),
      enemy(24, -10),
      enemy(-65, -94),
    ],
  };
}
export const weather = (w) =>
  ["晴昼", "流云", "阵雨", "星潮"][Math.floor(w.time / 68) % 4];
export const tide = (w) =>
  weather(w) === "星潮" && w.collected !== Math.floor(w.time / 272);
export const boss = (w) => w.enemies[0];
export const charged = (w, party, s) =>
  w.open ||
  w.boxes.some((b) => distance(s, b) < 1.22) ||
  party.some(
    (p) => p.cave && p.y < 0.35 && p.hero.hp > 0 && distance(s, p) < 1.25,
  );
export function terrain(map, w, cave) {
  if (cave)
    return {
      shrines: [],
      height: () => 0,
      blocked: (x, z) =>
        Math.abs(x) > 12 ||
        Math.abs(z) > 18 ||
        (Math.abs(z) < 0.7 && (!w.open || Math.abs(x) > 3.6)),
    };
  return map;
}
export function home(p, id = 1) {
  Object.assign(p, spawn(id), {
    warp: (p.warp || 0) + 1,
    seals: p.seals,
    tired: false,
    cave: false,
    climbing: false,
    roll: 0,
    guard: false,
  });
}
function transport(p, to, cave, y) {
  Object.assign(p, {
    x: to.x,
    z: to.z,
    y,
    cave,
    vy: 0,
    glide: false,
    swim: false,
    climbing: false,
    roll: 0,
    guard: false,
  });
}
export function walk(map, w, p, input, dt) {
  if (!p.hero) return move(map, p, input, dt);
  const h = p.hero;
  if (!h.hp) return;
  p.guard = !!(input.guard && h.weapon === "sword" && !p.roll && p.energy > 0);
  const ground = terrain(map, w, p.cave);
  const oldX = p.x,
    oldZ = p.z;
  const key = { ...input };
  if (p.roll > 0) {
    key.f = 1;
    key.r = 0;
    key.run = false;
    key.jump = false;
    key.yaw = p.rollYaw;
  }
  if (p.guard) {
    key.run = false;
    key.f = (key.f || 0) * 0.47;
    key.r = (key.r || 0) * 0.47;
  }
  if (p.cave) {
    key.wing = false;
    if (Math.abs(p.z) < 2) key.jump = false;
  }
  const roof =
    !p.cave &&
    Math.abs(p.x) < 3.4 &&
    p.z >= 10 &&
    p.z < 16 &&
    Math.abs(p.y - map.height(0, 12) - 5.5) < 0.04;
  if (roof && key.jump) p.vy = 7.5;
  if (roof && !key.jump && !key.run)
    p.energy = Math.min(100, p.energy + 17 * dt);
  move(ground, p, key, dt);
  if (p.roll > 0) {
    const x = p.x + Math.sin(p.rollYaw) * dt * 8,
      z = p.z - Math.cos(p.rollYaw) * dt * 8;
    if (Math.abs(x) <= 500 && Math.abs(z) <= 500 && !ground.blocked(x, z)) {
      p.x = x;
      p.z = z;
    }
    p.roll = Math.max(0, p.roll - dt);
  }
  if (p.cave) {
    if (
      ((!w.open || Math.abs(p.x) > 3.55) && p.z * oldZ <= 0) ||
      Math.abs(p.x) > 12 ||
      Math.abs(p.z) > 18 ||
      ground.blocked(p.x, p.z)
    ) {
      p.x = oldX;
      p.z = oldZ;
    }
    for (const b of w.boxes)
      if (distance(p, b) < 1.22 && p.y < 1.28) {
        const d = distance(p, b) || 1;
        p.x = b.x + ((p.x - b.x) * 1.22) / d;
        p.z = b.z + ((p.z - b.z) * 1.22) / d;
      }
    if (ground.blocked(p.x, p.z)) {
      p.x = oldX;
      p.z = oldZ;
    }
    p.climbing = false;
    return;
  }
  // A cliff face on the island and a small climbable lookout behind camp.
  const inside = (x, z) => Math.abs(x) < 3.4 && z >= 10 && z < 16;
  const top = map.height(0, 12) + 5.5;
  const dx = Math.sin(p.yaw),
    dz = -Math.cos(p.yaw);
  const uphill = map.height(p.x + dx, p.z + dz) - map.height(p.x, p.z);
  const ledge = inside(p.x, p.z) && p.y < top - 0.08;
  if (ledge && !inside(oldX, oldZ)) {
    p.x = oldX;
    p.z = oldZ;
  }
  p.climbing = !!(
    input.climb &&
    input.f > 0 &&
    p.energy > 0 &&
    !p.swim &&
    (ledge ||
      uphill > 0.48 ||
      (inside(p.x + dx * 0.28, p.z + dz * 0.28) && p.y < top))
  );
  if (p.climbing) {
    p.energy = clamp(p.energy - 38 * dt, 0, 100);
    p.glide = false;
    p.vy = 4;
    p.y += dt * 3.2;
    if (!ledge && uphill > 0.48) {
      const x = oldX + dx * dt * 2.9,
        z = oldZ + dz * dt * 2.9;
      if (Math.abs(x) <= 500 && Math.abs(z) <= 500 && !map.blocked(x, z)) {
        p.x = x;
        p.z = z;
      }
    }
  }
  if (inside(p.x, p.z) && p.y < top) {
    p.y = top;
    p.vy = 0;
    p.glide = false;
  }
  // Fallen trunk, with a jump-assisted mantle.
  if (
    Math.abs(p.x - 6) < 2.4 &&
    Math.abs(p.z - 6) < 0.48 &&
    p.y < map.height(p.x, p.z) + 1.12
  ) {
    if (p.vy > 0 || (input.climb && p.energy > 10)) {
      p.vy = 5;
      p.y = map.height(p.x, p.z) + 1.15;
      p.energy = Math.max(0, p.energy - 7);
    } else {
      p.x = oldX;
      p.z = oldZ;
    }
  }
}
export const itemNames = { fruit: "焰果", leaf: "月薄荷", ore: "鸣铁" };
export function focus(map, L, w, p, party) {
  const h = p.hero;
  const candidates = [];
  const offer = (obj, r, label, type, data) => {
    if (distance(p, obj) > r) return;
    if (
      !p.cave &&
      type !== "revive" &&
      Math.abs(map.height(obj.x, obj.z) - p.y) > 3.3
    )
      return;
    candidates.push({ obj, label, type, data });
  };
  for (const q of party)
    if (q !== p && q.cave === p.cave && !q.hero.hp)
      offer(q, 3, "扶起队友", "revive", q);
  if (p.cave) {
    offer(exit, 2.7, "返回河谷", "exit");
    offer(keeper, 2.9, "询问石匠", "keeper");
    if (!w.open)
      w.boxes.forEach((b, i) => offer(b, 2.6, "向前推石箱", "push", i));
    if (boss(w).dead && h.claimed !== w.victory)
      offer({ x: 0, z: -13 }, 4, "取钟芯 · 回营", "return");
  } else {
    if (
      !h.cache &&
      Math.abs(p.y - map.height(0, 12) - 5.5) < 1.8 &&
      distance(p, { x: 0, z: 13 }) < 2.75
    )
      candidates.push({
        obj: { x: 0, z: 13 },
        label: "开启瞭望塔宝箱",
        type: "cache",
      });
    offer(guide, 3.1, h.quest === 2 ? "交还钟芯" : "与岚交谈", "talk");
    offer(fire, 2.6, "烹饪 · 焰果 + 月薄荷", "cook");
    offer(L.gate, 3.4, "进入沉钟庭", "enter");
    if (tide(w)) offer(L.fall, 3, "收集星潮 · 全队补给", "tide");
    L.nodes.forEach((n, i) => {
      if (!(w.cool[i] > w.time))
        offer(n, 2.45, "采集" + itemNames[n.kind], "gather", i);
    });
  }
  return (
    candidates.find((c) => c.type === "revive") ||
    candidates.sort((a, b) => distance(a.obj, p) - distance(b.obj, p))[0]
  );
}
export function goal(map, L, w, p) {
  const h = p.hero;
  if (p.cave) {
    if (!w.open) {
      const next = plates.find(
        (s) =>
          !w.boxes.some((b) => distance(s, b) < 1.22) && distance(s, p) > 1.25,
      );
      return ["双秤之门", "推箱或与同伴各站一盘 · R 重置", next || plates[0]];
    }
    if (boss(w).dead && h.claimed === w.victory)
      return ["钟庭已平静", "从南门返回河谷", exit];
    if (boss(w).dead)
      return ["取回钟芯", "进入金环 · E 返航", { x: 0, z: -13 }];
    return ["击败守钟者", "闪开红圈 · 它蓄力时可以绕开", boss(w)];
  }
  if (h.quest === 2) return ["归还钟芯", "与岚交谈 · H 可回营", guide];
  if (!h.quest) return ["沉钟回响", "营火旁找到守灯人岚", guide];
  if (h.quest === 3) return ["潮声重临", "再访遗迹或探索三座风台", L.gate];
  return ["渡河寻钟", "河谷石门 · 可先采集、烹饪和锻造", L.gate];
}
function notify(p, text) {
  p.hero.msg = text;
  p.hero.seq = (p.hero.seq || 0) + 1;
}
function hurt(p, amount) {
  const h = p.hero;
  if (!h.hp || p.roll > 0 || h.safe > 0) return;
  if (p.guard && p.energy >= 12) {
    p.energy -= 12;
    amount *= 0.16;
  }
  h.hp = Math.max(0, h.hp - Math.max(1, Math.round(amount - h.level * 1.6)));
  h.safe = 0.52;
  if (!h.hp) {
    h.down = 13;
    notify(p, "倒地 · 等待队友靠近按 E 救援");
  }
}
function hitEnemy(w, e, p, damage, party) {
  if (e.dead) return;
  e.flash = 0.18;
  e.hp = Math.max(0, e.hp - damage);
  if (e.hp) return;
  e.dead = e.boss ? 125 : 50;
  e.wind = 0;
  if (e.boss) {
    w.victory++;
    e.marks = [];
  }
  for (const q of party)
    if (q.cave === p.cave && (e.boss || distance(q, e) < 32)) {
      const h = q.hero;
      h.ore += e.boss ? 3 : 1;
      h.arrow = Math.min(60, h.arrow + 4);
      if (e.boss) {
        h.quest = 2;
        notify(q, "钟声重新响起。到北侧金环取芯返航。");
      } else notify(q, "影兽消散 · 鸣铁 +1　羽箭 +4");
    }
}
export function act(map, L, w, p, party, action) {
  const h = p.hero;
  if (!h.hp) return;
  if (dogActions.includes(action)) {
    if ((h.dogUntil || 0) > w.time) return;
    h.dogUntil = w.time + 0.32;
    return notify(p, interactDog(map, w, p, action));
  }
  if (action === "home") {
    home(p);
    return;
  }
  if (action === "equip") {
    h.weapon = h.weapon === "bow" ? "sword" : "bow";
    return;
  }
  if (action === "eat") {
    if (!h.meal) return notify(p, "需要在篝火旁烹饪");
    if (h.hp === 100 && p.energy >= 99) return notify(p, "生命与体力充足");
    h.meal--;
    h.hp = Math.min(100, h.hp + 58);
    p.energy = 100;
    notify(p, "暖汤 · 恢复生命和体力");
    return;
  }
  if (action === "craft") {
    if (h.level >= 3) return notify(p, "装备已满级");
    if (h.ore < 2) return notify(p, "锻造需要 2 枚鸣铁");
    h.ore -= 2;
    h.level++;
    h.arrow = Math.min(60, h.arrow + 8);
    notify(p, "剑盾与弓已强化 · 羽箭 +8");
    return;
  }
  if (action === "roll" && p.energy >= 21 && !h.dodge && !p.swim && !p.glide) {
    p.energy -= 21;
    p.roll = 0.33;
    p.rollYaw = p.yaw;
    h.dodge = 0.85;
    return;
  }
  if (action === "reset" && p.cave && !w.open && p.z > 0) {
    w.boxes = boxes();
    return;
  }
  if (action === "hit" && !h.cd && !p.roll && !p.swim) {
    p.guard = false;
    const ranged = h.weapon === "bow";
    if (ranged && !h.arrow) return notify(p, "箭用完了 · 按 1 切换剑盾");
    h.cd = ranged ? 0.62 : 0.42;
    const vx = Math.sin(p.yaw),
      vz = -Math.cos(p.yaw);
    const aim = w.enemies
      .filter(
        (e) =>
          !e.dead &&
          e.cave === p.cave &&
          distance(p, e) < (ranged ? 36 : 3.6) &&
          (!e.boss || (w.open && p.z < -0.75)) &&
          ((e.x - p.x) * vx + (e.z - p.z) * vz >
            distance(p, e) * (ranged ? 0.86 : 0.15) ||
            distance(p, e) < 1.4),
      )
      .sort((a, b) => distance(a, p) - distance(b, p))[0];
    if (ranged) {
      h.arrow--;
      const d = aim ? distance(aim, p) : 0;
      w.arrows.push({
        x: p.x,
        z: p.z,
        y: p.y + 1.3,
        vx: d ? (aim.x - p.x) / d : vx,
        vz: d ? (aim.z - p.z) / d : vz,
        vy: d
          ? ((p.cave ? 1.8 : map.height(aim.x, aim.z) + 1) - p.y - 1.3) / d
          : 0,
        life: 1.3,
        cave: p.cave,
        damage: 17 + 6 * h.level,
      });
    } else if (
      aim &&
      Math.abs((p.cave ? 0 : map.height(aim.x, aim.z)) - p.y) < 3
    )
      hitEnemy(w, aim, p, 13 + 5 * h.level, party);
    return;
  }
  if (action === "flare") {
    p.signal = 5;
    return;
  }
  if (action !== "use" || h.interact > 0) return;
  h.interact = 0.23;
  const target = focus(map, L, w, p, party);
  if (!target) return notify(p, "靠近发光的目标再互动");
  const { type, data } = target;
  switch (type) {
    case "cache":
      h.cache = true;
      h.ore += 2;
      h.meal++;
      notify(p, "旧哨兵的行囊 · 鸣铁 +2　暖汤 +1　按 B 强化装备");
      break;
    case "talk":
      if (h.quest === 2) {
        h.quest = 3;
        h.crowns++;
        h.claimed = w.victory;
        w.celebrate = w.time;
        h.meal += 2;
        h.hp = 100;
        notify(
          p,
          "岚：听见了吗？海上的人终于能回家了。潮冠与暖汤 ×2 · 抬头看！",
        );
      } else {
        if (!h.quest) h.quest = 1;
        h.arrow = Math.max(12, h.arrow);
        notify(p, "岚：渡船在雾里迷了路。去河对岸的沉钟庭，替我找回钟芯。");
      }
      break;
    case "gather":
      w.cool[data] = w.time + 40;
      h[target.obj.kind]++;
      notify(p, itemNames[target.obj.kind] + " +1");
      break;
    case "cook":
      if (h.fruit && h.leaf) {
        h.fruit--;
        h.leaf--;
        h.meal += 2;
        notify(p, "煮好两碗焰果暖汤 · F 饮用");
      } else notify(p, "火堆旁的菜谱 · 焰果和月薄荷各 1 份");
      break;
    case "enter":
      transport(p, { x: 0, z: 13 }, true, 0);
      if (!h.quest) h.quest = 1;
      notify(p, "沉钟庭 · 双秤同时承重，方能开启北门");
      break;
    case "exit":
      transport(p, L.gate, false, map.height(L.gate.x, L.gate.z));
      break;
    case "return":
      if (h.claimed === w.victory) return;
      h.quest = 2;
      home(p);
      break;
    case "keeper":
      h.arrow = Math.max(10, h.arrow);
      notify(p, "砾：让石箱压住一座秤，再站到另一座上。推错按 R 重置。");
      break;
    case "revive":
      data.hero.hp = 50;
      data.hero.safe = 3;
      notify(data, "队友扶起了你");
      break;
    case "push": {
      const b = w.boxes[data];
      b.vx = 8 * Math.sin(p.yaw);
      b.vz = -8 * Math.cos(p.yaw);
      break;
    }
    case "tide":
      w.collected = Math.floor(w.time / 272);
      for (const q of party) {
        q.hero.meal++;
        q.hero.ore++;
        notify(q, "星潮祝福 · 暖汤与鸣铁各 +1");
      }
      break;
  }
}
export function step(map, L, w, party, dt) {
  w.time += dt;
  stepDog(map, w, party, dt);
  for (const p of party) {
    const h = p.hero;
    for (const key of ["cd", "safe", "dodge", "interact"])
      h[key] = Math.max(0, (h[key] || 0) - dt);
    p.signal = Math.max(0, (p.signal || 0) - dt);
    if (!h.hp && (h.down -= dt) <= 0) {
      home(p);
      h.hp = 100;
      h.safe = 3;
      notify(p, "已在篝火旁醒来");
    }
  }
  if (!w.open) {
    for (const b of w.boxes) {
      b.x = clamp(b.x + b.vx * dt, -10, 10);
      b.z = clamp(b.z + b.vz * dt, 1.5, 15);
      b.vx *= Math.exp(-1.32 * dt);
      b.vz *= Math.exp(-1.32 * dt);
    }
    const [a, b] = w.boxes,
      d = distance(a, b);
    if (d < 1.8) {
      const dx = d ? (a.x - b.x) / d : 1,
        dz = d ? (a.z - b.z) / d : 0;
      a.x += (dx * (1.8 - d)) / 2;
      b.x -= (dx * (1.8 - d)) / 2;
      a.z += (dz * (1.8 - d)) / 2;
      b.z -= (dz * (1.8 - d)) / 2;
    }
    for (const box of w.boxes)
      for (const s of plates)
        if (distance(box, s) < 0.86) {
          Object.assign(box, s, { vx: 0, vz: 0 });
        }
    if (plates.every((s) => charged(w, party, s))) {
      w.open = true;
      for (const q of party) if (q.cave) notify(q, "双秤平衡 · 北门开启");
    }
  }
  w.arrows = w.arrows.filter((a) => {
    const delta = dt * 32;
    a.x += a.vx * delta;
    a.z += a.vz * delta;
    a.y += a.vy * delta;
    if (
      a.cave
        ? Math.abs(a.x) > 12 ||
          Math.abs(a.z) > 18 ||
          (Math.abs(a.z) < 0.7 && (!w.open || Math.abs(a.x) > 3.6))
        : a.y < map.height(a.x, a.z)
    )
      return false;
    for (const e of w.enemies)
      if (
        !e.dead &&
        (!e.boss || e.awake) &&
        e.cave === a.cave &&
        distance(e, a) < (e.boss ? 1.7 : 1) &&
        Math.abs(a.y - (e.cave ? 2 : map.height(e.x, e.z) + 1)) < 2
      ) {
        hitEnemy(w, e, a, a.damage, party);
        return false;
      }
    return (a.life -= dt) > 0;
  });
  for (const e of w.enemies) {
    if (e.dead) {
      // Never respawn the sentinel on top of somebody collecting their reward.
      if (e.boss && e.dead <= dt && party.some((q) => q.cave)) continue;
      e.dead = Math.max(0, e.dead - dt);
      if (!e.dead) {
        Object.assign(e, enemy(e.hx, e.hz, e.boss), { awake: false });
        if (e.boss) {
          w.open = false;
          w.boxes = boxes();
        }
      }
      continue;
    }
    e.flash = Math.max(0, e.flash - dt);
    if (e.boss && !w.open) continue;
    const targets = party.filter(
      (q) =>
        q.cave === e.cave &&
        q.hero.hp &&
        (!e.boss ? q.y < map.height(e.x, e.z) + 4 : q.z < -0.75),
    );
    const p = targets.sort((a, b) => distance(a, e) - distance(b, e))[0];
    if (e.boss && !e.awake && p) {
      e.awake = true;
      e.hp = e.max = 255 + 95 * (party.filter((q) => q.cave).length - 1);
      e.nextEcho = w.time + 6;
    }
    if (e.boss && e.awake) {
      // The bell marks the ground beneath each adventurer. The marks don't track them.
      if (e.marks?.length && w.time >= e.impact) {
        for (const q of targets)
          if (e.marks.some((s) => distance(s, q) < 2.7)) hurt(q, 22);
        e.marks = [];
      }
      if (p && w.time >= e.nextEcho) {
        e.marks = targets.map(({ x, z }) => ({ x, z }));
        e.impact = w.time + 1.55;
        e.nextEcho = w.time + (e.hp < e.max / 2 ? 5 : 8);
      }
    }
    if (e.wind > 0) {
      e.wind = Math.max(0, e.wind - dt);
      if (!e.wind) {
        for (const q of targets)
          if (distance(q, e) < e.radius)
            hurt(q, e.boss ? (e.radius > 4 ? 34 : 24) : 13);
        e.cd = e.boss ? 1.2 : 1.65;
      }
      continue;
    }
    e.cd -= dt;
    const hunting =
      p &&
      distance(e, p) < (e.boss ? 28 : 14) &&
      Math.hypot(e.x - e.hx, e.z - e.hz) < 25;
    const dest = hunting
      ? p
      : {
          x: e.hx + 2 * Math.sin(w.time * 0.55 + e.hx),
          z: e.hz + 1.6 * Math.cos(w.time * 0.55),
        };
    const d = distance(e, dest);
    e.yaw = Math.atan2(dest.x - e.x, e.z - dest.z);
    if (hunting && d < (e.boss ? 3.6 : 2.2) && e.cd <= 0) {
      e.radius = e.boss ? (++e.cycle % 3 === 0 ? 6 : 4) : 2.65;
      e.wind = e.boss ? 0.96 : 0.63;
    } else if (d > (hunting ? (e.boss ? 2.6 : 1.4) : 0.35)) {
      const speed =
        (hunting ? (e.boss ? (e.hp < e.max / 2 ? 4.8 : 3.5) : 3) : 1.1) * dt;
      const x = e.x + Math.sin(e.yaw) * speed,
        z = e.z - Math.cos(e.yaw) * speed;
      if (e.boss || map.height(x, z) > 0) {
        e.x = x;
        e.z = z;
      }
    }
  }
}
