import * as T from "three";
import type { FarmState } from "../types";
import { fishDays, lakes } from "../catalog";
import { merge } from "./merge";
import { lakeShape } from "../layout";

const edge = (a: number) =>
  1 + 0.05 * Math.sin(3 * a + 0.6) + 0.035 * Math.sin(5 * a + 2);
const paint = (color: number, roughness = 0.85) =>
  new T.MeshStandardMaterial({ color, roughness });
const mats = {
  sand: paint(0xe9cb86),
  water: paint(0x45b9d8, 0.25),
  deep: paint(0x2f9cc6, 0.25),
  stone: paint(0xb9bcae),
  dark: paint(0x969c92),
  reed: paint(0x4f9a3c),
  tip: paint(0x8a5a33),
  pad: paint(0x6fbf4a),
  bloom: paint(0xff9fbe),
  wood: paint(0xc58a50),
  post: paint(0x8d5a32),
  food: paint(0xf3c763),
  orange: paint(0xff8a3c),
  white: paint(0xfff1dd),
  gold: paint(0xffc93d),
};
const ring = new T.MeshBasicMaterial({
  color: 0xe6fdff,
  transparent: true,
  opacity: 0.55,
  depthWrite: false,
});
const shapes = {
  box: new T.BoxGeometry(),
  ball: new T.SphereGeometry(0.5, 10, 7),
  rock: new T.IcosahedronGeometry(0.5, 1),
  disc: new T.CylinderGeometry(0.5, 0.5, 1, 14),
  fin: new T.ConeGeometry(0.5, 1, 4),
  ring: new T.RingGeometry(0.42, 0.5, 28).rotateX(-Math.PI / 2),
};
function put(
  group: T.Object3D,
  shape: keyof typeof shapes,
  mat: T.Material,
  [x, y, z]: number[],
  [w, h, d]: number[],
) {
  const mesh = new T.Mesh(shapes[shape], mat);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}
function koi(i: number) {
  const body = new T.Group(),
    trunk = new T.Group();
  const main = [mats.orange, mats.white, mats.gold][i % 3];
  put(trunk, "ball", main, [0, 0, 0], [0.2, 0.15, 0.48]);
  put(
    trunk,
    "ball",
    i % 3 === 1 ? mats.orange : mats.white,
    [0, 0.035, 0.05],
    [0.14, 0.11, 0.2],
  );
  body.add(merge(trunk.children as T.Mesh[], false));
  const tail = new T.Group();
  tail.position.z = -0.2;
  put(tail, "fin", main, [0, 0, -0.1], [0.24, 0.24, 0.05]).rotation.x =
    Math.PI / 2;
  body.add(tail);
  return { body, tail };
}

