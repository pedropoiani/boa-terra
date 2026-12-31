import * as T from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { writeFile } from "node:fs/promises";
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const box = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(0.5, 12, 9),
  cone = new T.ConeGeometry(0.5, 1, 8),
  disc = new T.CylinderGeometry(0.5, 0.5, 1, 16);
const palette = new Map();
let group = new T.Group();
function piece(g, c, x, y, z, w, h, d, r = 0) {
  if (!palette.has(c))
    palette.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.84 }));
  const mesh = new T.Mesh(g, palette.get(c));
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  mesh.rotation.z = r;
  group.add(mesh);
}
const B = (...args) => piece(box, ...args),
  O = (...args) => piece(sphere, ...args),
  D = (...args) => piece(disc, ...args);
async function exportModel(name) {
  group.name = name;
  const buffer = await new GLTFExporter().parseAsync(group, { binary: true });
  await writeFile("app/models/" + name + ".glb", new Uint8Array(buffer));
  group = new T.Group();
}
function animal(t, x, z) {
  let c = [0xfff8e8, 0xfff7e4, 0xff9395, 0xfffbe7][t],
    face = t === 3 ? 0x755441 : c;
  D(0x70ab45, 0, 0.04, 0, 1.5, 0.03, 1.4);
  O(c, 0, 0.72, 0, 1.34, 1.19, 1.55);
  for (let k of [-1, 1]) {
    for (let j of [-1, 1])
      O(t ? face : 0xffa42c, k * 0.37, 0.28, j * 0.38, 0.24, 0.51, 0.24);
    O(face, k * 0.51, 1.45, 0.7, 0.41, 0.27, 0.2);
    if (t === 1) {
      O(0x40302e, k * 0.5, 0.94, -0.13, 0.42, 0.62, 0.69);
      piece(cone, 0xffc578, k * 0.31, 1.68, 0.65, 0.22, 0.47, 0.22);
    }
  }
  O(face, 0, 1.16, 0.72, 1.18, 1.1, 1.02);
  if (t === 3)
    for (let j = -2; j <= 2; j++) O(c, j * 0.19, 1.58, 0.77, 0.46, 0.41, 0.51);
  if (!t) O(0xe92d32, 0, 1.74, 0.71, 0.32, 0.48, 0.55);
  O(t ? 0xffac98 : 0xffa325, 0, 0.99, 1.2, t ? 0.85 : 0.39, 0.41, 0.33);
  for (let k of [-1, 1]) {
    O(0x302435, k * 0.25, 1.31, 1.17, 0.135, 0.18, 0.12);
    O(0xffffff, k * 0.25, 1.35, 1.23, 0.05, 0.05, 0.04);
    if (t) O(0x8d5441, k * 0.18, 1, 1.36, 0.09, 0.11, 0.045);
  }
}
for (const [i, name] of ["galinha", "vaca", "porco", "ovelha"].entries()) {
  animal(i);
  await exportModel(name);
}
B(0xe34429, -1.5, 1, -6.8, 3.6, 2, 2.7);
for (let k of [-1, 1]) {
  B(0x346582, -1.5 + k * 0.97, 2.48, -6.8, 2.36, 0.2, 3.2, -k * 0.52);
  B(0xffedbe, -1.5 + k * 1.72, 1, -5.42, 0.15, 2, 0.14);
  B(0xffedbe, -1.5 + k * 0.76, 0.85, -5.4, 0.11, 1.7, 0.13);
  B(0xffedbe, -1.5, 0.8, -5.31, 0.09, 2, 0.08, k * 0.73);
}
for (let j = 0; j < 10; j++)
  B(0xda4e32, -1.5, 2 + j * 0.1, -6.8, 3.6 - j * 0.35, 0.11, 2.7);
B(0x853f2c, -1.5, 0.8, -5.43, 1.5, 1.6, 0.1);
B(0xffedbe, -1.5, 1.72, -5.35, 1.65, 0.15, 0.15);
group.children.forEach((m) => {
  m.position.x += 1.5;
  m.position.z += 6.8;
});
await exportModel("celeiro");
D(0xf3d99b, 1.5, 1.3, -7, 1.6, 2.6, 1.6);
piece(cone, 0xbc4734, 1.5, 3, -7, 2, 0.9, 2);
group.children.forEach((m) => {
  m.position.x -= 1.5;
  m.position.z += 7;
});
await exportModel("silo");
