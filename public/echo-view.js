import * as T from "three";
import { piece, group, explorer, mat } from "./art.js";
import { random } from "../shared/world.js";
import {
  plates,
  guide,
  keeper,
  exit,
  distance,
  charged,
  tide,
  weather,
  boss,
} from "../shared/echo.js";
const gold = 0xffcb66,
  ice = 0x75fff0,
  rock = 0x284254,
  stone = 0x517387,
  ink = 0x14233b,
  red = 0xff553b;
const box = (g, ...a) => piece(g, "box", ...a);
const rod = (g, ...a) => piece(g, "rod", ...a);
const orb = (g, ...a) => piece(g, "gem", ...a);
const oct = new T.OctahedronGeometry(1);
function gem(g, c, x, y, z, s, lit = true) {
  const a = new T.Mesh(oct, mat(c, lit));
  a.position.set(x, y, z);
  a.scale.set(s, s * 1.55, s);
  g.add(a);
  return a;
}
const hoop = new T.TorusGeometry(1, 0.028, 5, 44);
function ring(g, c, x, y, z, r, flat = false) {
  const o = new T.Mesh(hoop, mat(c, true));
  g.add(o);
  o.position.set(x, y, z);
  o.scale.setScalar(r);
  if (flat) o.rotation.x = Math.PI / 2;
  return o;
}
function lamp(g, x, y, z, c, intensity = 30) {
  const l = new T.PointLight(c, intensity, 13);
  l.position.set(x, y, z);
  g.add(l);
}
function arch(g, x, y, z) {
  const root = group(g, x, y, z);
  for (const side of [-1, 1]) {
    box(root, rock, side * 2.65, 1, 0, 1.1, 8, 1.3);
    box(root, stone, side * 2.65, 4.8, 0, 1.45, 0.59, 1.6);
    box(root, gold, side * 2.65, 2.6, 0.67, 0.08, 3.6, 0.05, true);
    box(root, ink, side * 2.65, 0.24, 0, 1.67, 1.2, 1.86);
    gem(root, ice, side * 2.65, 5.65, 0, 0.29);
  }
  box(root, rock, 0, 5, 0, 7.8, 0.44, 1.4);
  box(root, gold, 0, 5.21, 0, 7.95, 0.1, 1.48, true);
  ring(root, ice, 0, 2.65, 0, 2.21);
  const spin = ring(root, gold, 0, 2.65, 0, 1.86);
  for (let i = 0; i < 8; i++)
    gem(
      spin,
      ice,
      Math.cos((i * Math.PI) / 4),
      Math.sin((i * Math.PI) / 4),
      0,
      0.065,
    );
  return spin;
}
function stars(parent, n, r, height) {
  const rng = random(323),
    points = new Float32Array(n * 3);
  for (let i = 0; i < n; i++)
    points.set([(rng() - 0.5) * r, rng() * height, (rng() - 0.5) * r], i * 3);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(points, 3));
  const o = new T.Points(
    g,
    new T.PointsMaterial({
      size: 0.075,
      color: 0xffdf8f,
      transparent: true,
      opacity: 0.87,
      depthWrite: false,
    }),
  );
  parent.add(o);
  return o;
}
// Merge rigid scenery in local coordinates. Animated parts remain separate.
export function bake(root) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert();
  for (const lit of [true, false]) {
    const points = [],
      colors = [],
      objects = [];
    root.traverse((o) => {
      if (
        !o.isMesh ||
        o.visible === false ||
        Boolean(o.material.isMeshBasicMaterial) !== lit
      )
        return;
      let a = o.parent;
      while (a && a !== root) {
        if (!a.visible) return;
        a = a.parent;
      }
      const g = o.geometry.index
        ? o.geometry.toNonIndexed()
        : o.geometry.clone();
      g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
      points.push(...g.attributes.position.array);
      for (let i = 0; i < g.attributes.position.count; i++)
        colors.push(...o.material.color.toArray());
      objects.push(o);
      g.dispose();
    });
    if (!points.length) continue;
    objects.forEach((o) => o.removeFromParent());
    const geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geom.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geom.computeVertexNormals();
    const m = new T.Mesh(
      geom,
      lit
        ? new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
        : new T.MeshStandardMaterial({
            vertexColors: true,
            side: T.DoubleSide,
            flatShading: true,
          }),
    );
    m.castShadow = m.receiveShadow = !lit;
    root.add(m);
  }
}
function migration(scene) {
  const whale = group(scene);
  const blue = 0x246284;
  orb(whale, blue, 0, 0, 0, 6, 2.5, 2.45);
  orb(whale, 0x8adadd, 1, -1, 0, 5, 1.65, 2.1);
  orb(whale, blue, -5, 0.16, 0, 4, 1.44, 1.28);
  const fins = [],
    tail = group(whale, -7.8, 0.3, 0);
  for (const side of [-1, 1]) {
    orb(tail, blue, -1, 0, side * 1.9, 1.52, 0.31, 2.78).rotation.y =
      side * 0.41;
    const fin = group(whale, 1, 0, side * 1.6);
    orb(fin, blue, -1, 0, side * 2.75, 1.58, 0.43, 3.5).rotation.y =
      -side * 0.47;
    for (let i = 0; i < 4; i++) gem(fin, ice, -1, 0, side * (i + 2), 0.12);
    fins.push(fin);
    orb(whale, ice, 3.8, 0.39, side * 1.83, 0.31, 0.22, 0.21, true);
  }
  ring(whale, gold, 1, 3.5, 0, 2.45, true);
  const sparks = stars(whale, 150, 9, 3);
  sparks.position.set(-11, -1.7, 0);
  return (w, t) => {
    const since = w.time - (w.celebrate ?? -100);
    whale.visible = since < 58 || tide(w);
    if (!whale.visible) return;
    const a = since < 58 ? since * 0.096 : w.time * 0.081;
    whale.position.set(
      Math.sin(a) * 36,
      17 + Math.sin(t) * 1.8,
      -Math.cos(a) * 36,
    );
    whale.rotation.y = -a;
    tail.rotation.z = 0.45 * Math.sin(t * 2);
    fins.forEach(
      (f, i) => (f.rotation.x = (i ? 1 : -1) * 0.45 * Math.sin(t * 1.6)),
    );
  };
}
function vault(scene) {
  scene.background = new T.Color(0x0f1738);
  scene.fog = new T.FogExp2(0x142043, 0.024);
  scene.add(new T.HemisphereLight(0xb8edff, 0x7f6fc9, 1.56));
  const key = new T.DirectionalLight(0xc6eaff, 1.8);
  key.position.set(8, 16, 5);
  scene.add(key);
  const obsidian = 0x19243d;
  box(scene, obsidian, 0, -0.58, 0, 26, 1, 38);
  // Cut-stone floor with fine inlaid bands at the seam between chambers.
  const floor = new T.InstancedMesh(
    new T.BoxGeometry(1.975, 0.12, 1.975),
    new T.MeshStandardMaterial({ roughness: 0.5 }),
    12 * 18,
  );
  for (let i = 0; i < 216; i++) {
    floor.setMatrixAt(
      i,
      new T.Matrix4().makeTranslation(
        (i % 12) * 2 - 11,
        -0.06,
        Math.floor(i / 12) * 2 - 17,
      ),
    );
    floor.setColorAt(
      i,
      new T.Color(
        [0x384966, 0x394c69, 0x344462, 0x334562][
          (i + Math.floor(i / 12) * 3) % 4
        ],
      ),
    );
  }
  scene.add(floor);
  for (const side of [-1, 1]) {
    box(scene, rock, side * 12.65, 3, 0, 1.1, 8, 38);
    box(scene, rock, 0, 3, side * 18.65, 26, 8, 1.1);
    box(scene, ink, side * 8, 3.8, 0, 8, 8, 1);
    for (let j = -15; j < 18; j += 6) {
      const x = side * 11.75;
      rod(scene, stone, x, 4, j, 0.84, 10, 0.84);
      for (const y of [0.6, 6.2])
        rod(scene, gold, x, y, j, 1.04, 0.12, 1.04, true);
      gem(scene, ice, x - side * 1.1, 3, j, 0.33);
    }
    for (const z of [3, -10])
      lamp(scene, side * 7, 3, z, side === 1 ? 0xff9244 : 0x37e7ff, 54);
    box(scene, ice, side * 4, 0.013, 6, 0.045, 0.025, 6, true);
    box(scene, rock, side * 3.9, 3, 0, 0.68, 6, 1.4);
    box(scene, gold, side * 3.9, 3, 0.72, 0.083, 6, 0.06, true);
  }
  box(scene, ink, 0, 7.2, 0, 9, 2.4, 1.4);
  const door = group(scene);
  box(door, 0x334565, 0, 3, 0, 7.7, 6, 0.67);
  for (let j = -3; j <= 3; j++) box(door, rock, j, 3, 0.42, 0.88, 5.96, 0.21);
  ring(door, gold, 0, 3, 0.58, 1.88);
  ring(door, ice, 0, 3, 0.59, 1.4);
  gem(door, gold, 0, 3, 0.68, 0.68);
  const dial = group(scene, 0, 5, -17.85);
  for (const r of [2.7, 3.5, 4.45])
    ring(dial, r === 3.5 ? gold : ice, 0, 0, 0, r);
  for (let j = 0; j < 16; j++) {
    const a = (j * Math.PI) / 8;
    box(
      dial,
      gold,
      Math.sin(a) * 3.95,
      Math.cos(a) * 3.95,
      0,
      0.15,
      0.68,
      0.16,
      true,
    ).rotation.z = -a;
  }
  for (const r of [4, 8]) ring(scene, 0x75d1dc, 0, 0.04, -9, r, true);
  const pads = plates.map((s) => {
    rod(scene, rock, s.x, 0.01, s.z, 1.44, 0.15, 1.44);
    return ring(scene, gold, s.x, 0.12, s.z, 1.28, true);
  });
  const weights = plates.map(() => {
    const g = group(scene);
    box(g, 0x804633, 0, 0.84, 0, 1.7, 1.7, 1.7);
    for (const y of [0.2, 1.49]) box(g, 0xe89948, 0, y, 0, 1.76, 0.14, 1.76);
    box(g, gold, 0, 0.83, 0.87, 0.61, 0.61, 0.04, true).rotation.z =
      Math.PI / 4;
    return g;
  });
  const echoes = [];
  const heart = group(scene, 0, 0, -13);
  ring(heart, gold, 0, 1.8, 0, 1.44);
  gem(heart, ice, 0, 1.8, 0, 0.68);
  ring(heart, gold, 0, 0.08, 0, 3, true);
  const dust = stars(scene, 530, 34, 10);
  const back = arch(scene, 0, 0, exit.z + 1.5);
  const mason = explorer(scene, 3);
  mason.root.position.set(keeper.x, 0, keeper.z);
  mason.root.rotation.y = 1.5;
  bake(mason.root);
  gem(mason.root, gold, 0, 2.6, 0, 0.15);
  return (w, party, t) => {
    dial.rotation.z = t * 0.087;
    back.rotation.z = -t * 0.3;
    dust.position.y = Math.sin(t * 0.5) * 0.42;
    door.position.y = w.open ? 6.6 : 0;
    pads.forEach((m, i) => {
      m.material = mat(charged(w, party, plates[i]) ? ice : gold, true);
      const b = w.boxes[i];
      weights[i].position.set(b.x, 0, b.z);
    });
    const e = boss(w);
    echoes.forEach((m) => (m.visible = false));
    e.marks?.forEach(({ x, z }, i) => {
      if (!echoes[i]) {
        const marker = group(scene);
        ring(marker, red, 0, 0.15, 0, 2.7, true);
        marker.countdown = ring(marker, gold, 0, 0.17, 0, 1, true);
        echoes.push(marker);
      }
      const m = echoes[i];
      m.visible = true;
      m.position.set(x, 0, z);
      m.countdown.scale.setScalar(
        2.7 * Math.max(0, (e.impact - w.time) / 1.55),
      );
    });
    heart.visible = !!e.dead;
    heart.rotation.y = t;
  };
}
function sentinel(scene, big) {
  const root = group(scene),
    g = group(root);
  const scale = big ? 2.15 : 1;
  g.scale.setScalar(scale);
  const shell = orb(g, big ? 0x374a6c : 0x39436a, 0, 1.12, 0, 0.92, 0.93, 0.74);
  orb(g, 0x14112d, 0, 1.26, -0.51, 0.64, 0.41, 0.37);
  gem(g, red, 0, 1.25, -0.88, 0.17);
  for (const s of [-1, 1]) {
    piece(
      g,
      "cone",
      big ? 0xffb646 : 0xbe79e3,
      0.53 * s,
      1.97,
      0,
      0.22,
      1.19,
      0.22,
    ).rotation.z = -s * 0.53;
    orb(g, rock, 0.91 * s, 0.88, 0, 0.39, 0.54, 0.52);
    box(g, gold, s * 0.9, 0.99, -0.3, 0.38, 0.09, 0.51, true);
    orb(g, ink, s * 0.46, 0.29, 0, 0.31, 0.32, 0.47);
    if (big) {
      gem(g, red, s * 1.07, 1.48, 0, 0.22);
      if (s === 1) ring(g, gold, 0, 1.45, 0.52, 1.32);
    }
  }
  const warning = ring(root, red, 0, 0.1, 0, 1, true);
  const bar = group(root, 0, scale * 2.96, 0);
  box(bar, ink, 0, 0, 0, 2.1, 0.16, 0.045);
  const hp = box(bar, red, 0, 0, 0.038, 2, 0.095, 0.03, true);
  return (e, map, camera, t, dt) => {
    root.visible = !e.dead && (big || distance(e, camera.position) < 54);
    if (!root.visible) return;
    const y = e.cave ? 0 : map.height(e.x, e.z);
    const pose = new T.Vector3(e.x, y, e.z);
    root.position.lerp(
      pose,
      root.position.distanceTo(pose) > 3 ? 1 : 1 - Math.exp(-20 * dt),
    );
    g.rotation.y = -e.yaw;
    g.position.y = 0.11 * Math.sin(t * 4);
    g.rotation.x = e.wind ? -0.23 : 0;
    shell.material = mat(
      e.flash ? 0xffeeb7 : big ? 0x374a6c : 0x39436a,
      !!e.flash,
    );
    warning.visible = e.wind > 0;
    warning.scale.setScalar(e.radius || 1);
    bar.quaternion.copy(camera.quaternion);
    hp.scale.x = (2 * e.hp) / e.max;
    hp.position.x = hp.scale.x * 0.5 - 1;
  };
}
export function gear(root) {
  const g = group(root),
    blade = group(g, 0.44, 0.85, -0.14),
    shield = group(g, -0.43, 0.91, -0.21),
    bow = group(g, 0.46, 1, -0.45);
  box(blade, 0x593535, 0, 0.03, 0, 0.09, 0.58, 0.09);
  const edge = box(blade, 0xc7f5ff, 0, 0.89, 0, 0.13, 1.24, 0.065);
  box(blade, gold, 0, 0.27, 0, 0.5, 0.09, 0.13);
  rod(shield, 0x1a5a65, 0, 0, 0, 0.44, 0.115, 0.44).rotation.x = Math.PI / 2;
  for (const d of [-1, 1]) {
    ring(shield, gold, 0, 0, 0.066 * d, 0.397);
    gem(shield, ice, 0, 0, 0.078 * d, 0.105);
  }
  for (const s of [-1, 1])
    box(bow, 0xe19852, 0, 0.36 * s, 0, 0.071, 0.81, 0.07).rotation.x = s * 0.42;
  box(bow, 0xf6e5b7, 0, 0, 0.155, 0.018, 1.5, 0.018);
  const crown = ring(root, gold, 0, 2.28, 0, 0.41, true);
  const signal = gem(root, ice, 0, 3.4, 0, 0.24);
  return (p, t) => {
    const h = p.hero;
    if (!h) return;
    g.visible = !p.swim && !p.glide && !p.climbing && h.hp > 0;
    blade.visible = shield.visible = h.weapon === "sword";
    bow.visible = !blade.visible;
    blade.rotation.x = -0.48 - (h.cd ? Math.sin(h.cd * 7.4) * 1.54 : 0);
    blade.rotation.z = -0.32 + (h.cd ? Math.sin(h.cd * 7) * 1.5 : 0);
    edge.material = mat(h.level ? ice : 0xc7f5ff, h.level > 0);
    shield.position.z = p.guard ? -0.62 : -0.21;
    shield.position.x = p.guard ? -0.08 : -0.43;
    crown.visible = !!h.crowns;
    signal.visible = !!p.signal || !h.hp;
    signal.position.y = 3.18 + Math.sin(t * 4) * 0.19;
    root.rotation.x = p.roll ? (-Math.PI * 2 * p.roll) / 0.33 : 0;
    root.rotation.z = h.hp ? 0 : 1.46;
    if (p.roll) root.position.y += 0.93 * (1 - Math.cos(root.rotation.x));
    if (!h.hp) root.position.y += 0.32;
  };
}
export function vista(surface, below, map, L) {
  const vaultStep = vault(below);
  const gate = arch(
    surface,
    L.gate.x,
    map.height(L.gate.x, L.gate.z),
    L.gate.z,
  );
  const npc = explorer(surface, 2);
  npc.root.position.set(guide.x, 4.8, guide.z);
  npc.root.rotation.y = 2.12;
  bake(npc.root);
  const mark = gem(npc.root, gold, 0, 2.73, 0, 0.17);
  const tower = group(surface, 0, map.height(0, 12), 12.95);
  box(tower, rock, 0, 1.84, 0, 6.8, 7.28, 6);
  box(tower, stone, 0, 5.32, 0, 6.91, 0.37, 6.1);
  for (let j = 0; j < 8; j++)
    box(tower, 0xb09059, 0, 0.37 + j * 0.66, -3.06, 1.43, 0.12, 0.17);
  ring(tower, gold, 0, 5.55, 0, 2.32, true);
  rod(
    surface,
    0x764329,
    6,
    map.height(6, 6) + 0.5,
    6,
    0.56,
    4.8,
    0.56,
  ).rotation.z = Math.PI / 2;
  bake(tower);
  const chest = group(surface, 0, map.height(0, 12) + 5.53, 13);
  box(chest, 0x984831, 0, 0.52, 0, 1.56, 1, 1.02);
  for (const side of [-1, 1])
    box(chest, gold, 0.57 * side, 0.52, 0, 0.12, 1.08, 1.06);
  box(chest, gold, 0, 0.77, 0, 1.62, 0.1, 1.08, true);
  gem(chest, ice, 0, 1.57, 0, 0.23);
  bake(chest);
  const migrate = migration(surface);
  const nodes = L.nodes.map((n) => {
    const o = group(surface, n.x, map.height(n.x, n.z), n.z);
    if (n.kind === "ore") {
      gem(o, 0x57dee9, 0, 0.41, 0, 0.43);
      gem(o, 0x448ca9, 0.37, 0.25, 0, 0.27, false);
    } else {
      for (const s of [-1, 1])
        orb(o, 0x338852, s * 0.18, 0.28, 0, 0.22, 0.44, 0.21).rotation.z =
          -s * 0.6;
      if (n.kind === "fruit")
        for (let j = 0; j < 3; j++)
          orb(
            o,
            0xff523b,
            0.22 * Math.sin(j * 2.1),
            0.51 + j * 0.08,
            0.2 * Math.cos(j * 2.1),
            0.18,
            0.18,
            0.18,
          );
      else gem(o, 0x89ffb5, 0, 0.76, 0, 0.16);
    }
    gem(o, gold, 0, 1.29, 0, 0.056);
    return o;
  });
  // One instance group per primitive and tint instead of a draw per berry.
  const pools = new Map();
  nodes.forEach((node, i) => {
    node.updateWorldMatrix(true, true);
    node.traverse((o) => {
      if (!o.isMesh) return;
      const id = o.geometry.uuid + o.material.uuid;
      if (!pools.has(id))
        pools.set(id, {
          mesh: new T.InstancedMesh(o.geometry, o.material, nodes.length * 4),
          items: [],
        });
      pools.get(id).items.push([i, o.matrixWorld.clone()]);
    });
    node.removeFromParent();
  });
  for (const { mesh } of pools.values()) {
    mesh.frustumCulled = false;
    surface.add(mesh);
  }
  let last = -1;
  function resources(p, w, t) {
    if (t - last < 0.23) return;
    last = t;
    for (const { mesh, items } of pools.values()) {
      mesh.count = 0;
      for (const [i, m] of items)
        if (distance(L.nodes[i], p) < 48 && !(w.cool[i] > w.time))
          mesh.setMatrixAt(mesh.count++, m);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  const fall = group(
    surface,
    L.fall.x,
    map.height(L.fall.x, L.fall.z),
    L.fall.z,
  );
  gem(fall, 0xedaaff, 0, 2, 0, 1);
  ring(fall, gold, 0, 2, 0, 2);
  rod(fall, ice, 0, 21, 0, 0.052, 42, 0.052, true);
  const dust = stars(surface, 190, 32, 5);
  const rainG = new T.BufferGeometry(),
    rainArr = new Float32Array(420 * 6),
    rand = random(2345);
  const drops = Array.from({ length: 420 }, () => [
    rand() * 30 - 15,
    rand() * 17,
    rand() * 30 - 15,
  ]);
  rainG.setAttribute("position", new T.BufferAttribute(rainArr, 3));
  const rain = new T.LineSegments(
    rainG,
    new T.LineBasicMaterial({
      color: 0xd4faff,
      transparent: true,
      opacity: 0.47,
    }),
  );
  rain.frustumCulled = false;
  surface.add(rain);
  const mobs = [],
    shots = [];
  return (w, p, party, camera, t, dt) => {
    if (p.cave) vaultStep(w, party, t);
    else {
      mark.position.y = 2.66 + Math.sin(t * 3) * 0.11;
      gate.rotation.z = 0.44 * t;
      fall.visible = tide(w);
      fall.rotation.y = t;
      resources(p, w, t);
      chest.visible = !p.hero.cache;
      migrate(w, t);
      dust.position.set(p.x, p.y + Math.sin(t * 0.7) * 0.55, p.z);
      dust.rotation.y = 0.07 * t;
      rain.visible = weather(w) === "阵雨";
      if (rain.visible) {
        rain.position.copy(p);
        drops.forEach(([x, y, z], i) => {
          const h = 16 - ((t * 15 + y) % 17);
          rainArr.set([x, h, z, x + 0.07, h - 0.57, z], i * 6);
        });
        rainG.attributes.position.needsUpdate = true;
      }
    }
    w.enemies.forEach((e, i) => {
      mobs[i] ??= sentinel(e.cave ? below : surface, e.boss);
      if (p.cave === e.cave) mobs[i](e, map, camera, t, dt);
    });
    for (const s of shots) s.visible = false;
    w.arrows.forEach((a, i) => {
      const scene = a.cave ? below : surface;
      const o = (shots[i] ??= box(
        scene,
        gold,
        0,
        0,
        0,
        0.075,
        0.075,
        1.12,
        true,
      ));
      if (o.parent !== scene) scene.add(o);
      o.position.set(a.x, a.y, a.z);
      o.lookAt(a.x + a.vx, a.y + a.vy, a.z + a.vz);
      o.visible = true;
    });
  };
}
