import { crops } from "../app/src/catalog.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { applyCommand, createFarm } from "../app/src/farm.ts";
import { timed } from "./clock.js";
import { restore } from "../app/src/storage.ts";
import { level } from "../app/src/economy.ts";
test("Migra nível da 0.5 e mantém XP, identidade e prêmios ao recarregar", () => {
  const s = restore({
    fields: Array(16).fill(null),
    stock: [1, 0, 0, 0],
    harvest: 9,
  });
  assert.equal(level(s), 2);
  const game = createFarm(s);
  game.claim("first");
  assert.equal(s.xp, 105);
  assert.equal(s.money, 72);
  const next = restore(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(s, next);
  createFarm(next).claim("first");
  assert.equal(next.money, 72);
  assert.equal(next.xp, 105);
});
test("Vendas parciais, saldo, estoque reservado e venda total", () => {
  const s = restore(),
    g = createFarm(s);
  s.stock[0] = 3;
  s.extra[1] = 2;
  for (const n of [-1, 0, 1.5, 3, NaN]) g.sale(crops.length + 1, n);
  assert.equal(s.money, 50);
  g.sale(crops.length + 1, 1);
  g.sale(0, 2);
  assert.equal(s.money, 76);
  assert.equal(s.sold, 3);
  g.feed();
  g.sell();
  assert.equal(s.money, 92);
  assert.equal(s.sold, 4);
  assert.equal(g.total(), 0);
  assert.equal(s.meals, 1);
});
test("Desconto por nível e consumo de sementes sem cobrança dupla", () => {
  const s = restore(),
    g = createFarm(s);
  g.pack(2);
  g.pack(1);
  assert.deepEqual(s.seeds, [0, 5, 0, 0, 0, 0, 0, 0]);
  assert.equal(s.money, 34);
  g.plot(0, 1);
  g.plot(0, 1);
  assert.equal(s.seeds[1], 4);
  assert.equal(s.money, 34);
  s.xp = 50;
  g.pack(2);
  g.pack(1);
  assert.equal(s.money, 2);
  assert.deepEqual(s.seeds, [0, 4, 5, 0, 0, 0, 0, 0]);
});
test("Comando repetido ou de outra fazenda não altera estado", () => {
  const s = restore();
  s.stock[0] = 2;
  const cmd = {
    farmId: s.farmId,
    revision: 0,
    action: { type: "sale", product: 0, quantity: 1 },
  };
  applyCommand(s, cmd);
  const after = structuredClone(s);
  applyCommand(s, cmd);
  applyCommand(s, { ...cmd, revision: 1, farmId: "outra" });
  assert.deepEqual(s, after);
  assert.equal(s.money, 55);
});
test("Metas, XP e bônus recorrente de colheita", () => {
  const s = restore(),
    g = timed(s);
  g.claim("first");
  assert.equal(s.money, 50);
  for (let i = 0; i < 10; i++) {
    g.plot(0, 0);
    g.wait(30000);
    g.plot(0, 0);
  }
  assert.equal(s.xp, 100);
  assert.equal(s.money, 100);
  assert.equal(s.quests, 1);
});
test("Nível 5 concede sementes uma única vez e preserva o progresso", () => {
  const s = restore();
  s.xp = 195;
  s.stock[0] = 1;
  createFarm(s).feed();
  assert.equal(level(s), 5);
  assert.equal(s.money, 60);
  assert.equal(s.seeds[3], 5);
  const saved = restore(JSON.parse(JSON.stringify(s)));
  createFarm(saved).feed();
  assert.equal(saved.seeds[3], 5);
  assert.equal(saved.xp, 200);
});
