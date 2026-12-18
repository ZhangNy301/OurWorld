import * as T from "three";
import { group, piece, mat } from "./art.js";
import { bake } from "./echo-view.js";
import { closeToDog } from "../shared/samoyed.js";

const ivory = 0xfff9e9,
  snow = 0xfffef8,
  shade = 0xe5e4e2,
  pink = 0xf6ad9d,
  dark = 0x24202b,
  red = 0xef493d;
const sphere = new T.SphereGeometry(1, 12, 9);
function puff(parent, color, x, y, z, a, b, c, lit = false) {
  const m = new T.Mesh(sphere, mat(color, lit));
  m.position.set(x, y, z);
  m.scale.set(a, b, c);
  parent.add(m);
  return m;
}
function smile(parent, s) {
  const path = new T.CatmullRomCurve3([
    new T.Vector3(0, -0.055, -0.437),
    new T.Vector3(s * 0.088, -0.084, -0.426),
    new T.Vector3(s * 0.16, -0.062, -0.393),
    new T.Vector3(s * 0.2, -0.023, -0.351),
  ]);
  parent.add(
    new T.Mesh(new T.TubeGeometry(path, 14, 0.012, 6, false), mat(dark)),
  );
}
function build(root) {
  const body = group(root, 0, 0.49, 0);
  puff(body, ivory, 0, 0, 0.045, 0.315, 0.335, 0.55);
  puff(body, snow, 0, 0.055, -0.24, 0.364, 0.357, 0.361);
  for (let i = -3; i <= 3; i++)
    puff(
      body,
      snow,
      0.088 * i,
      -0.09 + 0.014 * i * i,
      -0.48 + 0.013 * i * i,
      0.119,
      0.189,
      0.127,
    );
  puff(body, red, 0, 0.22, -0.318, 0.36, 0.15, 0.324);
  const bib = piece(body, "cone", red, 0, 0.072, -0.613, 0.21, 0.32, 0.079);
  bib.rotation.z = Math.PI;
  puff(body, 0xffb53c, 0, 0.003, -0.683, 0.063, 0.064, 0.05);
  bake(body);
  const head = group(body, 0, 0.48, -0.39);
  puff(head, snow, 0, 0, 0, 0.436, 0.383, 0.383);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const m = puff(
        head,
        ivory,
        s * (0.307 + 0.018 * j),
        -0.156 + j * 0.07,
        -0.057,
        0.142,
        0.131,
        0.167,
      );
      m.rotation.z = s * 0.51;
    }
    const ear = piece(
      head,
      "cone",
      ivory,
      0.277 * s,
      0.307,
      0.012,
      0.184,
      0.484,
      0.14,
    );
    ear.rotation.z = -s * 0.28;
    const inside = piece(
      head,
      "cone",
      pink,
      0.275 * s,
      0.331,
      -0.07,
      0.105,
      0.282,
      0.071,
    );
    inside.rotation.z = -s * 0.28;
    puff(head, pink, s * 0.262, -0.046, -0.289, 0.075, 0.033, 0.026);
    puff(head, ivory, s * 0.101, -0.033, -0.321, 0.135, 0.116, 0.118);
    smile(head, s);
  }
  puff(head, dark, 0, -0.112, -0.39, 0.103, 0.087, 0.032);
  puff(head, dark, 0, 0.008, -0.444, 0.083, 0.057, 0.05);
  puff(head, 0x858492, 0.024, 0.029, -0.485, 0.023, 0.011, 0.008);
  bake(head);
  const tongue = group(head, 0, -0.147, -0.426);
  puff(tongue, 0xf57779, 0, 0, 0, 0.069, 0.081, 0.035);
  puff(tongue, 0xc34652, 0, 0.022, -0.034, 0.004, 0.038, 0.004);
  bake(tongue);
  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = group(head, s * 0.186, 0.079, -0.336);
    eye.rotation.y = -s * 0.42;
    puff(eye, dark, 0, 0, 0, 0.052, 0.061, 0.032);
    puff(eye, 0xffffff, 0.012, 0.017, -0.03, 0.015, 0.016, 0.008);
    bake(eye);
    eyes.push(eye);
  }
  const tail = group(body, 0, 0.084, 0.443);
  for (let i = 0; i <= 9; i++) {
    const angle = -1.03 + i * 0.435,
      r = 0.115 + 0.039 * Math.sin(i * 0.35);
    puff(
      tail,
      i < 4 ? ivory : snow,
      0.023 * i,
      0.194 + 0.234 * Math.sin(angle),
      -0.042 + 0.22 * Math.cos(angle),
      r,
      r,
      r,
    );
  }
  bake(tail);
  const legs = [];
  for (const x of [-0.188, 0.188])
    for (const z of [-0.267, 0.313]) {
      const leg = group(root, x, 0.384, z);
      puff(leg, ivory, 0, -0.09, 0, 0.117, 0.188, 0.13);
      puff(leg, snow, 0, -0.277, -0.041, 0.121, 0.111, 0.162);
      bake(leg);
      legs.push(leg);
    }
  const heart = group(root);
  for (const sign of [-1, 1])
    puff(heart, 0xff5174, 0.054 * sign, 0.04, 0, 0.079, 0.081, 0.042, true);
  piece(
    heart,
    "box",
    0xff5174,
    0,
    -0.012,
    0,
    0.153,
    0.153,
    0.055,
    true,
  ).rotation.z = Math.PI / 4;
  bake(heart);
  return { body, head, eyes, tongue, tail, legs, heart };
}
export function samoyed(scene, below, map, music) {
  const root = group(scene),
    { body, head, eyes, tongue, tail, legs, heart } = build(root);
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 20),
    new T.MeshBasicMaterial({
      color: 0x362515,
      transparent: true,
      opacity: 0.21,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.4, 0.61, 1);
  shadow.position.y = 0.023;
  root.add(shadow);
  const ball = group(scene);
  puff(ball, 0xf55523, 0, 0, 0, 0.147, 0.147, 0.147);
  puff(ball, 0xffdf75, 0, 0, 0, 0.156, 0.047, 0.156);
  bake(ball);
  const badge = document.createElement("div");
  badge.id = "puppy";
  $("hud").append(badge);
  const pos = new T.Vector3(),
    target = new T.Vector3();
  let initialized = false,
    lastJoy = 0,
    portrait = false,
    stride = 0,
    sit = 0,
    pat = 0;
  function $(id) {
    return document.getElementById(id);
  }
  return function draw(w, p, remote, cam, t, dt, canZoom) {
    const d = w.dog;
    root.visible =
      !!d && d.cave === p.cave && Math.hypot(d.x - p.x, d.z - p.z) < 65;
    ball.visible = false;
    if (!root.visible) {
      badge.hidden = true;
      initialized = false;
      portrait = false;
      return false;
    }
    const layer = d.cave ? below : scene;
    if (root.parent !== layer) {
      layer.add(root, ball);
      initialized = false;
    }
    shadow.visible = !d.swim;
    const near = closeToDog(p, d),
      mine = d.owner === p.id,
      other = remote.find((a) => a.id === d.owner);
    const playing = d.ball,
      excited = w.time < d.joy;
    badge.hidden = !near && !playing;
    if (playing && !near && !mine && playing.player !== p.id)
      badge.hidden = true;
    if (!badge.hidden) {
      const msg = playing
        ? playing.caught
          ? "糯米叼着球跑回来了"
          : "糯米正在追球…"
        : "糯米　Y 摸摸　" +
          (d.owner && !mine
            ? "跟着 " + (other?.name ?? "同伴")
            : "T " + (mine ? "等我" : "跟随") + "　X 扔球");
      if (badge.textContent !== msg) badge.textContent = msg;
    }
    if (lastJoy !== d.joy) {
      lastJoy = d.joy;
      portrait = d.portrait && excited && near && d.turn === p.id && canZoom;
      if (excited && near) music.cue("woof");
    }
    if (!excited || !near || !canZoom) portrait = false;
    const ease = 1 - Math.exp(-dt * 14);
    pos.set(d.x, d.y, d.z);
    if (!initialized || pos.distanceTo(root.position) > 4) {
      root.position.copy(pos);
      root.rotation.y = -d.yaw;
      initialized = true;
    }
    root.position.lerp(pos, ease);
    const delta = -d.yaw - root.rotation.y;
    root.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * ease;
    stride += dt * (d.run ? 15 : 4);
    const trot = d.run || d.swim,
      wave = Math.sin(stride);
    sit += ((trot || playing ? 0 : 1) - sit) * ease;
    pat += ((excited && !trot ? 1 : 0) - pat) * ease;
    body.position.y =
      0.49 -
      0.053 * sit +
      (trot ? 0.059 * Math.abs(wave) : 0.012 * Math.sin(3 * t));
    body.rotation.x = 0.19 * sit + 0.045 * wave * (trot ? 1 : 0);
    legs.forEach((leg, i) => {
      const rear = i % 2;
      leg.position.y = 0.384 - (rear ? 0.142 * sit : 0);
      leg.rotation.x =
        (i === 0 || i === 3 ? 1 : -1) * wave * (trot ? 0.69 : 0) +
        (rear ? 1.15 * sit : 0) +
        (i === 2 ? pat * (1.3 + 0.21 * Math.sin(t * 14)) : 0);
    });
    head.rotation.z = pat * 0.31 + Math.sin(2 * t) * 0.045;
    head.rotation.x = 0.12 + 0.09 * pat + 0.06 * Math.cos(stride);
    tail.rotation.z =
      Math.sin(t * (excited ? 16 : 9)) * (near || trot ? 0.82 : 0.32);
    tongue.scale.y = 0.83 + Math.sin(8 * t) * 0.14;
    for (const eye of eyes) eye.scale.y = t % 4.15 < 0.122 ? 0.14 : 1;
    heart.visible = excited;
    heart.position.set(0, 1.83 + Math.sin(5 * t) * 0.074, 0);
    heart.quaternion.copy(cam.quaternion);
    if (playing) {
      ball.visible = true;
      if (playing.caught) {
        head.localToWorld(ball.position.set(0, -0.134, -0.506));
      } else {
        const u = Math.min(1, Math.max(0, (w.time - playing.start) / 0.75));
        const h = d.cave ? 0 : map.height(playing.x, playing.z);
        ball.position.set(
          playing.fromX + (playing.x - playing.fromX) * u,
          playing.fromY * (1 - u) + (h + 0.15) * u + 6 * u * (1 - u),
          playing.fromZ + (playing.z - playing.fromZ) * u,
        );
      }
      ball.rotation.z = t * 6;
    }
    if (portrait) {
      // Only the player petting the dog gets a close-up. Keep movement responsive.
      const a = d.yaw + 0.17;
      pos.set(d.x + Math.sin(a) * 1.98, d.y + 1.32, d.z - Math.cos(a) * 1.98);
      if (
        !d.cave &&
        (map.blocked(pos.x, pos.z) || map.height(pos.x, pos.z) > pos.y - 0.2)
      )
        return false;
      target.set(d.x, d.y + 0.93, d.z);
      cam.position.copy(pos);
      cam.lookAt(target);
      cam.updateMatrixWorld();
      return true;
    }
    return false;
  };
}
