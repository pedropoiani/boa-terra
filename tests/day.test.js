import test from "node:test";
import assert from "node:assert/strict";
import { restore } from "../app/src/storage.ts";
import { timed } from "./clock.js";
import { createFarm, tick } from "../app/src/farm.ts";
import { crops, dayLength, nightfall, restTime } from "../app/src/catalog.ts";
import { daytime, maxEnergy, minutes, period, restIn } from "../app/src/economy.ts";
import {
  available,
  clear,
  initial,
  lakeShape,
  nearest,
  size,
  snap,
  zones,
} from "../app/src/layout.ts";

test("Energia volta com o tempo e só dá para dormir à noite", () => {
  const s = restore(),
    g = timed(s);
  assert.equal(daytime(s, g.now()), 0);
  g.plot(0, 1);
  assert.equal(s.energy, 19);
  g.plot(0, 1); // ainda crescendo, não cansa
  g.expand();
  assert.equal(s.energy, 19);
  s.energy = 0;
  const before = structuredClone(s);
  g.plot(1, 0);
  g.irrigate();
  assert.match(g.sleep(), /Ainda é dia/);
  assert.deepEqual({ ...s, revision: 0 }, { ...before, revision: 0 });
  g.wait(restTime * 2.5);
  assert.equal(s.energy, 2);
  g.wait(restTime / 2);
  assert.equal(s.energy, 3);
  g.wait(nightfall * dayLength - restTime * 3);
  s.energy = 1;
  g.sleep();
  assert.equal(s.energy, maxEnergy(s));
  assert.equal(s.day, 2);
  assert.equal(daytime(s, g.now()), 0);
});
test("Jogo fechado: plantas crescem, dias passam e nada se perde", () => {
  const s = restore(),
    g = timed(s);
  Object.assign(s, { orchard: true, fed: true, fishFed: true });
  g.plot(0, 3);
  const saved = restore(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(saved, s);
  assert.match(g.wait(100 * dayLength + 5000), /1 pronto!/);
  assert.equal(s.day, 101);
  assert.equal(daytime(s, g.now()), 5000 / dayLength);
  assert.equal(s.energy, maxEnergy(s));
  assert.equal(s.extra[0], 1);
  assert.equal(s.apples, 3);
  assert.equal(s.fishGrowth, 1);
  g.plot(0, 0);
  assert.equal(s.stock[3], 1);
});
test("Relógio do aparelho atrasado não trava nem apaga o crescimento", () => {
  const s = restore(),
    g = timed(s);
  g.plot(0, 3);
  g.wait(60000);
  const start = g.now() - 864e5;
  tick(s, start);
  assert.equal(s.day, 1);
  assert.ok(s.dawn <= start && s.rest <= start && s.fields[0].start <= start);
  const h = createFarm(s, () => start + 240000);
  h.plot(0, 0);
  assert.equal(s.stock[3], 1);
});
test("Partida da 0.11 mantém o quanto cada planta já cresceu", () => {
  const fields = Array(16).fill(null);
  fields[0] = { type: 3, start: 48 };
  fields[1] = { type: 0, start: 40 };
  const old = { fields, stock: [0, 0, 0, 0], day: 50, energy: 7, clovers: 2 };
  const s = restore(old, 1e12);
  assert.equal(s.fields[0].start, 1e12 - 120000);
  assert.equal(s.fields[1].start, 1e12 - 30000);
  assert.equal(s.dawn, 1e12);
  assert.equal(s.energy, 7);
  assert.equal(fields[0].start, 48);
});
test("Macieira acumula até 3 maçãs e exige colheita", () => {
  const s = restore(),
    g = timed(s);
  s.orchard = true;
  for (let i = 0; i < 50; i++) g.nextDay();
  assert.equal(g.total(), 0);
  assert.equal(s.apples, 3);
  g.pick();
  g.pick();
  assert.equal(s.extra[4], 3);
  assert.equal(s.energy, 19);
});
test("Peixes crescem só alimentados e rendem conforme o lago", () => {
  const s = restore(),
    g = timed(s);
  g.feedFish();
  assert.equal(s.fishFed, false);
  s.stock[0] = 10;
  g.nextDay();
  assert.equal(s.fishGrowth, 0);
  for (let i = 0; i < 2; i++) {
    g.feedFish();
    g.feedFish();
    g.fish();
    assert.equal(s.extra[5], 0);
    g.nextDay();
  }
  assert.equal(s.stock[0], 8);
  g.feedFish(); // pronto: não desperdiça trigo
  assert.equal(s.stock[0], 8);
  g.fish();
  g.fish();
  assert.equal(s.extra[5], 2);
  g.sale(crops.length + 5, 2);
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
  assert.equal(minutes(s, s.dawn), 6 * 60);
  let last = 0;
  for (let i = 0; i <= 20; i++) {
    const at = s.dawn + (dayLength * i) / 20,
      now = minutes(s, at),
      name = period(s, at);
    assert.ok(now > last);
    last = now;
    const expected =
      now < 720 ? "Manhã" : now < 1020 ? "Tarde" : now < 1140 ? "Entardecer" : "Noite";
    assert.match(name, new RegExp(expected));
  }
  assert.equal(last, 22 * 60);
});
test("Comer recupera energia sem passar do máximo nem gastar à toa", () => {
  const s = restore(),
    g = timed(s);
  s.extra = [1, 1, 1, 1, 0, 0];
  assert.match(g.eat(0), /cheia/);
  s.energy = 0;
  assert.match(g.eat(4), /Falta maçã/);
  for (const bad of [2, 3, -1, 0.5, "x", null]) g.eat(bad);
  assert.equal(s.energy, 0);
  g.eat(0);
  assert.equal(s.energy, 2);
  s.energy = 18;
  g.eat(1);
  assert.equal(s.energy, maxEnergy(s));
  assert.deepEqual(s.extra, [0, 0, 1, 1, 0, 0]);
});
test("A espera informada é a real e o nível novo já traz sua energia", () => {
  const s = restore(),
    g = timed(s);
  s.energy = 0;
  s.fishGrowth = 2;
  g.wait(4000);
  assert.match(g.fish(), /Espere 16 s\./);
  assert.equal(restIn(s, 2, g.now()), 16000);
  g.wait(16000);
  s.xp = 45;
  g.fish();
  assert.equal(s.energy, 2);
  assert.equal(maxEnergy(s), 22);
});
test("Peças encaixam dentro da fazenda e deslizam ao lugar livre próximo", () => {
  const layout = initial();
  for (const r of [0, 1]) {
    const p = snap({ kind: 0, x: 0, z: 0, r }, 50, -50);
    const [w, d] = size(p);
    assert.ok(p.x + w / 2 <= 10 && p.x + w / 2 > 9.7);
    assert.ok(p.z - d / 2 >= -10 && p.z - d / 2 < -9.7);
  }
  const barn = layout[0];
  assert.equal(nearest(layout, 0, barn), barn);
  const near = nearest(layout, 1, { ...layout[1], x: 0.75 }, 2);
  assert.ok(near && available(layout, 1, near));
  assert.ok(Math.hypot(near.x - 0.75, near.z - layout[1].z) < 2);
  assert.equal(nearest(layout, 1, { ...layout[1], x: 0, z: 0 }, 2), undefined);
});
