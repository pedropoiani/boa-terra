import test from "node:test";
import assert from "node:assert/strict";
import { timed } from "./clock.js";
import { restore, parse } from "../app/src/storage.ts";
import { crops, order } from "../app/src/catalog.ts";
import { center, plot } from "../app/src/plots.ts";
import { left } from "../app/src/farm.ts";

test("Mantém a compra fora de ordem da 0.15 e mapeia os 25 terrenos", () => {
  const sequence = order.slice(0, 16);
  [sequence[9], sequence[15]] = [sequence[15], sequence[9]];
  const s = parse(JSON.stringify({ fields: Array(16).fill(null), land: 10,
    plotOrder: sequence, stock: [1,2,3,4], seeds: [0,1,2,3], money: 1000 }));
  assert.deepEqual(s.stock, [1,2,3,4,0,0,0,0]);
  assert.equal(s.seeds[3], 3);
  for (const id of order) assert.equal(plot(center(id)), id);
  const g = timed(s);
  g.plot(15, 1);
  g.expand(24);
  g.plot(24, 7);
  assert.equal(s.fields[15].type, 1);
  assert.equal(parse(JSON.stringify(s)).fields[24].type, 7);
});

test("Preço e tempo crescentes, plantio e venda das novas culturas", () => {
  for (let i = 4; i < crops.length; i++) {
    const s = restore(), g = timed(s);
    s.money = 500;
    const [, , cost, price, seconds] = crops[i];
    assert.ok(price > crops[i-1][3] && seconds > crops[i-1][4]);
    g.plot(0, i);
    assert.equal(left(s.fields[0], g.now()), seconds * 1000);
    g.wait(seconds * 1000);
    g.plot(0, i);
    g.sale(i, 1);
    assert.equal(s.money, 500-cost+price);
  }
});

test("Melhoria e milho persistem, sem duplicar refeições ou produção", () => {
  const s = restore(), g = timed(s);
  s.money = 600;
  s.stock[2] = 2;
  g.upgrade(1);
  g.feed(2);
  assert.equal(s.fed, false);
  g.purchase(1);
  for (let n=0;n<3;n++) g.upgrade(1);
  assert.equal(s.money, 25);
  g.feed(2);
  g.feed(2);
  assert.equal(s.stock[2], 1);
  const saved = parse(JSON.stringify(s)), next = timed(saved);
  next.nextDay();
  assert.deepEqual(saved.extra.slice(0,2), [1,4]);
  next.nextDay();
  assert.equal(saved.extra[1], 4);
  saved.stock[0] = 1;
  next.feed();
  next.nextDay();
  assert.equal(saved.extra[1], 7);
});
