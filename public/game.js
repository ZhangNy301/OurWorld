import { trail } from "./trail.js";
import * as T from "three";
import { world, move, coats, clamp, region } from "../shared/world.js";
import { landscape } from "./land.js";
import { explorer } from "./art.js";
const $ = (id) => document.getElementById(id);
let timeout;
export function toast(text) {
  clearTimeout(timeout);
  $("notice").textContent = text;
  timeout = setTimeout(() => ($("notice").textContent = ""), 3300);
}
function drawAtlas(map) {
  const a = document.createElement("canvas");
  a.width = a.height = 1024;
  const c = a.getContext("2d");
  for (let i = 0; i < map.grid.length; i++) {
    const y = map.grid[i];
    c.fillStyle =
      y <= 0
        ? "#49adbd"
        : y < 2
          ? "#f1d794"
          : y < 19
            ? "#aaca6d"
            : y < 37
              ? "#80ae61"
              : y < 56
                ? "#848e71"
                : y < 72
                  ? "#bdb095"
                  : "#f8f5dc";
    c.fillRect((i % 257) * 4 - 2, Math.floor(i / 257) * 4 - 2, 4, 4);
  }
  for (const { x, z } of map.trees) {
    c.fillStyle = "#2d7453aa";
    c.beginPath();
    c.arc(x + 512, z + 512, 3.1, 0, Math.PI * 2);
    c.fill();
  }
  return a;
}
export function game({ seed, id, state, hour, offline, send, menu }) {
  const renderer = new T.WebGLRenderer({
    canvas: $("view"),
    antialias: true,
    powerPreference: "high-performance",
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(62, 1, 0.075, 1500);
  let low = false,
    manual = false,
    fps = 0,
    frames = 0,
    stamp = performance.now(),
    ping = null,
    slow = 0;
  function resize() {
    scene.userData.low = low;
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        low ? 0.8 : 1.15,
        Math.sqrt((low ? 610000 : 1460000) / (innerWidth * innerHeight)),
      ),
    );
    renderer.setSize(innerWidth, innerHeight);
  }
  resize();
  window.addEventListener("resize", resize);
  const map = world(seed),
    renderLand = landscape(renderer, scene, map, camera),
    atlas = drawAtlas(map);
  const p = { ...state },
    avatar = explorer(scene, (id - 1) % coats.length);
  const updateTrail = trail(scene, map, p);
  const history = [];
  let yaw = p.yaw,
    pitch = 0.107,
    first = false,
    remote = [],
    keys = {},
    elapsed = 0,
    jump = false,
    connected = true;
  const others = new Map(),
    cameraPoint = new T.Vector3(),
    v = new T.Vector3(),
    look = new T.Vector3();
  function drawMap(canvas, full = false) {
    const c = canvas.getContext("2d"),
      size = canvas.width,
      scale = full ? size / 1024 : 1.24;
    c.fillStyle = "#49adbd";
    c.fillRect(0, 0, size, size);
    const X = (x) => size / 2 + (x - (full ? 0 : p.x)) * scale,
      Z = (z) => size / 2 + (z - (full ? 0 : p.z)) * scale;
    c.drawImage(atlas, X(-512), Z(-512), 1024 * scale, 1024 * scale);
    function dot(x, z, color, r) {
      c.beginPath();
      c.arc(X(x), Z(z), r, 0, Math.PI * 2);
      c.fillStyle = color;
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = "white";
      c.stroke();
    }
    map.shrines.forEach((s, i) =>
      dot(s.x, s.z, p.seals & (1 << i) ? "#16c7ae" : "#ffb822", full ? 12 : 8),
    );
    dot(0, -3, "#cb702b", 8);
    for (const a of remote) dot(a.x, a.z, coats[(a.id - 1) % 6], 8);
    c.save();
    c.translate(X(p.x), Z(p.z));
    c.rotate(yaw);
    c.beginPath();
    c.moveTo(0, -17);
    c.lineTo(12, 13);
    c.lineTo(0, 8);
    c.lineTo(-12, 13);
    c.closePath();
    c.fillStyle = "#163038";
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = "#fff";
    c.stroke();
    c.restore();
  }
  function toggleView() {
    first = !first;
    avatar.root.visible = !first;
    $("reticle").style.display = first ? "block" : "none";
    toast(first ? "第一人称" : "第三人称");
  }
  function reset() {
    keys = {};
    jump = false;
  }
  function open(mode) {
    reset();
    document.exitPointerLock?.();
    menu(mode, p, drawMap);
  }
  const canvas = $("view");
  canvas.onclick = () => {
    if (!document.pointerLockElement)
      canvas.requestPointerLock?.()?.catch(() => toast("按住鼠标拖动视角"));
  };
  window.addEventListener("mousemove", (e) => {
    if ($("panel").open || (!document.pointerLockElement && !(e.buttons & 1)))
      return;
    yaw += e.movementX * 0.0026;
    pitch = clamp(pitch + e.movementY * 0.0026, -1.18, 1.25);
  });
  window.addEventListener("keydown", (e) => {
    if (e.code === "F8") e.preventDefault();
    if ($("panel").open) {
      if (e.code === "F8") $("panel").close();
      return;
    }
    if (e.repeat) return;
    keys[e.code] = true;
    if (e.code === "KeyP") {
      manual = true;
      low = !low;
      resize();
      toast(low ? "流畅画质" : "均衡画质");
    }
    if (e.code === "KeyV") toggleView();
    if (e.code === "Space") {
      e.preventDefault();
      jump = true;
    }
    if (e.code === "KeyM") open("map");
    if (e.code === "F8") open("ideas");
    if (e.code === "KeyH") open("menu");
  });
  window.addEventListener("keyup", (e) => delete keys[e.code]);
  window.addEventListener("blur", reset);
  document.addEventListener("visibilitychange", reset);
  $("ideas").onclick = () => open("ideas");
  $("options").onclick = () => open("menu");
  $("radar").onclick = () => open("map");
  $("hud").hidden = false;
  $("intro").hidden = true;
  const ticks = Array.from({ length: 13 }, () => {
    const s = document.createElement("span");
    $("bearing").append(s);
    return s;
  });
  let last = performance.now(),
    lastHUD = -1,
    lastSent = -1;
  const held = (code) => (keys[code] ? 1 : 0);
  function updateHUD() {
    const minutes = Math.floor(hour * 60) % 1440;
    $("clock").textContent =
      (hour >= 6 && hour < 18 ? "☀  " : "☾  ") +
      String(Math.floor(minutes / 60)).padStart(2, "0") +
      ":" +
      String(minutes % 60).padStart(2, "0");
    $("online").textContent = offline
      ? "单人试玩"
      : connected
        ? remote.length + 1 + " 人在线"
        : "重连中";
    $("region").textContent = region(p);
    drawMap($("mini"));
    if ($("atlas")) drawMap($("atlas"), true);
  }
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    frames++;
    if (now - stamp >= 1000) {
      fps = Math.round((frames * 1000) / (now - stamp));
      frames = 0;
      stamp = now;
      if (!offline) send({ ping: Math.round(performance.now()) });
      slow = fps < 36 && !document.hidden ? slow + 1 : 0;
      if (!manual && !low && slow >= 3) {
        low = true;
        resize();
        toast("自动切换流畅画质 · P 可切换");
      }
    }
    elapsed += dt;
    hour = (hour + dt / 60) % 24;
    yaw += (held("ArrowRight") - held("ArrowLeft")) * dt * 2;
    pitch = clamp(
      pitch + (held("ArrowDown") - held("ArrowUp")) * dt,
      -1.18,
      1.25,
    );
    const input = {
      f: held("KeyW") - held("KeyS"),
      r: held("KeyD") - held("KeyA"),
      run: !!(keys.ShiftLeft || keys.ShiftRight),
      wing: !!keys.Space,
      jump,
      yaw,
    };
    if (connected) {
      if (jump || elapsed - lastSent >= 0.04) {
        send(input);
        lastSent = elapsed;
      }
      const count = Math.max(1, Math.ceil(dt * 40));
      for (let j = 0; j < count; j++) move(map, p, input, dt / count);
    }
    if (!offline) {
      history.push({ t: now, x: p.x, z: p.z, y: p.y });
      while (history.length > 1 && history[0].t < now - 800) history.shift();
    }
    jump = false;
    avatar.root.position.set(p.x, p.y, p.z);
    avatar.root.rotation.y = -yaw;
    avatar.animate(p, elapsed);
    const head = p.y + 1.56;
    look.set(
      Math.sin(yaw) * Math.cos(pitch),
      -Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch),
    );
    cameraPoint.set(p.x, head, p.z);
    if (!first) {
      for (let i = 0.2; i < (p.glide ? 7.2 : 5.45); i += 0.2) {
        v.set(p.x, head + (p.glide ? 1.5 : 0.68), p.z).addScaledVector(
          look,
          -i,
        );
        if (
          v.y < Math.max(0.1, map.height(v.x, v.z) + 0.19) ||
          (map.blocked(v.x, v.z) && v.y < map.height(v.x, v.z) + 2.6)
        )
          break;
        cameraPoint.copy(v);
      }
      avatar.root.visible = cameraPoint.distanceTo(avatar.root.position) > 2.02;
    }
    camera.position.copy(cameraPoint);
    camera.lookAt(v.copy(cameraPoint).add(look));
    camera.updateMatrixWorld();
    for (const a of remote) {
      const o = others.get(a.id);
      o.root.position.lerp(v.set(a.x, a.y, a.z), 1 - Math.exp(-dt * 14));
      o.root.rotation.y = -a.yaw;
      o.animate(a, elapsed);
      v.y += 2.4;
      const near = v.distanceTo(camera.position) < 64;
      v.project(camera);
      o.name.hidden = !near || v.z > 1 || v.z < 0;
      o.name.style.left = (v.x + 1) * 50 + "%";
      o.name.style.top = (1 - v.y) * 50 + "%";
    }
    const bearing = (yaw * 8) / Math.PI;
    ticks.forEach((s, i) => {
      const k = Math.floor(bearing) + i - 6;
      s.style.left = 132 + (k - bearing) * 32 + "px";
      s.textContent =
        k % 2
          ? "·"
          : ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][
              (((k / 2) % 8) + 8) % 8
            ];
    });
    if (elapsed - lastHUD > 0.15) {
      updateHUD();
      updateTrail(elapsed, fps, ping, low);
      lastHUD = elapsed;
    }
    renderLand(elapsed, hour, p);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return {
    ping(ms) {
      ping = Math.max(0, Math.round(ms));
    },
    sync(data) {
      connected = true;
      hour = data.hour;
      const me = data.players.find((a) => a.id === id);
      if (!me) return;
      // Compare with our position when the input was sent, not the current camera.
      const then = performance.now() - Math.min(500, ping ?? 50);
      const ref = history.find((sample) => sample.t >= then) ?? p;
      const dx = me.x - ref.x,
        dz = me.z - ref.z,
        error = Math.hypot(dx, dz);
      const dy = me.y - ref.y;
      p.seals = me.seals ?? 0;
      if (error > 4 || Math.abs(dy) > 6) {
        Object.assign(p, me);
        history.length = 0;
      } else {
        if (!p.moving || error > 0.3) {
          p.x += dx * 0.16;
          p.z += dz * 0.16;
        }
        if (Math.abs(dy) > 0.55) {
          p.y += dy * 0.16;
          p.vy += (me.vy - p.vy) * 0.18;
        }
        if (Math.abs(me.energy - p.energy) > 6) {
          p.energy = me.energy;
          p.tired = me.tired;
        }
      }
      remote = data.players.filter((a) => a.id !== id);
      for (const a of remote)
        if (!others.has(a.id)) {
          const o = explorer(scene, (a.id - 1) % 6);
          o.root.position.set(a.x, a.y, a.z);
          o.name = document.createElement("span");
          o.name.className = "label";
          o.name.textContent = a.name;
          $("names").append(o.name);
          others.set(a.id, o);
        }
      for (const [key, o] of others)
        if (!remote.some((a) => a.id === key)) {
          o.name.remove();
          scene.remove(o.root);
          others.delete(key);
        }
    },
    disconnect() {
      connected = false;
      reset();
    },
    position: p,
    setHour: (h) => (hour = h),
  };
}
// The login illustration is rendered once, using a public sample seed.
export function postcard() {
  const canvas = $("view");
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  const aspect = innerWidth / innerHeight;
  renderer.setSize(
    Math.min(1680, innerWidth),
    Math.min(1680, innerWidth) / aspect,
    false,
  );
  const camera = new T.PerspectiveCamera(56, aspect, 0.1, 1450);
  const scene = new T.Scene(),
    map = world(87122);
  const land = landscape(renderer, scene, map, camera);
  const actor = explorer(scene, 0);
  actor.root.position.set(-1.1, 4.8, 1.35);
  actor.root.rotation.y = -0.6;
  camera.position.set(2.5, 8.24, 9);
  camera.lookAt(aspect > 1.2 ? -5.2 : 0, 6.95, -3);
  land(1.42, 8.1, { x: 0, y: 4.8, z: 0 });
  renderer.render(scene, camera);
  renderer.dispose();
}
