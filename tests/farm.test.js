import test from "node:test";
import assert from "node:assert/strict";
import { restore } from "../app/src/storage.ts";
import { timed } from "./clock.js";
import { vacant } from "../app/src/farm.ts";
test("Trigo grátis permite recuperar saldo", () => {
  const s = restore(),
    game = timed(s);
  s.money = 0;
  game.plot(0, 1);
  assert.equal(s.fields[0], null);
  game.plot(0, 0);
  game.nextDay();
  game.plot(0, 0);
  game.sell();
  game.sell();
  assert.equal(s.money, 5);
});
test("Rega adianta 25% uma vez por dia e vale para o que for plantado depois", () => {
  const s = restore(),
    game = timed(s);
  game.plot(0, 1);
  game.irrigate();
  game.irrigate();
  assert.equal(game.now() - s.fields[0].start, 15000);
  assert.equal(s.energy, 17);
  game.plot(1, 1);
  assert.equal(game.now() - s.fields[1].start, 15000);
  game.wait(44999);
  game.plot(0, 1);
  assert.equal(s.stock[1], 0);
  game.wait(1);
  game.plot(0, 1);
  assert.equal(s.stock[1], 1);
});
test("Dados anteriores mantêm estoque e terrenos", () => {
  const s = restore({
    stock: [2, 0, 0, 0],
    land: 12,
    fields: Array(16).fill(null),
    money: 100,
  });
  const game = timed(s);
  game.purchase(1);
  game.purchase(1);
  game.feed();
  game.feed();
  game.nextDay();
  game.nextDay();
  assert.deepEqual(s.extra, [1, 1, 0, 0, 0, 0]);
  assert.equal(s.money, 25);
  assert.equal(s.land, 12);
  assert.equal(s.stock[0], 1);
  assert.deepEqual(restore(JSON.parse(JSON.stringify(s))), s);
});
test("Expansão respeita custo e limite", () => {
  const s = restore(),
    game = timed(s);
  game.expand();
  game.expand();
  assert.equal(s.land, 10);
  s.money = 5000;
  for (let i = 0; i < 10; i++) game.expand();
  assert.equal(s.land, 16);
});
import { initial, available } from "../app/src/layout.ts";
test("Posições iniciais válidas e compatíveis com a partida anterior", () => {
  const layout = initial();
  layout.forEach((p, i) => assert.ok(available(layout, i, p), String(i)));
  const old = restore();
  delete old.layout;
  assert.deepEqual(restore(old).layout, layout);
});
test("Construções respeitam lavoura, lago e outras peças", () => {
  const layout = initial();
  const fence = { kind: 6, x: 0, z: 0, r: 0 };
  for (const [x, z] of [
    [0, 0],
    [6, 4],
    [-1.5, -6.8],
    [11, 0],
  ])
    assert.equal(available(layout, 6, { ...fence, x, z }), false);
  assert.ok(available(layout, 6, { ...fence, x: -8, z: 6 }));
  assert.equal(available(layout, 6, { ...fence, x: -9.5, z: 6 }), false);
  assert.ok(available(layout, 6, { ...fence, x: -9.5, z: 6, r: 1 }));
});

test("Compra no + preserva o canteiro escolhido e a expansão pela loja", () => {
  const s = restore(), game = timed(s);
  s.money = 49;
  game.expand(15);
  assert.equal(s.land, 9);
  s.money = 200;
  game.expand(15);
  game.expand(15);
  game.expand(-1);
  assert.equal(s.money, 150);
  game.plot(15, 1);
  assert.equal(s.fields[15].type, 1);
  game.plot(3, 0);
  assert.equal(s.fields[3], null);
  game.expand();
  assert.equal(s.land, 11);
  assert.equal(new Set(s.plotOrder).size, 16);
});

test("Só terreno comprado e vazio recebe a semente arrastada", () => {
  const s = restore(), game = timed(s);
  assert.ok(vacant(s, 0));
  assert.equal(vacant(s, 15), false);
  game.plot(0, 0);
  assert.equal(vacant(s, 0), false);
  s.money = 200;
  game.expand(15);
  assert.ok(vacant(s, 15));
});
