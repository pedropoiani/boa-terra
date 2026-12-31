type Shape = (
  color: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  rotation?: number,
) => void;
export function landscape({
  B,
  O,
  D,
  flush,
}: {
  B: Shape;
  O: Shape;
  D: Shape;
  flush: () => void;
}) {
  B(0x97d34c, 0, -0.2, 0, 90, 0.4, 90);
  let seed = 17;
  function rand() {
    return (seed = (seed * 16807) % 2147483647) / 2147483647;
  }
  for (let i = 0; i < 850; i++) {
    let x = rand() * 36 - 18,
      z = rand() * 36 - 18;
    if (Math.max(Math.abs(x), Math.abs(z)) < 4.4) continue;
    D(i % 2 ? 0x91c757 : 0xa8d56a, x, 0.006, z, 0.6, 0.01, 0.35);
    if (i % 4 === 0)
      O(i % 8 ? 0xffd84c : 0xfff9db, x, 0.1, z, 0.18, 0.22, 0.18);
  }
  function tree(x: number, z: number, k: number) {
    D(0x74ab45, x + 0.2, 0.022, z, 2 * k, 0.025, 1.7 * k);
    B(0x935537, x, k * 0.75, z, 0.36 * k, 1.5 * k, 0.36 * k);
    O(0x20875a, x, 1.8 * k, z, 2 * k, 2.2 * k, 2 * k);
    O(0x52b63d, x - 0.2 * k, 2.5 * k, z, 1.7 * k, 1.8 * k, 1.7 * k);
    O(0x9ddd36, x - 0.33 * k, 3 * k, z, 1.1 * k, 1.1 * k, 1.1 * k);
  }
  for (let i = 0; i < 65; i++) {
    let a = i * 2.4,
      r = 10 + rand() * 9;
    tree(r * Math.sin(a), r * Math.cos(a), 0.6 + rand() * 0.7);
  }
  for (let j = 0; j < 25; j++) {
    let a = j * 2.4;
    O(0x84bf51, 20 * Math.sin(a), 0, 20 * Math.cos(a), 10, 3 + (j % 6), 11);
  }
  for (let j = 0; j < 70; j++) {
    let x = (j % 2 ? 1 : -1) * (4.9 + rand() * 3),
      z = rand() * 12 - 6;
    O(0x589e36, x, 0.13, z, 0.34, 0.38, 0.3);
    O([0xff7188, 0xffcd35, 0xfff3da][j % 3], x, 0.35, z, 0.23, 0.24, 0.24);
  }
  tree(-5.7, -4.7, 1);
  tree(5.8, -4.8, 0.83);
  tree(-6.8, 1, 0.78);
  for (let j = -4; j <= 4; j++) {
    for (let x of [-4.55, 4.55]) B(0xc58a50, x, 0.4, j, 0.17, 0.8, 0.17);
  }
  for (let x of [-4.55, 4.55])
    for (let h of [0.25, 0.58]) B(0xf9ce88, x, h, 0, 0.11, 0.115, 8.2);
  D(0xe6c273, 6, 0.035, 4, 4, 0.05, 3.3);
  D(0x4bb7cb, 6, 0.07, 4, 3.6, 0.04, 2.9);
  for (let i = 0; i < 5; i++)
    D(0x8eb944, 6 + Math.cos(i), 0.1, 4 + Math.sin(i), 0.42, 0.03, 0.38);
  B(0xe6bd78, 0, 0.012, 12, 2, 0.02, 16);
  for (let x of [-2.9, 2.9])
    for (let j = 0; j < 5; j++)
      B(0xe2a362, x + (0.45 * j - 1), 0.35, 6.6, 0.16, 0.72, 0.16);
  for (let x of [-3, 3]) B(0xffde98, x, 0.45, 6.6, 2, 0.17, 0.13);
  flush();
  return tree;
}
