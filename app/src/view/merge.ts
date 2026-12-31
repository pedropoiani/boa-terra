import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Cada malha separada custa uma chamada de desenho por quadro, e outra na
// sombra. Aqui peças foscas viram uma só, com a cor guardada nos vértices.
const painted = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.84,
});
export function merge(parts: T.Mesh[], shadow = true) {
  const list = parts.map((part) => {
    part.updateMatrix();
    const { position, normal } = part.geometry.attributes;
    const n = position.count;
    const g = new T.BufferGeometry();
    g.setAttribute("position", position.clone());
    g.setAttribute("normal", normal.clone());
    g.setIndex(
      part.geometry.index?.clone() ?? Array.from({ length: n }, (_, i) => i),
    );
    g.applyMatrix4(part.matrix);
    const { r, g: green, b } = (part.material as T.MeshStandardMaterial).color;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colors.set([r, green, b], i * 3);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    return g;
  });
  const mesh = new T.Mesh(mergeGeometries(list), painted);
  list.forEach((g) => g.dispose());
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  return mesh;
}

// Junta as peças de cada articulação de um modelo, preservando os pivôs. As
// pernas ficam como estão porque a canela se move separada do pé.
export function compact(root: T.Object3D) {
  const joints: T.Object3D[] = [];
  root.traverse((o) => {
    if (!(o instanceof T.Mesh) && !o.name.startsWith("leg")) joints.push(o);
  });
  for (const joint of joints) {
    let parts = joint.children.filter(
      (o): o is T.Mesh => o instanceof T.Mesh && !o.children.length,
    );
    if (joint.name === "head") {
      // Os olhos ganham um pivô próprio para piscar e fechar durante o sono.
      const eyes = parts.filter(
        ({ position: { x, y, z } }) =>
          Math.abs(x) > 0.2 && Math.abs(x) < 0.3 && y > 0.2 && y < 0.35 && z > 0.7,
      );
      if (eyes.length) {
        parts = parts.filter((o) => !eyes.includes(o));
        const pivot = new T.Group();
        pivot.name = "eyes";
        pivot.position.y = 0.26;
        joint.remove(...eyes);
        eyes.forEach((o) => (o.position.y -= 0.26));
        pivot.add(merge(eyes));
        joint.add(pivot);
      }
    }
    if (parts.length < 2) continue;
    joint.remove(...parts);
    joint.add(merge(parts));
  }
  return root;
}

// Mancha redonda e macia usada nos clarões, nas nuvens e na neblina.
let soft: T.DataTexture | undefined;
export function softTexture() {
  if (soft) return soft;
  const size = 64,
    pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const d = Math.hypot((i % size) - 31.5, Math.floor(i / size) - 31.5) / 31.5;
    pixels.fill(255, i * 4, i * 4 + 3);
    pixels[i * 4 + 3] = 255 * Math.max(0, 1 - d) ** 1.7;
  }
  soft = new T.DataTexture(pixels, size, size);
  soft.magFilter = T.LinearFilter;
  soft.needsUpdate = true;
  return soft;
}
