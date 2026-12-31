import test from "node:test";
import assert from "node:assert/strict";
import { restore } from "../app/src/storage.ts";
import { createFarm } from "../app/src/farm.ts";
import { daytime, maxEnergy, minutes, period } from "../app/src/economy.ts";
import {
  available,
  clear,
  initial,
  lakeShape,
  zones,
} from "../app/src/layout.ts";

test("Tarefas gastam energia, a noite chega e dormir recupera", () => {
  const s = restore(),
    g = createFarm(s);
  assert.equal(daytime(s), 0);
  g.plot(0, 0);
  assert.equal(s.energy, 19);
  g.plot(0, 0); // ainda crescendo, não cansa
  g.expand();
  assert.equal(s.energy, 19);
  s.energy = 0;
  assert.equal(daytime(s), 1);
  const before = structuredClone(s);
  g.plot(1, 0);
  g.irrigate();
  assert.deepEqual({ ...s, revision: 0 }, { ...before, revision: 0 });
  g.advance();
  assert.equal(s.energy, maxEnergy(s));
  assert.equal(s.day, 2);
});
test("Macieira acumula até 3 maçãs e exige colheita", () => {
  const s = restore(),
    g = createFarm(s);
  s.orchard = true;
  for (let i = 0; i < 50; i++) g.advance();
  assert.equal(g.total(), 0);
  assert.equal(s.apples, 3);
  g.pick();
  g.pick();
  assert.equal(s.extra[4], 3);
  assert.equal(s.energy, 19);
});
test("Peixes crescem só alimentados e rendem conforme o lago", () => {
  const s = restore(),
    g = createFarm(s);
  g.feedFish();
  assert.equal(s.fishFed, false);
  s.stock[0] = 10;
  g.advance();
  assert.equal(s.fishGrowth, 0);
  for (let i = 0; i < 2; i++) {
    g.feedFish();
    g.feedFish();
    g.fish();
    assert.equal(s.extra[5], 0);
    g.advance();
  }
  assert.equal(s.stock[0], 8);
  g.feedFish(); // pronto: não desperdiça trigo
  assert.equal(s.stock[0], 8);
  g.fish();
  g.fish();
  assert.equal(s.extra[5], 2);
  g.sale(9, 2);
  assert.equal(s.money, 86);
  s.money = 149;
  g.enlarge();
  assert.equal(s.lake, 1);
  s.money = 1000;
  for (let i = 0; i < 5; i++) g.enlarge();
  assert.equal(s.lake, 3);
  assert.equal(s.money, 530);
  s.fishGrowth = 2;
  g.fish();
  assert.equal(s.extra[5], 6);
});
test("Partida da 0.6 ganha energia do nível e espaço para peixes", () => {
  const s = restore({
    fields: Array(16).fill(null),
    stock: [0, 0, 0, 0],
    extra: [1, 2, 3, 4, 5],
    xp: 100,
  });
  assert.equal(s.energy, 24);
  assert.deepEqual(s.extra, [1, 2, 3, 4, 5, 0]);
  assert.equal(s.lake, 1);
});
test("Lago cabe na área reservada, longe da cerca e de tudo mais", () => {
  const [zx, zz, w, d] = zones.lake;
  for (const level of [1, 2, 3]) {
    const { x, z, rx, rz } = lakeShape(level);
    const mx = rx * 1.085 + 0.3,
      mz = rz * 1.085 + 0.3;
    assert.ok(x - mx > 4.7);
    assert.ok(x - mx >= zx - w / 2 - 1e-9 && x + mx <= zx + w / 2 + 1e-9);
    assert.ok(z - mz >= zz - d / 2 - 1e-9 && z + mz <= zz + d / 2 + 1e-9);
  }
  const list = Object.entries(zones);
  list.forEach(([a, p], i) =>
    list.slice(i + 1).forEach(([b, q]) => {
      // As lavouras encostam no caminho de propósito.
      if (a === "field" && ["path", "cow", "pig"].includes(b)) return;
      const apart =
        Math.abs(p[0] - q[0]) >= (p[2] + q[2]) / 2 - 1e-9 ||
        Math.abs(p[1] - q[1]) >= (p[3] + q[3]) / 2 - 1e-9;
      assert.ok(apart, a + " sobre " + b);
    }),
  );
  assert.equal(clear(initial(), 7, 4, 0.2), false);
  assert.equal(clear(initial(), -1.8, -6.8, 0.2), false);
});
test("Peças salvas onde o lago cresceu são levadas para um lugar livre", () => {
  const layout = [
    ...initial(),
    { kind: 7, x: 9, z: 4, r: 0 },
    { kind: 8, x: -8, z: 6, r: 1 },
  ];
  const s = restore({
    fields: Array(16).fill(null),
    stock: [0, 0, 0, 0],
    layout,
  });
  s.layout.forEach((p, i) => assert.ok(available(s.layout, i, p), String(i)));
  assert.notDeepEqual(s.layout[6], layout[6]);
  assert.deepEqual(s.layout[7], layout[7]);
  assert.equal(layout[6].x, 9);
});
test("O relógio vai das 6h às 22h junto com o período do dia", () => {
  const s = restore();
  assert.equal(minutes(s), 6 * 60);
  let last = 0;
  for (s.energy = maxEnergy(s); s.energy >= 0; s.energy--) {
    const now = minutes(s),
      name = period(s);
    assert.ok(now > last);
    last = now;
    const expected =
      now < 720 ? "Manhã" : now < 1020 ? "Tarde" : now < 1140 ? "Entardecer" : "Noite";
    assert.match(name, new RegExp(expected));
  }
  assert.equal(last, 22 * 60);
});
