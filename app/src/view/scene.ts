import { center } from "../plots";
import { cropModel, cropWind } from "./crops";
import { animalMotion } from "./animals";
import { construction } from "./build";
import { climate } from "./climate";
import { governor } from "./quality";
import { weather } from "../weather";
import { daylight } from "./daylight";
import { pond } from "./lake";
import type { FarmState, Lookup, Target } from "../types";
import * as T from "three";
import { crops, order } from "../catalog";
import { daytime } from "../economy";
import { grown } from "../farm";
import { lakeShape, zones } from "../layout";
import { landscape } from "./landscape";
import { loadModels } from "./models";
import { controls } from "./controls";
// Posição dos pés de planta em cada terreno, em x e em z.
const stems = [
  [-0.41, 0, 0.41],
  [-0.35, 0.35],
];
export function createView(
  canvas: HTMLCanvasElement,
  s: FarmState,
  $: Lookup,
  onTap: (target: Target) => void,
  sound: ReturnType<typeof import("../sound").soundscape>,
) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
  let renderer: T.WebGLRenderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true });
  } catch (e) {
    $("hint").textContent = "Ative o WebGL ou abra o arquivo no Chrome.";
    throw e;
  }
  const sharpen = () =>
    renderer.setPixelRatio(Math.min(quality.level.ratio, devicePixelRatio));
  const quality = governor(sharpen);
  sharpen();
  scene.background = new T.Color(0xa5d574);
  const sky = new T.HemisphereLight(0xfffbea, 0xd5e8be, 1.8);
  scene.add(sky);
  const sun = new T.DirectionalLight(0xffefd4, 2.05);
  sun.position.set(-6, 12, 5);
  scene.add(sun);
  renderer.shadowMap.enabled = true;
  // A sombra é refeita em quadros alternados, no laço de animação.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -13,
    right: 13,
    top: 13,
    bottom: -13,
    near: 0.2,
    far: 42,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.05;
  sun.shadow.bias = -0.0009;
  const clock = { value: 0 },
    breeze = { value: 1 };
  const leaves = new T.MeshStandardMaterial({ roughness: 0.92 });
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  for (const mat of [leaves, depth])
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.windTime = clock;
      shader.uniforms.breeze = breeze;
      shader.vertexShader =
        "uniform float windTime, breeze;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
 #include <begin_vertex>
 vec3 origin=instanceMatrix[3].xyz;
 float gust=sin(windTime*1.9+origin.x*.64+origin.z*.38);
 transformed.x+=gust*(0.5+position.y)*.084*breeze;
 `,
        );
    };

  const cropMaterials = cropWind(clock, breeze);
  const models = new Map<string,T.BufferGeometry>();
  const vegetation = new Set<T.BufferGeometry>();
  // Um modelo por quarto do crescimento.
  const stage = (f: NonNullable<FarmState["fields"][number]>) =>
    Math.floor(grown(f) * 4) / 4;
  const size = (p:number) => .24 + .56*p;
  const rounded = new T.BoxGeometry(1, 1, 1, 6, 6, 6);
  for (let i = 0; i < rounded.attributes.position.count; i++) {
    const p = new T.Vector3().fromBufferAttribute(
        rounded.attributes.position,
        i,
      ),
      q = p.clone().clampScalar(-0.32, 0.32),
      n = p.sub(q).normalize();
    rounded.attributes.normal.setXYZ(i, n.x, n.y, n.z);
    q.addScaledVector(n, 0.18);
    rounded.attributes.position.setXYZ(i, q.x, q.y, q.z);
  }
  const box = new T.BoxGeometry(),
    ball = new T.SphereGeometry(0.5, 12, 9),
    cone = new T.ConeGeometry(0.5, 1, 8),
    disc = new T.CylinderGeometry(0.5, 0.5, 1, 16);
  const material = new T.MeshStandardMaterial({ roughness: 0.84 }),
    dummy = new T.Object3D();
  let batches = new Map<T.BufferGeometry, [T.Matrix4, T.Color][]>();
  function piece(
    g: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
    yaw = 0,
  ) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(0,yaw,rz);
    dummy.updateMatrix();
    if (!batches.has(g)) batches.set(g, []);
    batches.get(g)!.push([dummy.matrix.clone(), new T.Color(c)]);
  }
  function flush() {
    let group = new T.Group();
    for (const [g, list] of batches) {
      const mesh = new T.InstancedMesh(
        g,
        vegetation.has(g) ? cropMaterials.surface : g === ball ? leaves : material,
        list.length,
      );
      mesh.castShadow = g !== disc;
      mesh.receiveShadow = true;
      if (vegetation.has(g)) mesh.customDepthMaterial = cropMaterials.shadow;
      if (g === ball) mesh.customDepthMaterial = depth;
      list.forEach(([m, c], i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, c);
      });
      group.add(mesh);
    }
    batches.clear();
    scene.add(group);
    return group;
  }
  const B = (
      ...a: [number, number, number, number, number, number, number, number?]
    ) => piece(a[4] > 0.25 && a[5] > 0.25 && a[6] > 0.25 ? rounded : box, ...a),
    O = (
      ...a: [number, number, number, number, number, number, number, number?]
    ) => piece(ball, ...a),
    D = (
      ...a: [number, number, number, number, number, number, number, number?]
    ) => piece(disc, ...a);

  const { base, animals, ready } = loadModels(scene);
  const build = construction(scene, s, $, base, () => {
    farm();
    sound.build();
  });
  const [treeX, treeZ] = zones.orchard;
  const crown = new T.Vector3(treeX, 2, treeZ);
  // Planta sob o dedo. Sem isso, tocar na copa acertaria o terreno de trás.
  const foot = new T.Vector3(),
    top = new T.Vector3(),
    hit = new T.Vector3();
  function touched(ray: T.Ray, limit: number) {
    let found: number | undefined;
    const test = (i: number, x: number, z: number, y: number, h: number) => {
      const gap = ray.distanceSqToSegment(
          foot.set(x, y, z),
          top.set(x, y + h, z),
          hit,
        ),
        far = hit.distanceTo(ray.origin);
      if (gap < 0.0625 && far < limit) {
        limit = far;
        found = i;
      }
    };
    s.fields.forEach((f, i) => {
      if (!f) return;
      const { x, z } = center(i),
        p = stage(f);
      for (const a of stems[0])
        for (const b of stems[1]) test(i, x + a, z + b, 0.34, size(p) * [1.15,.69,1.19,.46,.91,.85,.62,.51][f.type]);
      // A moeda sobre a planta pronta também vale.
      if (p === 1) test(i, x, z, 1.6, 0.12);
    });
    return found;
  }
  function spot(ray: T.Ray, ground: T.Vector3): Target | undefined {
    const { x, z } = ground;
    if (s.orchard && ray.distanceToPoint(crown) < 1.35) return "tree";
    const plant = touched(ray, ray.origin.distanceTo(ground));
    if (plant !== undefined) return plant;
    const lake = lakeShape(s.lake);
    if (Math.hypot((x - lake.x) / lake.rx, (z - lake.z) / lake.rz) < 1.15)
      return "lake";
  }
  const { read: readCamera, plotAt } = controls(canvas, camera, $, onTap, spot, request, build);
  const kit = { B, O, D, piece, cone, flush };
  const { tree, meadow } = landscape(kit);
  const lake = pond(scene);
  const light = daylight(scene, sun, sky);
  const air = climate(scene);
  let phase = daytime(s),
    day = s.day;
  const motions = animals.map(animalMotion);
  let last = 0,
    frames = 0,
    dirty = false,
    today = weather(s);
  // Gestos só pedem um quadro novo: vários toques viram um único desenho.
  function request() {
    dirty = true;
  }
  void ready.then(() => light.warm(() => renderer.compile(scene, camera)));
  renderer.setAnimationLoop((ms) => {
    if (document.hidden) return;
    const gap = ms - last;
    // 30 quadros por segundo; ao girar a câmera, até 60 se o aparelho aguentar.
    if (gap < 32 && !(dirty && quality.level.ratio === 2)) return;
    if (!dirty) quality.frame(gap);
    dirty = false;
    const dt = Math.min(0.08, (ms - last) / 1000);
    last = ms;
    let t = ms * 0.001;
    clock.value = t;
    phase += (daytime(s) - phase) * (1 - Math.exp(-dt * 1.8));
    const mood = air.step(dt, t, phase, today, quality.level.rain);
    sound.weather(mood.rain, mood.bolt ?? -1);
    breeze.value = 1 + 0.35 * mood.cloud + 0.7 * mood.rain;
    light.set(phase, t, mood);
    animals.forEach((a, i) => {
      a.visible = s.pens[Math.max(0, i - 1)];
      // As galinhas se recolhem primeiro.
      motions[i](dt, phase >= [0.755, 0.72, 0.77, 0.78, 0.785][i], mood.rain > 0.2, s.layout);
    });
    lake.animate(t);
    if (frames++ % quality.level.shadow === 0)
      renderer.shadowMap.needsUpdate = true;
    draw();
  });
  let plants: T.Group | undefined;
  function farm() {
    if (plants) {
      scene.remove(plants);
      plants.children.forEach((m) => (m as T.InstancedMesh).dispose());
    }
    build.sync();
    // Um novo dia começa já amanhecendo, sem rebobinar a noite.
    if (day !== s.day) {
      phase = daytime(s);
      air.reset();
    }
    day = s.day;
    today = weather(s);
    lake.sync(s);
    light.sync(s);
    meadow(s.layout, s.lake);
    if (s.orchard) {
      tree(treeX, treeZ, 1.12);
      for (let i = 0; i < s.apples * 3; i++)
        O(
          0xea3530,
          treeX + Math.cos(i * 0.7) * 1.02,
          1.65 + (i % 3) * 0.32,
          treeZ + Math.sin(i * 0.7) * 1.02,
          0.37,
          0.38,
          0.37,
        );
    }
    if (s.sprinkler) {
      D(0x456b83, 0.8, 0.54, 0.8, 0.11, 1, 0.11);
      O(0x6ee4ff, 0.8, 1, 0.8, 0.43, 0.25, 0.43);
    }
    for (let i = 0; i < order.length; i++) {
      let { x, z } = center(i),
        f = s.fields[i];
      if ((s.plotOrder ?? order).indexOf(i) >= s.land) {
        B(0x82b953, x, 0.035, z, 1.53, 0.07, 1.53);
        for (let k of [0, 1])
          B(0xd6ed95, x, 0.08, z, k ? 0.54 : 0.13, 0.03, k ? 0.13 : 0.54);
        continue;
      }
      // Terra regada, pela chuva ou à mão, fica mais escura.
      const wet = s.water === s.day || s.sprinkler;
      B(wet ? 0x693520 : 0x83462a, x, 0.13, z, 1.54, 0.27, 1.53);
      for (let j = -1; j <= 1; j++)
        B(wet ? 0x935233 : 0xbe7344, x + j * 0.47, 0.22, z, 0.45, 0.26, 1.46);
      if (!f) continue;
      let t = f.type,
        p = stage(f),
        key = t + "/" + p;
      let model = models.get(key);
      if (!model) {
        model = cropModel(t,p);
        models.set(key,model);
        vegetation.add(model);
      }
      for (const a of stems[0])
        for (const b of stems[1]) {
          const X = x+a, Z = z+b, seed = Math.sin(X*37+Z*53);
          const scale = size(p) * (.96+.055*seed);
          piece(model, seed>0 ? 0xffffff : 0xf0f7e2, X,.34,Z,
                scale,scale,scale,0,seed*2.9);
        }
      if (p === 1) {
        D(0xffcd37, x, 1.61, z, 0.41, 0.11, 0.41);
        O(0xfff59e, x, 1.71, z, 0.21, 0.16, 0.21);
      }
    }
    plants = flush();
    renderer.shadowMap.needsUpdate = true;
    request();
  }
  const bubble = $("hunger"), anchor = new T.Vector3();
  function draw() {
    let { angle, tilt, zoom } = readCamera();
    if (build.active()) {
      angle -= 0.53;
      tilt = Math.min(1.48, tilt + 0.55);
      zoom = Math.max(0.9, zoom);
    }
    let w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const u = build.active()
      ? Math.max(22 / w, 22 / h) / zoom
      : Math.max(14.6 / w, 14.2 / h) / zoom;
    Object.assign(camera, {
      left: (-w * u) / 2,
      right: (w * u) / 2,
      top: (h * u) / 2,
      bottom: (-h * u) / 2,
    });
    camera.position.set(
      35 * Math.cos(tilt) * Math.sin(angle),
      35 * Math.sin(tilt) + 0.4,
      35 * Math.cos(tilt) * Math.cos(angle),
    );
    sound.camera(angle, zoom);
    camera.lookAt(0, 0.4, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    const cow = animals[2];
    bubble.hidden = !cow.visible || !cow.children.length || s.fed ||
      phase >= .77 || build.active() || !$("planting").hidden;
    if (!bubble.hidden) {
      anchor.copy(cow.position);
      anchor.y += 1.3;
      anchor.project(camera);
      const x = (1 + anchor.x) * canvas.clientWidth / 2;
      const y = (1 - anchor.y) * canvas.clientHeight / 2;
      bubble.hidden = Math.abs(anchor.x) > 1 || Math.abs(anchor.y) > 1;
      const edge = bubble.offsetWidth / 2 + 4;
      const left = T.MathUtils.clamp(x, edge, w - edge);
      bubble.style.transform = `translate(${left}px,${y}px) translate(-50%, -100%)`;
    }
  }
  new ResizeObserver(() => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    air.resize(canvas.clientWidth);
    draw();
  }).observe(canvas);
  return { render: farm, plotAt };
}
