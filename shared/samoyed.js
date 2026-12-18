// One companion per island. The authoritative room and the solo host run the same rules.
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const facing = (a, b) => Math.atan2(b.x - a.x, a.z - b.z);
export const dogActions = ["pat", "buddy", "fetch"];
export const puppy = () => ({
  x: 1,
  z: 3,
  y: 4.8,
  yaw: -1.2,
  cave: false,
  owner: 0,
  run: false,
  joy: 0,
  turn: 0,
});
export const closeToDog = (p, d) =>
  p.cave === d.cave && dist(p, d) <= 3.5 && Math.abs(p.y - d.y) < 2.5;
function height(map, d) {
  return d.cave ? 0 : Math.max(-0.32, map.height(d.x, d.z));
}
function clear(map, w, x, z, cave) {
  if (cave)
    return (
      Math.abs(x) < 11.8 &&
      Math.abs(z) < 17.7 &&
      (Math.abs(z) > 0.87 || (w.open && Math.abs(x) < 3.4)) &&
      !w.boxes.some((b) => Math.hypot(b.x - x, b.z - z) < 1.25)
    );
  return (
    Math.abs(x) < 500 &&
    Math.abs(z) < 500 &&
    !map.blocked(x, z) &&
    !(Math.abs(x) < 3.65 && z > 9.7 && z < 16.3) &&
    !(Math.abs(x - 6) < 2.6 && Math.abs(z - 6) < 0.64)
  );
}
function beside(map, w, d, p) {
  for (let i = 0; i < 12; i++) {
    const yaw = p.yaw + 1.55 + (i * Math.PI) / 6;
    const x = p.x + Math.sin(yaw) * 1.9,
      z = p.z - Math.cos(yaw) * 1.9;
    if (clear(map, w, x, z, p.cave)) {
      Object.assign(d, {
        x,
        z,
        cave: p.cave,
        stuck: 0,
        run: false,
        ball: null,
        joy: 0,
      });
      d.yaw = facing(d, p);
      return;
    }
  }
}
function throwBall(map, w, p) {
  // Keep the flight and return visible past the third-person avatar.
  let best,
    longest = 0;
  for (const angle of [
    0.43,
    -0.43,
    0.8,
    -0.8,
    0,
    1.2,
    -1.2,
    1.7,
    -1.7,
    Math.PI,
  ]) {
    const yaw = p.yaw + angle;
    let end;
    for (let i = 0.3; i <= 8.2; i += 0.3) {
      const x = p.x + Math.sin(yaw) * i,
        z = p.z - Math.cos(yaw) * i;
      if (!clear(map, w, x, z, p.cave) || (!p.cave && map.height(x, z) < 0.25))
        break;
      if (i >= 3.2) end = { x, z };
    }
    if (end && dist(end, p) > longest) {
      longest = dist(end, p);
      best = {
        side: Math.sign(angle) || 1,
        ...end,
        fromX: p.x,
        fromY: p.y + 1.2,
        fromZ: p.z,
        start: w.time,
        player: p.id,
      };
      if (longest > 6.2) break;
    }
  }
  return best;
}
function returnPoint(map, w, p, b) {
  const side = b.side || 1;
  const x = p.x + 1.14 * side * Math.cos(p.yaw) + 0.57 * Math.sin(p.yaw);
  const z = p.z + 1.14 * side * Math.sin(p.yaw) - 0.57 * Math.cos(p.yaw);
  return clear(map, w, x, z, p.cave) ? { x, z } : p;
}
function happy(d, p, w, portrait = false) {
  d.portrait = portrait;
  d.joy = w.time + 2.6;
  d.turn = p.id;
  d.run = false;
  d.yaw = facing(d, p);
}
export function interactDog(map, w, p, action) {
  const d = (w.dog ??= puppy());
  d.y = height(map, d);
  const mine = d.owner === p.id;
  if (action === "buddy" && mine) {
    d.owner = 0;
    d.ball = null;
    d.wait = w.time + 30;
    return "糯米坐下等你了 · 30 秒后回营地";
  }
  if (!closeToDog(p, d)) return "靠近糯米再试试 · 地图上找粉色圆点";
  if (d.ball) return "糯米正忙着捡球呢";
  if (action === "pat") {
    happy(d, p, w, true);
    return "糯米把脑袋蹭进了你的手心";
  }
  if (d.owner && !mine) return "糯米正跟着同伴 · 也可以按 Y 摸摸它";
  if (action === "buddy") {
    d.owner = p.id;
    d.wait = 0;
    d.missing = 0;
    happy(d, p, w);
    return "糯米跟上来了 · T 留下等候　X 扔球";
  }
  if (p.swim || p.glide || p.climbing || p.vy) return "先找块平地再扔球吧";
  const ball = throwBall(map, w, p);
  if (!ball) return "这里太挤啦，去空旷的地方玩吧";
  d.ball = ball;
  d.joy = 0;
  d.wait = 0;
  return "糯米，捡回来！";
}
function travel(map, w, d, target, dt, stop) {
  const range = dist(d, target),
    a = facing(d, target);
  d.run = false;
  if (range <= stop) {
    d.yaw = a;
    d.stuck = 0;
    return true;
  }
  const step = Math.min(
    range,
    dt * (d.ball ? 8 : Math.min(14, 3 + range * 1.8)),
  );
  for (const turn of [0, 0.5, -0.5, 1, -1, 1.56, -1.56]) {
    const x = d.x + Math.sin(a + turn) * step,
      z = d.z - Math.cos(a + turn) * step;
    if (!clear(map, w, x, z, d.cave)) continue;
    if (Math.abs(turn) < 1.4) d.stuck = 0;
    else d.stuck = (d.stuck || 0) + dt;
    Object.assign(d, { x, z, yaw: a + turn, run: true });
    return false;
  }
  d.stuck = (d.stuck || 0) + dt;
  return false;
}
export function stepDog(map, w, party, dt) {
  const d = (w.dog ??= puppy());
  const owner = party.find((p) => p.id === d.owner);
  const b = d.ball;
  const player = b && party.find((p) => p.id === b.player);
  d.run = false;
  if (d.owner && !owner) {
    if (b) d.ball = null;
    d.missing = (d.missing || 0) + dt;
    if (d.missing >= 12) w.dog = puppy();
  } else if (
    owner &&
    (owner.cave !== d.cave || dist(d, owner) > 19 || d.stuck > 1.1)
  ) {
    beside(map, w, d, owner);
  } else if (b) {
    if (
      !player ||
      player.cave !== d.cave ||
      w.time - b.start > 8 ||
      d.stuck > 1.1
    ) {
      d.ball = null;
      d.stuck = 0;
      if (!owner) d.wait = w.time + 30;
    } else if (!b.caught) {
      if (travel(map, w, d, b, dt, 0.52) && w.time - b.start >= 0.76)
        b.caught = true;
    } else if (
      dist(d, player) < 1.53 ||
      travel(map, w, d, returnPoint(map, w, player, b), dt, 0.21)
    ) {
      d.ball = null;
      happy(d, player, w);
      if (!owner) d.wait = w.time + 30;
    }
  } else if (d.wait && w.time >= d.wait) {
    w.dog = puppy();
  } else if (owner && dist(d, owner) > 3.1) {
    travel(map, w, d, owner, dt, 1.7);
  } else if (w.time < d.joy) {
    const petter = party.find((p) => p.id === d.turn && p.cave === d.cave);
    if (petter) d.yaw = facing(d, petter);
  } else if (owner) {
    const target = {
      x: owner.x + 1.46 * Math.cos(owner.yaw) - 0.62 * Math.sin(owner.yaw),
      z: owner.z + 1.46 * Math.sin(owner.yaw) + 0.62 * Math.cos(owner.yaw),
    };
    if (clear(map, w, target.x, target.z, d.cave) && dist(d, target) > 0.48)
      travel(map, w, d, target, dt, 0.48);
    else d.yaw = facing(d, owner);
  } else {
    let best = 5;
    for (const q of party)
      if (q.cave === d.cave && dist(d, q) < best) {
        best = dist(d, q);
        d.yaw = facing(d, q);
      }
  }
  if (owner) d.missing = 0;
  const dog = w.dog;
  dog.y = height(map, dog);
  dog.swim = !dog.cave && map.height(dog.x, dog.z) < -0.32;
}
