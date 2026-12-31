import test from "node:test";
import assert from "node:assert/strict";
import { parse, restore } from "../app/src/storage.ts";
import { applyCommand } from "../app/src/farm.ts";
import { timed } from "./clock.js";
import { lucky, maxEnergy } from "../app/src/economy.ts";
import { rush } from "../app/src/catalog.ts";

const farm = (clovers = 0) => {
  const s = restore({
    farmId: "teste",
    fields: Array(16).fill(null),
    stock: [0, 0, 0, 0],
    clovers,
  });
  return [s, timed(s)];
};
test("Trevos vêm de missões, de cada 5 níveis e da sorte na colheita", () => {
  const [s, g] = farm();
  s.harvest = 3;
  g.claim("first");
  g.claim("first");
  assert.equal(s.clovers, 1);
  s.xp = 195;
  s.stock[0] = 1;
  g.feed();
  assert.equal(s.clovers, 2);
  let n = 1;
  while (!lucky({ farmId: "teste", harvest: n })) n++;
  s.harvest = n - 1;
  s.fields[0] = { type: 0, start: s.dawn - 30000 };
  assert.match(g.plot(0, 0), /trevo/);
  assert.equal(s.clovers, 3);
});
test("A sorte fica perto de 1 em 50 em qualquer fazenda", () => {
  let found = 0;
  for (const farmId of ["a", "b", "1-2-3-4", "fazenda"])
    for (let harvest = 1; harvest <= 5000; harvest++)
      found += lucky({ farmId, harvest });
  assert.ok(found > 300 && found < 500, String(found));
});
test("Acelerar deixa tudo pronto sem virar o dia", () => {
  const [s, g] = farm(10);
  g.plot(0, 0);
  g.plot(1, 1);
  g.plot(4, 1);
  g.hurry(0);
  assert.equal(s.clovers, 10 - rush.plant);
  g.plot(0, 0);
  assert.equal(s.stock[0], 1);
  g.hurry("fields");
  g.plot(1, 0);
  g.plot(4, 0);
  assert.equal(s.stock[1], 2);
  g.hurry("fish");
  g.fish();
  assert.equal(s.extra[5], 2);
  g.hurry("energy");
  assert.equal(s.energy, maxEnergy(s));
  assert.equal(s.day, 1);
  assert.equal(s.clovers, 10 - rush.plant - rush.fields - rush.fish - rush.energy);
});
test("Sem trevos ou sem nada a acelerar, não cobra nem muda", () => {
  const same = (s, run) => {
    const before = structuredClone(s);
    run();
    assert.deepEqual({ ...s, revision: 0 }, { ...before, revision: 0 });
  };
  const [poor, g] = farm();
  g.plot(0, 1);
  for (const t of [0, "fields", "fish", "energy"]) same(poor, () => g.hurry(t));
  const [rich, h] = farm(9);
  rich.fishGrowth = 2;
  for (const t of [0, "fields", "fish", "energy", -1, 99, 0.5, "x", null])
    same(rich, () =>
      applyCommand(rich, {
        farmId: rich.farmId,
        revision: rich.revision,
        action: { type: "rush", target: t },
      }, h.now()),
    );
  assert.equal(typeof h.hurry("fields"), "string");
});
test("Partida antiga ganha trevos das missões já resgatadas e os mantém", () => {
  const old = { ...restore(), claimed: ["first", "market"] };
  delete old.clovers;
  const s = parse(JSON.stringify(old));
  assert.equal(s.clovers, 2);
  s.clovers = 0;
  assert.equal(parse(JSON.stringify(s)).clovers, 0);
  assert.equal(parse(JSON.stringify({ ...s, clovers: -1 })), undefined);
});
