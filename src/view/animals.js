export function livestock({ B, O, D, piece, cone, flush }) {
  const animals = [];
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
      for (let j = -2; j <= 2; j++)
        O(c, j * 0.19, 1.58, 0.77, 0.46, 0.41, 0.51);
    if (!t) O(0xe92d32, 0, 1.74, 0.71, 0.32, 0.48, 0.55);
    O(t ? 0xffac98 : 0xffa325, 0, 0.99, 1.2, t ? 0.85 : 0.39, 0.41, 0.33);
    for (let k of [-1, 1]) {
      O(0x302435, k * 0.25, 1.31, 1.17, 0.135, 0.18, 0.12);
      O(0xffffff, k * 0.25, 1.35, 1.23, 0.05, 0.05, 0.04);
      if (t) O(0x8d5441, k * 0.18, 1, 1.36, 0.09, 0.11, 0.045);
    }
    let a = flush();
    a.scale.setScalar([0.45, 0.88, 0.66, 0.69][t]);
    a.position.set(x, 0, z);
    animals.push(a);
  }
  animal(0, -5.5, 2);
  animal(0, 3, -5.6);
  animal(1, -2.55, 5.2);
  animal(2, 2.65, 5.35);
  animal(3, 5.7, -1.8);
  return animals;
}
