import type { FarmState, Lookup } from "../types";
import * as T from "three";
import { crops, order } from "../catalog";
import { landscape } from "./landscape";
import { loadModels } from "./models";
import { controls } from "./controls";
export function createView(
  canvas: HTMLCanvasElement,
  s: FarmState,
  $: Lookup,
  onPlot: (i: number) => void,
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
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  scene.background = new T.Color(0xa5d574);
  const sky = new T.HemisphereLight(0xfffbea, 0xd5e8be, 1.8);
  scene.add(sky);
  const sun = new T.DirectionalLight(0xffefd4, 2.05);
  sun.position.set(-6, 12, 5);
  scene.add(sun);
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
  ) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.z = rz;
    dummy.updateMatrix();
    if (!batches.has(g)) batches.set(g, []);
    batches.get(g)!.push([dummy.matrix.clone(), new T.Color(c)]);
  }
  function flush() {
    let group = new T.Group();
    for (const [g, list] of batches) {
      const mesh = new T.InstancedMesh(g, material, list.length);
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

  const readCamera = controls(canvas, camera, $, onPlot, draw);
  const kit = { B, O, D, piece, cone, flush };
  const tree = landscape(kit),
    animals = loadModels(scene);
  const waves: T.Group[] = [];
  for (let j = 0; j < 4; j++) {
    O(0xbcfcff, 0, 0, 0, 0.53, 0.035, 0.1);
    let m = flush();
    m.position.set(5.6 + j * 0.33, 0.11, 3.27 + j * 0.41);
    waves.push(m);
  }
  let last = 0;
  renderer.setAnimationLoop((ms) => {
    if (ms - last < 65 || document.hidden) return;
    last = ms;
    let t = ms * 0.001;
    const light = 0.5 + 0.5 * Math.cos(t * 0.065);
    sun.intensity = 0.25 + 1.8 * light;
    sun.position.x = -6 + 4 * Math.sin(t * 0.065);
    sky.color.setRGB(0.38 + 0.62 * light, 0.48 + 0.49 * light, 0.88);
    sky.intensity = 1.05 + 0.75 * light;
    animals.forEach((a, i) => {
      a.visible = s.pens[Math.max(0, i - 1)];
      a.rotation.y = Math.sin(t * 0.9 + i) * 0.74 + 0.45;
      a.position.y = 0.045 * Math.abs(Math.sin(t * 4 + i));
      if (i < 2) a.position.x = (i ? 3.5 : -5.6) + 0.56 * Math.sin(t + i);
    });
    waves.forEach((m, i) => (m.scale.x = 0.8 + 0.5 * Math.sin(t * 2 + i)));
    draw();
  });
  let plants: T.Group | undefined;
  function farm() {
    if (plants) {
      scene.remove(plants);
      plants.children.forEach((m) => (m as T.InstancedMesh).dispose());
    }
    for (let j = 0; j < 4; j++)
      if (s.pens[j]) {
        let x = [-6.1, -3.6, 3.5, 6.2][j],
          z = [-0.5, 5.86, 5.9, -3.4][j];
        B(
          [0xf19432, 0xe55538, 0xec8d70, 0x58adb0][j],
          x,
          0.57,
          z,
          1.53,
          1.12,
          1.25,
        );
        B(0x633625, x, 0.4, z + 0.63, 0.74, 0.8, 0.06);
        for (let k of [-1, 1]) {
          B(0x326780, x + 0.42 * k, 1.27, z, 0.99, 0.19, 1.52, -k * 0.38);
          B(0xffeaba, x + 0.44 * k, 0.43, z + 0.65, 0.09, 0.86, 0.08);
        }
      }
    if (s.orchard) {
      tree(5.6, -4.7, 1.12);
      for (let i = 0; i < 8; i++)
        O(
          0xea3530,
          5.6 + Math.cos(i) * 0.83,
          2.1 + (i % 3) * 0.32,
          -4.7 + Math.sin(i) * 0.83,
          0.37,
          0.38,
          0.37,
        );
    }
    if (s.sprinkler) {
      D(0x456b83, 0, 0.54, 0, 0.11, 1, 0.11);
      O(0x6ee4ff, 0, 1, 0, 0.43, 0.25, 0.43);
    }
    for (let i = 0; i < 16; i++) {
      let x = (i % 4) * 2 - 3,
        z = Math.floor(i / 4) * 2 - 3,
        f = s.fields[i];
      if (order.indexOf(i) >= s.land) {
        B(0x82b953, x, 0.035, z, 1.92, 0.07, 1.92);
        for (let k of [0, 1])
          B(0xd6ed95, x, 0.08, z, k ? 0.54 : 0.13, 0.03, k ? 0.13 : 0.54);
        continue;
      }
      B(0x83462a, x, 0.13, z, 1.94, 0.27, 1.92);
      for (let j = -1; j <= 1; j++)
        B(0xbe7344, x + j * 0.58, 0.22, z, 0.56, 0.26, 1.82);
      if (!f) continue;
      let t = f.type,
        p = Math.min(1, (s.day - f.start) / crops[t][4]),
        h = 0.21 + p * 0.58;
      for (let a of [-0.55, 0, 0.55])
        for (let b of [-0.48, 0.37]) {
          let X = x + a,
            Z = z + b;
          B(0x488836, X, 0.27 + h / 2, Z, 0.065, h, 0.065);
          for (let k of [-1, 1])
            O(
              0x65ad37,
              X + k * 0.1,
              0.27 + h * 0.65,
              Z,
              0.17,
              h * 0.85,
              0.22,
              -k * 0.68,
            );
          if (p === 1) {
            if (t === 1)
              piece(cone, 0xff7723, X, 0.54, Z, 0.39, 0.6, 0.4, Math.PI);
            else
              O(
                [0xffc532, 0, 0xffdf44, 0xee2542][t],
                X,
                0.27 + h,
                Z,
                t === 3 ? 0.46 : 0.32,
                t === 3 ? 0.43 : 0.65,
                0.36,
              );
          }
        }
      if (p === 1) {
        D(0xffcd37, x, 1.61, z, 0.41, 0.11, 0.41);
        O(0xfff59e, x, 1.71, z, 0.21, 0.16, 0.21);
      }
    }
    plants = flush();
    draw();
  }
  function draw() {
    const { angle, tilt, zoom } = readCamera();
    let w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const u = Math.max(12.1 / w, 10.6 / h) / zoom;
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
    camera.lookAt(0, 0.4, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  new ResizeObserver(() => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    draw();
  }).observe(canvas);
  return farm;
}
