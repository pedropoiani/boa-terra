import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import * as T from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { writeFile } from "node:fs/promises";
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const box = new RoundedBoxGeometry(1, 1, 1, 0.085),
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
function animal(t) {
  const body = [0xfff4cf, 0xfff6e7, 0xff9698, 0xfff6e8][t],
    skin = t === 3 ? 0x805044 : body,
    dark = 0x362435;
  const root = group;
  function joint(name, x, y, z) {
    group = new T.Group();
    group.name = name;
    group.position.set(x, y, z);
    root.add(group);
  }
  O(body, 0, 0.82, 0, 1.42, 1.24, 1.62);
  if (t === 3)
    for (let i = 0; i < 9; i++)
      O(
        body,
        0.48 * Math.sin(i * 0.7),
        1.04,
        0.55 * Math.cos(i * 0.7),
        0.69,
        0.76,
        0.76,
      );
  if (t === 1) {
    O(0xfe837f, 0, 0.43, -0.25, 0.75, 0.47, 0.66);
    O(0xfbbb24, 0, 0.72, 0.69, 0.32, 0.34, 0.32);
  }
  for (let side of [-1, 1]) {
    group = root;
    if (t === 1) O(dark, 0.52 * side, 1, -0.15, 0.47, 0.72, 0.82);
    if (!t) {
      joint("wing" + (side > 0 ? "R" : "L"), side * 0.55, 1, 0);
      O(0xffd898, side * 0.1, -0.16, -0.06, 0.35, 0.6, 0.82);
    }
    for (let end of t ? [-1, 1] : [1]) {
      joint(
        "leg" + (side > 0 ? "R" : "L") + (end > 0 ? "F" : "B"),
        side * 0.36,
        0.55,
        t ? end * 0.42 : 0,
      );
      O(t ? skin : 0xffac24, 0, -0.22, 0, 0.28, 0.52, 0.29);
      O(t ? 0x5b392a : 0xff9622, 0, -0.44, 0.05, 0.3, 0.21, 0.38);
    }
  }
  joint("tail", 0, 0.94, -0.65);
  O(t === 1 ? dark : body, 0, 0.16, -0.17, 0.24, 0.49, 0.41);
  joint("head", 0, 1.12, 0.53);
  O(skin, 0, 0.15, 0.24, 1.38, 1.22, 1.2);
  if (t === 3)
    for (let j = -2; j <= 2; j++)
      O(body, j * 0.21, 0.63, 0.35, 0.47, 0.46, 0.53);
  if (!t)
    for (let j = -1; j <= 1; j++)
      O(0xe93a26, 0, 0.78, 0.26 + j * 0.18, 0.23, 0.39 - j * 0.06, 0.29);
  O(t ? 0xffaba2 : 0xff9922, 0, -0.01, 0.82, t ? 0.82 : 0.41, 0.39, 0.34);
  for (let k of [-1, 1]) {
    if (t) {
      O(skin, k * 0.59, 0.54, 0.17, 0.44, 0.35, 0.22, k * 0.45);
      O(0xff8c92, k * 0.61, 0.54, 0.25, 0.27, 0.19, 0.11, k * 0.45);
      O(0x914932, k * 0.16, -0.01, 0.98, 0.09, 0.115, 0.04);
    }
    if (t === 1)
      piece(cone, 0xffce73, k * 0.37, 0.78, 0.19, 0.24, 0.42, 0.23, -k * 0.32);
    O(dark, k * 0.285, 0.26, 0.77, 0.19, 0.24, 0.118);
    O(0xffffff, k * 0.26, 0.31, 0.825, 0.065, 0.07, 0.04);
    O(0xff867b, k * 0.46, 0.075, 0.67, 0.2, 0.103, 0.09);
  }
  group = root;
}
for (const [i, name] of ["galinha", "vaca", "porco", "ovelha"].entries()) {
  animal(i);
  await exportModel(name);
}
for (const k of [-1, 1]) {
  B(0xffdb79, -1.5 + k * 1.25, 1.2, -5.42, 0.54, 0.68, 0.12);
  B(0xfff4ca, -1.5 + k * 1.25, 1.2, -5.34, 0.07, 0.7, 0.05);
  B(0xfff4ca, -1.5 + k * 1.25, 1.2, -5.33, 0.56, 0.07, 0.05);
}
O(0xffda65, -1.5, 2.36, -5.4, 0.55, 0.55, 0.15);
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
O(0xed5039, 1.5, 2.65, -7, 1.91, 1.43, 1.91);
for (let y of [0.35, 1.8, 2.55]) D(0x468092, 1.5, y, -7, 1.71, 0.13, 1.71);
O(0xffc852, 1.5, 3.4, -7, 0.32, 0.34, 0.32);
group.children.forEach((m) => {
  m.position.x -= 1.5;
  m.position.z += 7;
});
await exportModel("silo");
