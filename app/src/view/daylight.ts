import * as T from "three";
import type { FarmState } from "../types";
import { lakeShape } from "../layout";
import { lampGlass, windowGlass } from "./build";
import { softTexture } from "./merge";
import type { Mood } from "./climate";

// Momento, cor e força do sol (ou da lua), céu, reflexo do chão, força do
// ambiente, posição x do sol, cor do horizonte e altura do sol. Baixo, ele
// alonga as sombras no amanhecer e no entardecer.
const keys: number[][] = [
  [0, 0xffd29a, 2.45, 0xffead6, 0xd5e8be, 1.7, -9, 0xbfd488, 8.5],
  [0.14, 0xffe6be, 2.3, 0xfff3de, 0xd5e8be, 1.75, -7.5, 0xafd67c, 10],
  [0.35, 0xffefd4, 2.05, 0xfffbea, 0xd5e8be, 1.8, -4, 0xa5d574, 12.5],
  [0.6, 0xffe2b4, 2, 0xfff3da, 0xd8dfb0, 1.7, 4, 0xa9d06c, 11],
  [0.78, 0xffa568, 2.35, 0xffcfbd, 0xb9a988, 1.45, 9, 0xc99a63, 7],
  [0.88, 0xc98fb0, 1.2, 0xb49fdc, 0x7f8291, 1.25, 7, 0x73697c, 7],
  [1, 0xaec4ff, 1.15, 0x8ea8f2, 0x5b7a86, 1.35, -5, 0x3c5f6b, 12],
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

  const box = new T.BoxGeometry(),
    at = new T.Matrix4();
  for (const [mat, y, w, h] of [
    [new T.MeshStandardMaterial({ color: 0x98562e }), 0.75, 0.15, 1.5],
    [lampGlass, 1.62, 0.32, 0.38],
    [new T.MeshStandardMaterial({ color: 0x244956 }), 1.86, 0.44, 0.12],
  ] as const) {
    const mesh = new T.InstancedMesh(box, mat, posts.length);
    posts.forEach(([x, z], i) =>
      mesh.setMatrixAt(i, at.makeScale(w, h, w).setPosition(x, y, z)),
    );
    mesh.castShadow = mat !== lampGlass;
    scene.add(mesh);
  }

  // Clarão suave no chão. Barato o bastante para acompanhar cada lampião.
  const texture = softTexture();
  const glow = new T.MeshBasicMaterial({
    map: texture,
    color: 0xff8f3d,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const disc = new T.PlaneGeometry().rotateX(-Math.PI / 2);
  let pools = new T.InstancedMesh(disc, glow, 0);

  // Reflexo da lua no lago.
  const moon = new T.Mesh(
    disc,
    new T.MeshBasicMaterial({
      map: texture,
      color: 0xdfeaff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  scene.add(moon);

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
      scene.remove(pools);
      pools.dispose();
      pools = new T.InstancedMesh(disc, glow, spots.length);
      pools.frustumCulled = false;
      spots.forEach(([x, z, w], i) =>
        pools.setMatrixAt(
          i,
          at.makeScale(w, 1, w).setPosition(x, 0.05 + i * 0.0015, z),
        ),
      );
      scene.add(pools);
      moon.position.set(lake.x - lake.rx * 0.3, 0.13, lake.z - lake.rz * 0.35);
      lamps[2].position.set(lake.x, 2.6, lake.z);
    },
    // Prepara os dois conjuntos de luzes para o anoitecer não travar.
    warm(compile: () => void) {
      const shown = lamps[0].visible;
      for (const on of [true, false]) {
        for (const lamp of lamps) lamp.visible = on;
        compile();
      }
      for (const lamp of lamps) lamp.visible = shown;
    },
    set(phase: number, t: number, { cloud, mist, rain, flash }: Mood) {
      let i = 0;
      while (i < keys.length - 2 && phase > keys[i + 1][0]) i++;
      const p = keys[i],
        q = keys[i + 1];
      const k = T.MathUtils.smoothstep(phase, p[0], q[0]);
      const lerp = (j: number) => T.MathUtils.lerp(p[j], q[j], k);
      sun.color.copy(mix(p[1], q[1], k));
      // Nuvens apagam o sol e esfriam a luz do ambiente.
      const grey = Math.max(cloud, mist * 0.7);
      sun.intensity = lerp(2) * (1 - 0.62 * grey) + flash * 1.6;
      sky.color.copy(mix(p[3], q[3], k));
      sky.groundColor.copy(mix(p[4], q[4], k));
      sky.color.lerp(b.setHex(0xb9cbe0), 0.55 * grey);
      sky.intensity = lerp(5) * (1 - 0.1 * grey) + flash;
      sun.position.set(lerp(6), lerp(8), 5).setLength(20);
      (scene.background as T.Color)
        .copy(mix(p[7], q[7], k))
        .lerp(b.setHex(0x5f7f78), 0.4 * grey);

      const night = T.MathUtils.smoothstep(phase, 0.7, 0.95);
      // Em dia de chuva forte os lampiões já acendem um pouco.
      const lit = Math.max(night, 0.45 * T.MathUtils.smoothstep(cloud, 0.7, 1));
      glow.opacity = lit * 0.6;
      pools.visible = lit > 0.01;
      fireflies.visible = night * (1 - rain) > 0.1;
      moon.material.opacity = night * (1 - cloud) * (0.5 + 0.06 * Math.sin(t * 1.3));
      moon.visible = moon.material.opacity > 0.01;
      moon.scale.set(1.1 + 0.06 * Math.sin(t * 1.9), 1, 0.85);
      lampGlass.emissiveIntensity = lit * 1.5;
      // As janelas acendem antes dos lampiões, com um leve tremor de chama.
      windowGlass.emissiveIntensity =
        Math.max(lit, T.MathUtils.smoothstep(phase, 0.62, 0.8)) *
        (1.35 + 0.08 * Math.sin(t * 5) * Math.sin(t * 2.3));
      for (const lamp of lamps) {
        lamp.visible = lit > 0.01;
        lamp.intensity = lit * 14;
      }
      (fireflies.material as T.PointsMaterial).opacity =
        night * (1 - rain) * 0.9;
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
