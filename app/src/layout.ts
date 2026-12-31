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
export function available(items: Item[], id: number, p: Item) {
  const [w, d] = size(p);
  const hit = (x: number, z: number, a: number, b: number) =>
    Math.abs(p.x - x) < (a + w) / 2 && Math.abs(p.z - z) < (b + d) / 2;
  if (Math.abs(p.x) + w / 2 > 10 || Math.abs(p.z) + d / 2 > 10) return false;
  const blocked = [
    [0, 0, 9.4, 8.3],
    [6, 4, 4, 3.5],
    [5.6, -5.2, 2.3, 2.1],
    [-5.7, -4.7, 2, 2],
    [-7.4, 1.8, 1.6, 1.6],
    [0, 7, 2, 6],
    [-5.6, 2, 2.3, 1.3],
    [3.5, -5.6, 2.2, 1.2],
    [-2.4, 5, 1.75, 1.5],
    [2.4, 5, 1.35, 1.45],
    [5.8, -1.25, 1.7, 1.75],
  ];
  return (
    !blocked.some(([x, z, a, b]) => hit(x, z, a, b)) &&
    !items.some(
      (q, i) => i !== id && hit(q.x, q.z, ...(size(q) as [number, number])),
    )
  );
}
