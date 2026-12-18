import * as T from "three";
export function trail(scene, map, p) {
  const markers = map.shrines.map((s) => {
    const root = new T.Group();
    root.position.set(s.x, s.y, s.z);
    scene.add(root);
    const glow = new T.MeshBasicMaterial({ color: 0xffca5f });
    const mist = new T.MeshBasicMaterial({
      color: 0xffe09c,
      transparent: true,
      opacity: 0.21,
      depthWrite: false,
    });
    const stone = new T.MeshStandardMaterial({
      color: 0x40656b,
      flatShading: true,
    });
    function add(geo, m, x, y, z) {
      const o = new T.Mesh(geo, m);
      o.position.set(x, y, z);
      root.add(o);
      return o;
    }
    add(new T.CylinderGeometry(2.7, 3.1, 1.6, 10), stone, 0, -0.75, 0);
    add(new T.TorusGeometry(2.52, 0.054, 5, 40), glow, 0, 0.095, 0).rotation.x =
      Math.PI / 2;
    add(new T.CylinderGeometry(0.075, 0.34, 48, 6, 1, true), mist, 0, 24, 0);
    for (let side of [-1, 1]) {
      add(
        new T.CylinderGeometry(0.21, 0.41, 4.8, 5),
        stone,
        side * 2.43,
        1.45,
        0,
      );
      add(new T.OctahedronGeometry(0.37), glow, side * 2.43, 4.16, 0);
    }
    const ring = add(new T.TorusGeometry(1.18, 0.066, 5, 32), glow, 0, 4.6, 0);
    const crystal = add(new T.OctahedronGeometry(0.54), glow, 0, 4.6, 0);
    crystal.scale.y = 1.55;
    return { glow, mist, ring, crystal };
  });
  const hud = document.createElement("div");
  hud.id = "quest";
  hud.innerHTML =
    '<b></b><div></div><progress max="100"></progress><small></small>';
  document.getElementById("hud").append(hud);
  const [title, hint, bar, stats] = hud.children;
  return (t, fps, ping, low) => {
    let nearest = Infinity,
      target = null,
      count = 0,
      near = false;
    markers.forEach(({ glow, mist, crystal, ring }, i) => {
      const lit = p.seals & (1 << i),
        s = map.shrines[i];
      glow.color.set(lit ? 0x65ffdc : 0xffc34a);
      mist.color.copy(glow.color);
      crystal.rotation.y = t;
      ring.rotation.y = t * 0.55;
      crystal.position.y = 4.6 + Math.sin(t * 2) * 0.16;
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d < 3.2) near = true;
      if (lit) count++;
      else if (d < nearest) {
        nearest = d;
        target = s;
      }
    });
    const bearing = target
      ? Math.atan2(target.x - p.x, p.z - target.z) - p.yaw
      : 0;
    const arrow = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][
      ((Math.round((bearing * 4) / Math.PI) % 8) + 8) % 8
    ];
    title.textContent =
      "风脉巡礼　" +
      count +
      " / 3　" +
      (target
        ? arrow + " " + target.name + " · " + Math.round(nearest) + " m"
        : "全岛风台已唤醒");
    hint.textContent = p.glide
      ? "滑翔中 · 松开空格收翼"
      : p.vy
        ? "按住空格滑翔 · W 前进"
        : near
          ? "风台已唤醒 · 空格乘风起飞"
          : count === 3
            ? "解锁乘风跳 · Shift + 空格 · 45 体力"
            : "踏上金色风台 · M 查看方位";
    bar.value = p.energy ?? 100;
    stats.textContent =
      fps +
      " FPS　" +
      (ping === null ? "" : ping + " ms　") +
      "P " +
      (low ? "流畅" : "均衡");
  };
}
