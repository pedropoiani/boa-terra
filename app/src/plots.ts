// A quinta coluna e a quinta linha recebem IDs novos, mantendo os 16 originais.
const grid = [
  0, 1, 2, 3, 16,
  4, 5, 6, 7, 17,
  8, 9, 10, 11, 18,
  12, 13, 14, 15, 19,
  20, 21, 22, 23, 24,
];
export const pitch = 8 / 5;
export function center(id: number) {
  const pos = grid.indexOf(id);
  return { x: (pos % 5 - 2) * pitch, z: (Math.floor(pos / 5) - 2) * pitch };
}
export function plot({ x, z }: { x: number; z: number }) {
  if (Math.max(Math.abs(x), Math.abs(z)) >= 4) return;
  return grid[Math.floor((x + 4) / pitch) + 5 * Math.floor((z + 4) / pitch)];
}
