import * as T from "three";
import { random, camp, coats } from "../shared/world.js";
const mats = new Map(),
  geo = new Map();
export function mat(color, glow = false) {
  const key = color + ":" + glow;
  if (!mats.has(key))
    mats.set(
      key,
      glow
        ? new T.MeshBasicMaterial({ color, side: T.DoubleSide })
        : new T.MeshStandardMaterial({
            color,
            flatShading: true,
            roughness: 1,
            side: T.DoubleSide,
          }),
    );
  return mats.get(key);
}
export function group(scene, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  scene.add(g);
  g.position.set(x, y, z);
  return g;
}
export function piece(g, shape, color, x, y, z, w, h, d, glow = false) {
  if (!geo.has(shape))
    geo.set(
      shape,
      shape === "box"
        ? new T.BoxGeometry()
        : shape === "cone"
          ? new T.ConeGeometry(1, 1, 7)
          : shape === "rod"
            ? new T.CylinderGeometry(1, 1, 1, 8)
            : new T.DodecahedronGeometry(1),
    );
  const m = new T.Mesh(geo.get(shape), mat(color, glow));
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = !glow;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
const box = (g, ...a) => piece(g, "box", ...a);
const ball = (g, ...a) => piece(g, "ball", ...a);
function beam(g, a, b, r, col) {
  const start = new T.Vector3(...a),
    end = new T.Vector3(...b);
  const mid = start.clone().lerp(end, 0.5);
  const rod = piece(
    g,
    "rod",
    col,
    ...mid.toArray(),
    r,
    start.distanceTo(end),
    r,
  );
  rod.quaternion.setFromUnitVectors(
    new T.Vector3(0, 1, 0),
    end.sub(start).normalize(),
  );
  return rod;
}
export function campsite(scene) {
  const g = group(scene, 0, 4.8, 0),
    rand = random(991);
  const bark = 0x714432,
    cream = 0xffebbd,
    rope = 0xe9c383;
  function tent(i, angle, col, trim) {
    const t = group(g, camp[i][0], 0, camp[i][1]);
    t.rotation.y = angle;
    for (const side of [-1, 1]) {
      const panel = box(t, col, side * 0.95, 1.18, 0, 3.06, 0.08, 3.82);
      panel.rotation.z = -side * 0.89;
      for (const f of [-1, 1]) {
        beam(
          t,
          [side * 2, -0.04, 1.95 * f],
          [-side * 0.2, 2.65, 1.95 * f],
          0.056,
          bark,
        );
        beam(
          t,
          [side * 2.6, 0, 2.2 * f],
          [side * 0.8, 1.45, 1.8 * f],
          0.012,
          cream,
        );
        box(
          t,
          trim,
          side * 0.95,
          1.18,
          1.71 * f,
          3.06,
          0.097,
          0.13,
        ).rotation.z = -side * 0.89;
      }
    }
    function face(verts, c) {
      const tri = new T.BufferGeometry();
      tri.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
      tri.computeVertexNormals();
      const m = new T.Mesh(tri, mat(c));
      m.castShadow = m.receiveShadow = true;
      t.add(m);
    }
    for (const z of [-1.82, 1.82])
      face([-1.92, 0, z, 0, 2.39, z, 1.92, 0, z], col);
    face([-0.86, 0, 1.83, 0, 1.95, 1.83, 0.86, 0, 1.83], 0x392936);
    face([-0.87, 0, 1.85, 0, 1.95, 1.85, -1.48, 0, 2.13], trim);
    beam(t, [0, 2.4, -2.18], [0, 2.4, 2.18], 0.055, bark);
    box(t, 0xb34b33, 0, 0.022, 2.1, 1.7, 0.04, 1);
    for (let z = 1.7; z < 2.6; z += 0.22)
      box(t, cream, 0, 0.05, z, 1.68, 0.012, 0.048);
  }
  tent(0, 0.88, 0xff8532, 0xffcd68);
  tent(1, -0.69, 0x38a69d, 0xfee5a3);
  const fire = group(g, 0, 0, -3);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    ball(
      fire,
      i % 2 ? 0x746965 : 0x93857b,
      Math.sin(a) * 0.86,
      0.13,
      Math.cos(a) * 0.86,
      0.31,
      0.19 + rand() * 0.12,
      0.29,
    );
  }
  for (let i = 0; i < 6; i++) {
    const log = group(fire);
    log.rotation.y = (i * Math.PI) / 3;
    beam(log, [0, 0.14, 0.8], [0, 0.48, -0.12], 0.123, bark);
  }
  const flames = [];
  for (let i = 0; i < 14; i++)
    flames.push(
      piece(
        fire,
        "cone",
        i % 2 ? 0xff8d1d : 0xffec72,
        (rand() - 0.5) * 0.78,
        0.61,
        (rand() - 0.5) * 0.72,
        0.24,
        0.85,
        0.24,
        true,
      ),
    );
  const light = new T.PointLight(0xff9c43, 6, 9);
  light.position.y = 1.32;
  fire.add(light);
  const sparks = Array.from({ length: 24 }, () =>
    ball(
      fire,
      0xffcc56,
      rand() - 0.5,
      1,
      rand() - 0.5,
      0.025,
      0.045,
      0.025,
      true,
    ),
  );
  for (let i of [3, 4]) {
    const [x, z] = camp[i];
    beam(g, [x, 0, z], [x, 3.4, z], 0.072, bark);
    beam(g, [x - 0.43, 2.22, z], [x + 0.43, 2.22, z], 0.05, bark);
    lantern(x + 0.32, 1.83, z);
  }
  function lantern(x, y, z) {
    box(g, 0xffdb7b, x, y, z, 0.21, 0.38, 0.21, true);
    for (let d of [1, -1])
      box(g, 0x343244, x, y + 0.2 * d, z, 0.28, 0.07, 0.28);
    beam(g, [x, y + 0.21, z], [x, y + 0.4, z], 0.018, bark);
    const lamp = new T.PointLight(0xffc257, 2.1, 4);
    lamp.position.set(x, y, z);
    g.add(lamp);
  }
  function string(u) {
    return [-3.8 + u * 7.5, 3.29 - 0.58 * Math.sin(u * Math.PI), -1 - u * 2];
  }
  for (let i = 0; i < 16; i++) {
    const a = string(i / 16),
      b = string((i + 1) / 16);
    beam(g, a, b, 0.012, rope);
    const f = piece(
      g,
      "cone",
      [0xef6941, 0xffcd50, 0x33989c, cream][i % 4],
      a[0],
      a[1] - 0.16,
      a[2],
      0.163,
      0.35,
      0.036,
    );
    f.rotation.z = Math.PI;
    f.rotation.y = 0.26;
  }
  for (const side of [-1, 1]) {
    const x = side * 2.05;
    beam(g, [x, 0.25, -3.94], [x, 0.25, -1.86], 0.235, bark);
    beam(g, [x, 0.25, -1.86], [x, 0.25, -1.835], 0.19, 0xe9ba7a);
  }
  for (const [x, z] of [
    [-4.8, 0.4],
    [-5.53, 0.6],
    [5.2, -2],
    [5.56, -1.24],
  ]) {
    const crate = group(g, x, 0, z);
    crate.rotation.y = rand();
    box(crate, 0xb36b37, 0, 0.34, 0, 0.71, 0.7, 0.7);
    for (const y of [0.08, 0.6])
      box(crate, 0x714937, 0, y, 0, 0.75, 0.09, 0.74);
  }
  // Batch static camp geometry. Keep point lights and animated emissive parts separate.
  g.updateWorldMatrix(true, true);
  const xyz = [],
    tints = [],
    remove = [];
  g.traverse((m) => {
    if (!m.isMesh || m.material.isMeshBasicMaterial) return;
    const geom = m.geometry.index
      ? m.geometry.toNonIndexed()
      : m.geometry.clone();
    geom.applyMatrix4(m.matrixWorld);
    xyz.push(...geom.attributes.position.array);
    for (let i = 0; i < geom.attributes.position.count; i++)
      tints.push(...m.material.color.toArray());
    remove.push(m);
    geom.dispose();
  });
  remove.forEach((m) => m.removeFromParent());
  const combined = new T.BufferGeometry();
  combined.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  combined.setAttribute("color", new T.Float32BufferAttribute(tints, 3));
  combined.computeVertexNormals();
  const campMesh = new T.Mesh(
    combined,
    new T.MeshStandardMaterial({
      flatShading: true,
      vertexColors: true,
      side: T.DoubleSide,
    }),
  );
  campMesh.receiveShadow = campMesh.castShadow = true;
  scene.add(campMesh);
  return (time) => {
    light.intensity = 7 + Math.sin(time * 14) * 1.6;
    flames.forEach((m, i) => {
      m.scale.y = 0.85 + 0.37 * Math.sin(11 * time + i * 2);
      m.position.y = 0.34 + m.scale.y * 0.45;
    });
    sparks.forEach((m, i) => {
      m.position.y = 0.55 + ((i * 1.3 + time * 0.9) % 2);
      m.position.x = 0.45 * Math.sin(i * 12 + time) + 0.12 * (m.position.y - 1);
    });
  };
}
export function explorer(scene, index) {
  const root = group(scene),
    body = group(root),
    coat = coats[index % coats.length],
    boots = 0x452f32,
    pants = 0x29435b,
    skin = 0xf4b582,
    wool = 0xffeee1;
  const limbs = [];
  for (const side of [-1, 1]) {
    const leg = group(body, side * 0.123, 0.66, 0),
      arm = group(body, side * 0.311, 1.1, 0);
    box(leg, pants, 0, -0.22, 0, 0.202, 0.45, 0.24);
    box(leg, boots, 0, -0.53, -0.034, 0.215, 0.24, 0.32);
    box(leg, 0x965233, 0, -0.435, 0, 0.229, 0.071, 0.28);
    box(arm, coat, 0, -0.168, 0, 0.177, 0.425, 0.251);
    box(arm, wool, 0, -0.36, 0, 0.185, 0.057, 0.25);
    ball(arm, boots, 0, -0.46, 0, 0.106, 0.136, 0.123);
    limbs.push({ side, leg, arm });
  }
  box(body, coat, 0, 0.89, 0, 0.49, 0.586, 0.365);
  ball(body, skin, 0, 1.48, 0, 0.373, 0.376, 0.352);
  ball(body, 0x512f27, 0, 1.53, 0.071, 0.39, 0.354, 0.363);
  for (const side of [-1, 1]) {
    box(body, 0x301d29, side * 0.133, 1.465, -0.3, 0.046, 0.08, 0.038);
    box(body, 0xff8367, side * 0.216, 1.406, -0.24, 0.083, 0.029, 0.04);
  }
  const hat = [0xc44932, 0x23687c, 0xe49025, 0x813b52, 0x39415d, 0x348d82][
    index % 6
  ];
  ball(body, hat, 0, 1.726, 0, 0.424, 0.319, 0.41);
  piece(body, "rod", hat, 0, 1.67, 0, 0.431, 0.128, 0.422);
  ball(body, wool, 0, 2.038, 0, 0.104, 0.106, 0.101);
  piece(body, "rod", 0xe64728, 0, 1.225, 0, 0.345, 0.143, 0.314);
  const scarf = box(body, 0xe64728, -0.264, 1.04, 0.21, 0.14, 0.45, 0.065);
  for (const side of [-1, 1])
    box(body, boots, side * 0.166, 1.015, 0, 0.064, 0.38, 0.406);
  box(body, 0x254656, 0, 0.916, 0.266, 0.438, 0.456, 0.246);
  box(body, 0x477275, 0, 0.86, 0.39, 0.33, 0.191, 0.084);
  box(body, 0xfbc273, 0, 0.906, 0.443, 0.076, 0.076, 0.018).rotation.z = 0.785;
  beam(body, [-0.298, 1.144, 0.31], [0.298, 1.144, 0.31], 0.1, 0x9dc1b5);
  for (let d of [-1, 1])
    beam(
      body,
      [d * 0.176, 1.144, 0.31],
      [d * 0.211, 1.144, 0.31],
      0.105,
      boots,
    );
  const wing = group(root, 0, 2.46, 0);
  for (const side of [-1, 1]) {
    const tip = [2.3 * side, -0.44, 0.54];
    beam(wing, [0, 0.13, -0.7], tip, 0.04, boots);
    beam(
      wing,
      [side * 0.68, -1.16, 0],
      [side * 1.35, -0.21, 0.05],
      0.017,
      wool,
    );
    const points = [
      [0, 0.13, -0.7],
      [side * 0.08, 0.05, 1.12],
      [side * 1.27, -0.12, 0.68],
      tip,
    ];
    for (let i = 1; i < 3; i++) {
      const geom = new T.BufferGeometry();
      geom.setAttribute(
        "position",
        new T.Float32BufferAttribute(
          [...points[0], ...points[i], ...points[i + 1]],
          3,
        ),
      );
      geom.computeVertexNormals();
      wing.add(new T.Mesh(geom, mat(i === 1 ? 0x19aaa6 : 0xffc250)));
    }
  }
  wing.visible = false;
  return {
    root,
    animate(p, time) {
      wing.visible = !!p.glide;
      wing.rotation.z = Math.sin(time * 2) * 0.056;
      const a = time * (p.run ? 14 : 9),
        wave = p.moving ? Math.sin(a) * 0.71 : 0;
      body.rotation.x = p.swim ? -1.08 : p.run && p.moving ? -0.16 : 0;
      body.position.y = p.swim
        ? 0.72 + 0.05 * Math.cos(a * 0.6)
        : 0.014 * Math.sin(time * 3) + Math.abs(wave) * 0.09;
      scarf.rotation.x = -0.4 - 0.22 * Math.sin(a * 0.65);
      for (const { leg, arm, side } of limbs) {
        leg.rotation.x = p.vy ? side * 0.46 : wave * side;
        arm.rotation.x = p.swim ? Math.sin(a + side) * 1.5 : -leg.rotation.x;
        arm.rotation.z = side * (p.vy ? 1.23 : 0.12);
        if (p.climbing) {
          arm.rotation.z = side * 0.25;
          arm.rotation.x = 2.25 + wave * side;
          leg.rotation.x = 0.38 - wave * side;
        }
        if (p.guard && side === -1) arm.rotation.x = 1.23;
        if (p.hero?.cd && side === 1)
          arm.rotation.x = Math.sin(p.hero.cd * 5) * 1.57;
      }
    },
  };
}
