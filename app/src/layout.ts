export const kinds = [
  "Celeiro",
  "Silo",
  "Galinheiro",
  "Estábulo",
  "Chiqueiro",
  "Aprisco",
  "Cerca",
  "Banco",
  "Floreira",
  "Lampião",
];
export type Item = { kind: number; x: number; z: number; r: number };
export const initial = (): Item[] =>
  [
    [-1.8, -6.8],
    [1.5, -7.5],
    [-6, -0.6],
    [-3.75, 6.75],
    [3.5, 6.75],
    [6, -3.1],
  ].map(([x, z], kind) => ({ kind, x, z, r: 0 }));
export function size({ kind, r }: Item) {
  const [w, d] = [
    [4.2, 3.3],
    [2, 2],
    [2, 1.6],
    [2, 1.6],
    [2, 1.6],
    [2, 1.6],
    [1.9, 0.32],
    [1.55, 0.82],
    [1.25, 0.7],
    [0.58, 0.58],
  ][kind];
  return r % 2 ? [d, w] : [w, d];
}
// Tamanhos do lago. As margens esquerda e da frente ficam fixas, e ele cresce
// para longe da cerca, sempre dentro da área reservada em zones.
export function lakeShape(level: number) {
  const [rx, rz] = [
    [1.45, 1.3],
    [1.9, 1.7],
    [2.35, 2.1],
  ][level - 1];
  return { x: 5.25 + rx * 1.085, z: 5.8 - rz * 1.085, rx, rz };
}
// Áreas ocupadas pelo cenário: x, z, largura e profundidade.
export const zones = {
  field: [0, 0, 9.4, 8.9],
  lake: [7.8, 3.7, 5.7, 5.6],
  orchard: [5.9, -5.55, 2.3, 2.1],
  oak: [-5.7, -4.7, 2, 2],
  sapling: [-7.4, 1.8, 1.6, 1.6],
  path: [0, 7, 2, 6],
  hen: [-5.6, 2, 1.7, 1.3],
  rooster: [3.5, -5.6, 2.1, 1.2],
  cow: [-2.4, 5, 1.75, 1.1],
  pig: [2.4, 5, 1.35, 1.1],
  sheep: [5.8, -1.25, 1.7, 1.75],
  lampL: [-1.3, 6.7, 0.5, 0.5],
  lampR: [1.3, 6.7, 0.5, 0.5],
};
// Há espaço livre para um enfeite do cenário de raio r?
export function clear(items: Item[], x: number, z: number, r: number) {
  const hit = (a: number, b: number, w: number, d: number) =>
    Math.abs(x - a) < w / 2 + r && Math.abs(z - b) < d / 2 + r;
  return (
    !Object.values(zones).some(([a, b, w, d]) => hit(a, b, w, d)) &&
    !items.some((q) => hit(q.x, q.z, ...(size(q) as [number, number])))
  );
}
// Encaixa na grade de um quarto de unidade, sem sair da fazenda.
export function snap(p: Item, x: number, z: number): Item {
  const fit = (v: number, side: number) => {
    const edge = Math.floor((10 - side / 2) * 4) / 4;
    return Math.min(edge, Math.max(-edge, Math.round(v * 4) / 4));
  };
  const [w, d] = size(p);
  return { ...p, x: fit(x, w), z: fit(z, d) };
}
// O ponto livre mais próximo de p, a até reach unidades de distância.
export function nearest(items: Item[], id: number, p: Item, reach = Infinity) {
  if (available(items, id, p)) return p;
  let best: Item | undefined,
    near = reach ** 2;
  for (let x = -10; x <= 10; x += 0.25)
    for (let z = -10; z <= 10; z += 0.25) {
      const d = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d < near && available(items, id, { ...p, x, z })) {
        near = d;
        best = { ...p, x, z };
      }
    }
  return best;
}
// Leva para o ponto livre mais próximo as peças salvas que uma mudança do
// mapa deixou em cima de algo. As demais ficam onde o jogador colocou.
export function settle(saved: Item[]) {
  const items = saved.map((p) => ({ ...p }));
  items.forEach((p, id) => {
    items[id] = nearest(items, id, p) ?? p;
  });
  return items;
}
export function available(items: Item[], id: number, p: Item) {
  const [w, d] = size(p);
  const hit = (x: number, z: number, a: number, b: number) =>
    Math.abs(p.x - x) < (a + w) / 2 && Math.abs(p.z - z) < (b + d) / 2;
  if (Math.abs(p.x) + w / 2 > 10 || Math.abs(p.z) + d / 2 > 10) return false;
  return (
    !Object.values(zones).some(([x, z, a, b]) => hit(x, z, a, b)) &&
    !items.some(
      (q, i) => i !== id && hit(q.x, q.z, ...(size(q) as [number, number])),
    )
  );
}