export function pond(scene: T.Scene) {
  let group = new T.Group(),
    level = 0,
    outlines: T.BufferGeometry[] = [];
  let fish: ReturnType<typeof koi>[] = [];
  let ripples: T.Mesh[] = [],
    crumbs = new T.Group();
  let shape = lakeShape(1),
    ready = false,
    growth = 0;

  function build(next: number) {
    scene.remove(group);
    outlines.forEach((g) => g.dispose());
    outlines = [];
    group = new T.Group();
    crumbs = new T.Group();
    level = next;
    shape = lakeShape(level);
    const { x, z, rx, rz } = shape;
    group.position.set(x, 0, z);
    const at = (a: number, k: number, extra = 0) => [
      Math.cos(a) * (rx * edge(a) * k + extra),
      Math.sin(a) * (rz * edge(a) * k + extra),
    ];
    function layer(mat: T.Material, k: number, extra: number, y: number) {
      const outline = new T.Shape(
        Array.from({ length: 56 }, (_, i) => {
          const [px, pz] = at((i / 56) * Math.PI * 2, k, extra);
          return new T.Vector2(px, -pz);
        }),
      );
      const geometry = new T.ShapeGeometry(outline).rotateX(-Math.PI / 2);
      outlines.push(geometry);
      const mesh = new T.Mesh(geometry, mat);
      mesh.position.y = y;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    layer(mats.sand, 1, 0.24, 0.035);
    layer(mats.water, 1, 0, 0.06);
    layer(mats.deep, 0.72, 0, 0.08);
    // Pedras, plantas e píer não se movem: viram uma malha só.
    const still = new T.Group();

    const dock = Math.PI / 2;
    const count = 12 + level * 5;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      if (Math.abs(a - dock) < 0.42 || i % 5 === 3) continue;
      const [px, pz] = at(a, 1, 0.08);
      const w = 0.24 + 0.1 * Math.sin(i * 4.1);
      const rock = put(
        still,
        "rock",
        i % 3 ? mats.stone : mats.dark,
        [px, 0.09, pz],
        [w, w * 0.75, w],
      );
      rock.rotation.y = i;
    }
    for (const a of [3.5, 3.75, 5.3, 5.5].slice(0, level + 1))
      for (let j = 0; j < 3; j++) {
        const [px, pz] = at(a + j * 0.07, 0.93);
        const h = 0.6 + 0.13 * j;
        put(still, "box", mats.reed, [px, h / 2, pz], [0.045, h, 0.045]);
        put(still, "disc", mats.tip, [px, h, pz], [0.09, 0.2, 0.09]);
      }
    for (let i = 0; i < level + 2; i++) {
      const [px, pz] = at(2.5 + i * 0.75 + (i > 1 ? 1.6 : 0), 0.78);
      put(still, "disc", mats.pad, [px, 0.1, pz], [0.36, 0.03, 0.34]);
      if (i % 2) continue;
      put(still, "ball", mats.bloom, [px, 0.16, pz], [0.15, 0.13, 0.15]);
    }
    // Píer na margem da frente, ligado ao caminho de pedras.
    const front = rz * edge(dock) + 0.32;
    for (let i = 0; i < 5; i++)
      put(
        still,
        "box",
        mats.wood,
        [0, 0.24, front - 0.1 - i * 0.21],
        [0.78, 0.07, 0.18],
      );
    for (const side of [-1, 1])
      for (const back of [0.1, 0.94])
        put(
          still,
          "box",
          mats.post,
          [side * 0.4, 0.24, front - back],
          [0.1, 0.48, 0.1],
        );

    const fixed = merge(still.children as T.Mesh[]);
    outlines.push(fixed.geometry);
    group.add(fixed);
    fish.forEach(({ body }) =>
      body.traverse((o) => {
        // Só a geometria juntada é própria de cada peixe.
        if (o instanceof T.Mesh && !Object.values(shapes).includes(o.geometry))
          o.geometry.dispose();
      }),
    );
    fish = Array.from({ length: lakes[level - 1].fish }, (_, i) => koi(i));
    fish.forEach((f) => group.add(f.body));
    ripples = fish.map(() =>
      put(group, "ring", ring, [0, 0.115, 0], [0.5, 1, 0.5]),
    );
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        r = 0.13 * Math.sqrt(i) + 0.05;
      put(
        crumbs,
        "ball",
        mats.food,
        [r * Math.cos(a), 0.12, r * Math.sin(a)],
        [0.07, 0.05, 0.07],
      );
    }
    crumbs.position.set(-rx * 0.15, 0, -rz * 0.2);
    group.add(crumbs);
    scene.add(group);
  }

  return {
    sync(s: FarmState) {
      if (s.lake !== level) build(s.lake);
      ready = s.fishGrowth >= fishDays;
      growth = s.fishGrowth;
      crumbs.visible = s.fishFed;
    },
    animate(t: number) {
      const n = fish.length;
      fish.forEach(({ body, tail }, i) => {
        // Órbitas internas: não alcançam o píer nem a margem.
        const lane = 0.3 + 0.13 * (i % 3);
        const dir = i % 2 ? 1 : -1;
        const a = dir * t * (0.42 - 0.05 * (i % 3)) + (i * Math.PI * 2) / n;
        const cy = -0.17 * shape.rz;
        const x = Math.cos(a) * shape.rx * lane,
          z = cy + Math.sin(a) * shape.rz * lane;
        const dx = -Math.sin(a) * shape.rx * dir,
          dz = Math.cos(a) * shape.rz * dir;
        // Prontos para pescar, saltam em turnos.
        const turn = (t * 0.4 + i / n) % 1;
        const leap = ready && turn < 0.22 ? turn / 0.22 : 0;
        const up = Math.sin(leap * Math.PI);
        body.position.set(x, 0.11 + up * 0.62, z);
        body.rotation.set(
          leap ? -Math.cos(leap * Math.PI) * 0.9 : 0,
          Math.atan2(dx, dz),
          0,
          "YXZ",
        );
        body.scale.setScalar(0.62 + 0.24 * Math.min(growth, fishDays));
        tail.rotation.y = 0.5 * Math.sin(t * 7 + i);
        const wave = (t * 0.45 + i * 0.37) % 1;
        ripples[i].position.set(x, 0.115, z);
        ripples[i].scale.setScalar(0.25 + wave * (ready ? 1 : 0.55));
        ripples[i].visible = wave < 0.7;
      });
    },
  };
}
