import * as T from "three";
import { random, clamp, mix } from "../shared/world.js";
import { campsite } from "./art.js";
const C = (h) => new T.Color(h);
function ground(map) {
  const { grid, n, step } = map,
    positions = [],
    colors = [],
    indices = [];
  for (let i = 0; i < grid.length; i++) {
    const x = (i % n) * step - 512,
      z = Math.floor(i / n) * step - 512,
      y = grid[i];
    positions.push(x, y, z);
    const d = Math.hypot(x, z + 2),
      meadow = map.noise(x, z, 37),
      grain = map.noise(x, z, 5);
    let color = C(0x669f58).lerp(C(0xc3cf62), meadow * 0.73 + grain * 0.3);
    if (d < 10) color.lerp(C(0xd9ae72), clamp((10 - d) * 0.27));
    if (y < 3.2) color.lerp(C(0xedd18c), clamp((3.2 - y) * 0.56));
    if (y < 0) color.lerp(C(0x1a9da7), clamp(-y * 0.63));
    if (y > 32) color.lerp(C(0x6c797d), clamp((y - 32) / 25));
    if (y > 60) color.lerp(C(0xfaffff), clamp((y - 60) / 10 + grain - 0.55));
    colors.push(color.r, color.g, color.b);
    if (i % n < n - 1 && i < grid.length - n)
      indices.push(i, i + n, i + 1, i + 1, i + n, i + n + 1);
  }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  mesh.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  const m = new T.Mesh(
    mesh,
    new T.MeshStandardMaterial({ vertexColors: true, flatShading: true }),
  );
  m.receiveShadow = true;
  return m;
}
function scatter(scene, map) {
  const rnd = random(map.seed + 3),
    obj = new T.Object3D();
  function batch(geom, entries, cast = true, glow = false) {
    const m = new T.InstancedMesh(
      geom,
      glow
        ? new T.MeshBasicMaterial()
        : new T.MeshStandardMaterial({ flatShading: true }),
      entries.length,
    );
    entries.forEach(([x, y, z, w, h, d, c, ry = 0, rz = 0], i) => {
      obj.position.set(x, y, z);
      obj.rotation.set(0, ry, rz);
      obj.scale.set(w, h, d);
      obj.updateMatrix();
      m.setMatrixAt(i, obj.matrix);
      m.setColorAt(i, C(c));
    });
    m.castShadow = cast;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  }
  const trunks = [],
    tops = [],
    stones = [],
    grass = [],
    flowers = [],
    clouds = [],
    ripples = [];
  for (const { x, y, z, s, kind } of map.trees) {
    trunks.push([x, y + 1.22 * s, z, 0.18 * s, 3.6 * s, 0.18 * s, 0x744531]);
    if (kind < 0.22) {
      for (let j = -1; j <= 1; j++)
        stones.push([
          x + j * s,
          y + (3.36 - Math.abs(j) * 0.78) * s,
          z + Math.cos(j * 3) * 0.53 * s,
          1.78 * s,
          1.73 * s,
          1.69 * s,
          kind < 0.07
            ? [0xeb8c34, 0xffbf3b, 0xf57934][j + 1]
            : [0x89ae39, 0xaac949, 0x73ad44][j + 1],
          rnd() * 6,
        ]);
    } else {
      const palette =
        kind < 0.56
          ? [0x1b6153, 0x24795a, 0x419454]
          : kind < 0.82
            ? [0x245767, 0x206c61, 0x34876d]
            : [0x337951, 0x519d4e, 0x80b443];
      for (let j = 0; j < 3; j++) {
        const w = (1.68 - 0.34 * j) * s;
        tops.push([
          x,
          y + s * (2.27 + 1.09 * j),
          z,
          w,
          s * 3.1,
          w,
          palette[j],
          kind * 20 + j,
        ]);
      }
    }
  }
  for (let i = 0; i < 1650; i++) {
    const r = i < 70 ? 8 + rnd() * 26 : rnd() * 481,
      a = rnd() * 6.28,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      y = map.height(x, z),
      s = r < 32 ? 0.12 + rnd() * 0.5 : rnd() * 1.8;
    if (y > 0 && r > 7)
      stones.push([
        x,
        y,
        z,
        s,
        s * (0.48 + rnd() * 0.5),
        s * 0.85,
        0x90918a,
        a,
      ]);
  }
  for (let i = 0; i < 12500; i++) {
    const r = 3 + Math.pow(rnd(), 1.6) * 170,
      a = rnd() * 6.28,
      x = r * Math.sin(a),
      z = r * Math.cos(a),
      y = map.height(x, z);
    if (
      y < 1.4 ||
      Math.hypot(x, z + 3) < 5.6 ||
      (Math.abs(x) < 1.45 && z < 9 && z > 0)
    )
      continue;
    const s = 0.11 + rnd() * 0.26;
    for (let k = -1; k <= 1; k++)
      grass.push([
        x + k * 0.094,
        y + s * 0.27,
        z + 0.043 * k,
        0.048,
        s,
        0.063,
        [0x86b235, 0xbbd343, 0x63993f][k + 1],
        a,
        -k * 0.39,
      ]);
    if (i % 6 === 0)
      flowers.push([
        x,
        y + s * 0.8,
        z,
        0.078,
        0.075,
        0.078,
        [0xfff7cf, 0xffba21, 0xfb6446, 0x9294ff][Math.floor(rnd() * 4)],
      ]);
  }
  for (let i = 0; i < 58; i++) {
    const a = rnd() * 6.28,
      d = 260 + rnd() * 400,
      h = rnd() * 90 + 75;
    for (let j = -2; j <= 2; j++)
      clouds.push([
        d * Math.cos(a) + j * 15,
        h + 5 - Math.abs(j) * 3,
        d * Math.sin(a) + j * 8,
        21,
        7 + rnd() * 9,
        18,
        0xfff9ef,
        a,
      ]);
  }
  for (let i = 0; i < 3200; i++) {
    const x = rnd() * 1000 - 500,
      z = i % 2 ? map.river(x) + (rnd() - 0.5) * 28 : rnd() * 1000 - 500;
    if (map.height(x, z) < -0.15)
      ripples.push([
        x,
        0.046,
        z,
        0.5 + 2 * rnd(),
        0.012,
        0.08 + 0.14 * rnd(),
        0xa8f6ef,
        rnd() * 0.22,
      ]);
  }
  // Local batches let the renderer cull distant forest and shadow casters.
  const chunks = [];
  const gust = { value: 0 };
  function flutter(shader) {
    shader.uniforms.gust = gust;
    shader.vertexShader =
      "uniform float gust;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
     #include <begin_vertex>
     float phase=gust*2.+dot(instanceMatrix[3].xz,vec2(.3,.24));
     transformed.x+=sin(phase)*(.5+position.y)*.19;
    `,
      );
  }
  function tiled(geometry, entries, cast = true, size = 80, range = 242) {
    const cells = new Map();
    for (const row of entries) {
      const key = Math.floor(row[0] / size) + "," + Math.floor(row[2] / size);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(row);
    }
    for (const rows of cells.values()) {
      const mesh = batch(geometry, rows, cast);
      if (entries === grass || entries === tops)
        mesh.material.onBeforeCompile = flutter;
      mesh.computeBoundingSphere();
      chunks.push({ mesh, range });
    }
  }
  function cull(p) {
    for (const { mesh, range } of chunks) {
      const { center, radius } = mesh.boundingSphere;
      mesh.visible =
        (p.x - center.x) ** 2 + (p.z - center.z) ** 2 < (range + radius) ** 2;
    }
  }
  tiled(new T.CylinderGeometry(0.69, 1, 1, 5), trunks, true, 80, 145);
  tiled(new T.ConeGeometry(1, 1, 7), tops);

  tiled(new T.ConeGeometry(1, 1, 3), grass, false, 30, 27);
  tiled(new T.IcosahedronGeometry(), flowers, false, 30, 32);
  for (let j = 0; j < 125; j++) {
    let x = rnd() * 13 - 6.5,
      z = rnd() * 10 - 7;
    if (Math.hypot(x, z + 3) < 1) continue;
    let size = 0.026 + rnd() * 0.11;
    stones.push([
      x,
      4.807,
      z,
      size,
      0.021,
      size * 0.74,
      j % 2 ? 0xd89f62 : 0xeabe85,
      rnd() * 6,
    ]);
  }
  tiled(new T.IcosahedronGeometry(), stones);
  const cloud = batch(new T.DodecahedronGeometry(), clouds, false, true);
  const foam = batch(new T.BoxGeometry(), ripples, false);
  return { cloud, foam, cull, gust };
}
export function landscape(renderer, scene, map, camera) {
  scene.fog = new T.FogExp2(0xffedce, 0.0049);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const sun = new T.DirectionalLight(0xffe1ac, 2.15),
    ambient = new T.HemisphereLight(0xd8f2ff, 0xffdbb7, 1.69);
  const shadow = sun.shadow;
  sun.castShadow = true;
  shadow.mapSize.set(896, 896);
  Object.assign(shadow.camera, {
    left: -26,
    right: 26,
    bottom: -26,
    top: 26,
    near: 0.1,
    far: 130,
  });
  shadow.camera.updateProjectionMatrix();
  shadow.bias = -0.0004;
  shadow.normalBias = 0.032;
  scene.add(sun, sun.target, ambient, ground(map));
  const { cloud, foam, cull, gust } = scatter(scene, map);
  const water = new T.Mesh(
    new T.PlaneGeometry(2300, 2300),
    new T.MeshStandardMaterial({
      color: 0x17bcc4,
      metalness: 0.03,
      roughness: 0.32,
      transparent: true,
      opacity: 0.8,
    }),
  );
  water.material.onBeforeCompile = (shader) => {
    shader.uniforms.gust = gust;
    shader.fragmentShader =
      "uniform float gust;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
   #include <color_fragment>
   vec2 coord=(vec4(-vViewPosition,1.) * viewMatrix).xz;
   coord+=cameraPosition.xz;
   float rip=sin(coord.x*1.7+gust+sin(coord.y*4.))+cos(coord.y*7.+gust*1.8+sin(coord.x*2.));
   diffuseColor.rgb+=vec3(.26,.46,.4)*smoothstep(1.63,2.,rip);
   `,
      );
  };
  water.rotation.x = -Math.PI / 2;
  water.receiveShadow = true;
  scene.add(water);
  const animateCamp = campsite(scene);
  const sky = new T.Mesh(
    new T.SphereGeometry(1130, 36, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: C(0x4caee5) },
        bottom: { value: C(0xffefd3) },
        dir: { value: new T.Vector3() },
        day: { value: 1 },
      },
      vertexShader:
        "varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform vec3 top,bottom,dir;uniform float day;varying vec3 v;
 void main(){ vec3 n=normalize(v);float h=max(0.,n.y);
 vec3 c=mix(bottom,top,pow(min(1.,h*1.65),.58));
 float d=max(0.,dot(dir,n)); c+=vec3(1.,.83,.54)*(pow(d,18.)*.26+smoothstep(.9987,.99892,d)*2.);
 vec2 cell=floor(n.xy*530.+n.z*200.);float star=fract(sin(dot(cell,vec2(1.384,4.143)))*7532.);
 c+=step(.9987,star)*(1.-day)*smoothstep(.04,.44,h);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  scene.add(sky);
  return (time, hour, p, climate = "") => {
    const storm = climate === "阵雨";
    gust.value = time;
    const low = scene.userData.low;
    sun.castShadow = !low;
    const angle = ((hour - 6) * Math.PI) / 12,
      day = clamp(0.55 + Math.sin(angle) * 1.8),
      dusk = clamp(1 - Math.abs(Math.sin(angle)) * 3);
    const direction = new T.Vector3(
      Math.cos(angle) * 0.87,
      Math.sin(angle),
      -0.48,
    ).normalize();
    if (direction.y < 0) direction.negate();
    const uniforms = sky.material.uniforms;
    uniforms.dir.value.copy(direction);
    uniforms.day.value = day;
    uniforms.top.value
      .copy(C(0x101937))
      .lerp(C(0x50b6ef), day)
      .lerp(C(0x967cbb), dusk * 0.6);
    scene.fog.color
      .copy(C(0x233059))
      .lerp(C(0xb5e3f3), day)
      .lerp(C(0xff9568), dusk * 0.8);
    scene.fog.density = storm ? 0.0085 : 0.0049;
    if (climate === "流云") {
      uniforms.top.value.lerp(C(0x899cb0), 0.38);
      scene.fog.density = 0.006;
    }
    if (climate === "星潮") {
      uniforms.top.value.lerp(C(0x703baf), 0.78);
      scene.fog.color.lerp(C(0xf2afb2), 0.55);
      uniforms.day.value = 0;
    }
    if (storm) {
      scene.fog.color.lerp(C(0x698593), 0.66);
      uniforms.top.value.lerp(C(0x34485b), 0.82);
    }
    uniforms.bottom.value.copy(scene.fog.color);
    sky.position.copy(camera.position);
    sun.target.position.set(Math.round(p.x), p.y, Math.round(p.z));
    sun.position.copy(sun.target.position).addScaledVector(direction, 66);
    sun.intensity = 0.42 + day * 1.92;
    sun.color.copy(C(0x98bcff)).lerp(C(0xffe1ac), day).lerp(C(0xff954a), dusk);
    ambient.intensity = 0.51 + day * 1.12;
    ambient.color.copy(C(0x607abb)).lerp(C(0xe1f4ff), day);
    cloud.material.color
      .copy(C(0x232e58))
      .lerp(C(0xfff9f0), day)
      .lerp(C(0xffc09a), dusk);
    if (storm) {
      sun.intensity *= 0.42;
      cloud.material.color.multiplyScalar(0.42);
    }
    cloud.rotation.y = time * 0.0016;
    foam.position.x = 0.52 * Math.sin(time * 0.9);
    cull(p);
    animateCamp(time);
  };
}
