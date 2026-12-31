import * as T from "three";
import type { FarmState } from "../types";
import { lakeShape } from "../layout";
import { lampGlass } from "./build";

// Momento, cor e força do sol (ou da lua), céu, reflexo do chão, força do
// ambiente, posição x do sol e cor do horizonte.
const keys: [number, number, number, number, number, number, number, number][] =
  [
    [0, 0xffdfb0, 1.85, 0xfff1dc, 0xd5e8be, 1.65, -9, 0xb4d982],
    [0.3, 0xffefd4, 2.05, 0xfffbea, 0xd5e8be, 1.8, -5, 0xa5d574],
    [0.6, 0xffe2b4, 2, 0xfff3da, 0xd8dfb0, 1.7, 3, 0xa9d06c],
    [0.82, 0xff9d5c, 1.75, 0xffc9b0, 0xb9a988, 1.3, 9, 0xc99a63],
    [1, 0xaec4ff, 1.15, 0x8ea8f2, 0x5b7a86, 1.35, -5, 0x3c5f6b],
  ];
// Lampiões do cenário: cantos da cerca, entrada do caminho.
const posts = [
  [-4.55, -4.3],
  [4.55, -4.3],
  [-4.55, 4.2],
  [4.55, 4.2],
  [-1.3, 6.7],
  [1.3, 6.7],
];
export function daylight(
  scene: T.Scene,
  sun: T.DirectionalLight,
  sky: T.HemisphereLight,
) {
  const a = new T.Color(),
    b = new T.Color();
  const mix = (from: number, to: number, k: number) =>
    a.setHex(from).lerp(b.setHex(to), k);

  const wood = new T.MeshStandardMaterial({ color: 0x98562e });
  const roof = new T.MeshStandardMaterial({ color: 0x244956 });
  const box = new T.BoxGeometry();
  for (const [x, z] of posts)
    for (const [mat, y, w, h] of [
      [wood, 0.75, 0.15, 1.5],
      [lampGlass, 1.62, 0.32, 0.38],
      [roof, 1.86, 0.44, 0.12],
    ] as const) {
      const mesh = new T.Mesh(box, mat);
      mesh.position.set(x, y, z);
      mesh.scale.set(w, h, w);
      mesh.castShadow = mat !== lampGlass;
      scene.add(mesh);
    }

  // Clarão suave no chão. Barato o bastante para acompanhar cada lampião.
  const size = 64,
    pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const d = Math.hypot((i % size) - 31.5, Math.floor(i / size) - 31.5) / 31.5;
    pixels.fill(255, i * 4, i * 4 + 3);
    pixels[i * 4 + 3] = 255 * Math.max(0, 1 - d) ** 1.7;
  }
  const texture = new T.DataTexture(pixels, size, size);
  texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  const glow = new T.MeshBasicMaterial({
    map: texture,
    color: 0xff8f3d,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const disc = new T.PlaneGeometry().rotateX(-Math.PI / 2);
  const pools = new T.Group();
  scene.add(pools);

  // Só três luzes reais, ligadas ao anoitecer, para o celular aguentar bem.
  const lamps = [
    [-1.4, 2.6, -4.4],
    [0, 2.8, 5.6],
    [6, 2.6, 4],
  ].map(([x, y, z]) => {
    const lamp = new T.PointLight(0xffc06a, 0, 9, 1.6);
    lamp.position.set(x, y, z);
    lamp.visible = false;
    scene.add(lamp);
    return lamp;
  });

  const n = 46,
    points = new Float32Array(n * 3);
  const fireflies = new T.Points(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.BufferAttribute(points, 3),
    ),
    new T.PointsMaterial({
      map: texture,
      color: 0xf4ff8a,
      size: 9,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  fireflies.frustumCulled = false;
  scene.add(fireflies);

  return {
    // Recalcula os clarões quando algo muda na fazenda.
    sync(s: FarmState) {
      const lake = lakeShape(s.lake);
      const spots = posts.map(([x, z]) => [x, z, 4.6]);
      spots.push([lake.x + 0.5, 6.4, 3]);
      s.layout.forEach(({ kind, x, z, r }) => {
        if (kind === 9) spots.push([x, z, 4.6]);
        // Luz que sai pela porta do celeiro e dos abrigos comprados.
        const house = kind === 0 || (kind >= 2 && kind < 6 && s.pens[kind - 2]);
        const out = kind ? 1 : 1.9,
          turn = (r * Math.PI) / 2;
        if (house)
          spots.push([
            x + Math.sin(turn) * out,
            z + Math.cos(turn) * out,
            kind ? 2.4 : 4.4,
          ]);
      });
      pools.clear();
      spots.forEach(([x, z, w], i) => {
        const mesh = new T.Mesh(disc, glow);
        mesh.position.set(x, 0.05 + i * 0.0015, z);
        mesh.scale.set(w, 1, w);
        pools.add(mesh);
      });
      lamps[2].position.set(lake.x, 2.6, lake.z);
    },
    set(phase: number, t: number) {
      let i = 0;
      while (i < keys.length - 2 && phase > keys[i + 1][0]) i++;
      const p = keys[i],
        q = keys[i + 1];
      const k = T.MathUtils.smoothstep(phase, p[0], q[0]);
      const lerp = (j: number) => T.MathUtils.lerp(p[j], q[j], k);
      sun.color.copy(mix(p[1], q[1], k));
      sun.intensity = lerp(2);
      sky.color.copy(mix(p[3], q[3], k));
      sky.groundColor.copy(mix(p[4], q[4], k));
      sky.intensity = lerp(5);
      sun.position.x = lerp(6);
      (scene.background as T.Color).copy(mix(p[7], q[7], k));

      const night = T.MathUtils.smoothstep(phase, 0.7, 0.95);
      glow.opacity = night * 0.6;
      pools.visible = fireflies.visible = night > 0.01;
      lampGlass.emissiveIntensity = night * 1.5;
      for (const lamp of lamps) {
        lamp.visible = night > 0.01;
        lamp.intensity = night * 14;
      }
      (fireflies.material as T.PointsMaterial).opacity = night * 0.9;
      if (fireflies.visible) {
        for (let j = 0; j < n; j++) {
          const angle = j * 2.4,
            r = 4.8 + ((j * 7) % 11) * 0.55;
          points[j * 3] = r * Math.sin(angle) + 0.5 * Math.sin(t * 0.5 + j);
          points[j * 3 + 1] = 0.75 + 0.45 * Math.sin(t * 0.8 + j * 1.7);
          points[j * 3 + 2] = r * Math.cos(angle) + 0.5 * Math.cos(t * 0.4 + j);
        }
        fireflies.geometry.attributes.position.needsUpdate = true;
      }
      return night;
    },
  };
}
