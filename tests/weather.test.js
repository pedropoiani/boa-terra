import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { restore, valid } from "../app/src/storage.ts";
import { timed } from "./clock.js";
import { left, sow } from "../app/src/farm.ts";
import { crops } from "../app/src/catalog.ts";
import { rains, weather } from "../app/src/weather.ts";
import { governor, levels } from "../app/src/view/quality.ts";
import { compact } from "../app/src/view/merge.ts";

// Primeiro dia, a partir do segundo, em que chove (ou não) nessa fazenda.
const find = (farmId, wet, from = 2) => {
  let day = from;
  while (rains({ farmId, day }) !== wet) day++;
  return day;
};
const farmOn = (day, farmId = "teste") => {
  const s = restore();
  Object.assign(s, { farmId, day });
  return [s, timed(s)];
};
test("O tempo é fixo por fazenda e dia, e todo bloco de 5 dias tem chuva", () => {
  const seen = new Set();
  for (const farmId of ["a", "b", "1-2-3-4", "fazenda"]) {
    assert.equal(weather({ farmId, day: 1 }), "sun");
    for (let block = 0; block < 40; block++) {
      let wet = 0;
      for (let i = 0; i < 5; i++) {
        const at = { farmId, day: 2 + block * 5 + i };
        assert.equal(weather(at), weather({ ...at }));
        seen.add(weather(at));
        wet += rains(at);
      }
      assert.ok(wet === 1 || wet === 2);
    }
  }
  assert.equal(seen.size, 5);
  const plan = (farmId) =>
    Array.from({ length: 60 }, (_, i) => weather({ farmId, day: i + 2 })).join();
  assert.notEqual(plan("a"), plan("b"));
});
test("A chuva rega de graça e conta como a rega do dia", () => {
  const [s, g] = farmOn(find("teste", true, 10) - 1);
  s.fields[0] = { type: 3, start: s.dawn + 300000 };
  assert.match(g.nextDay(), /chuva regou/);
  assert.equal(left(s.fields[0], g.now()), 240000 * 0.75 - 60000);
  assert.equal(s.water, s.day);
  const { start } = s.fields[0];
  g.irrigate();
  assert.equal(s.energy, 20);
  assert.equal(s.fields[0].start, start);
});
test("Na terra regada a planta nasce adiantada, e a chuva soma com a irrigação", () => {
  const [s, g] = farmOn(find("teste", false));
  g.plot(0, 2);
  assert.equal(left(s.fields[0], g.now()), 120000);
  s.sprinkler = true;
  g.plot(1, 2);
  assert.equal(left(s.fields[1], g.now()), 90000);
  while (s.water !== s.day) g.nextDay();
  g.plot(4, 2);
  assert.equal(left(s.fields[4], g.now()), 60000);
  assert.ok(valid(JSON.parse(JSON.stringify(s))));
});
test("A qualidade só cai com lentidão constante e para no último nível", () => {
  let changes = 0;
  const q = governor(() => changes++);
  for (let i = 0; i < 600; i++) q.frame(i % 40 ? 33 : 90);
  assert.equal(changes, 0);
  for (let i = 0; i < 600; i++) q.frame(1500);
  assert.equal(changes, 0);
  for (let i = 0; i < 2000; i++) q.frame(70);
  assert.equal(changes, levels.length - 1);
  assert.equal(q.level, levels.at(-1));
});
for (const name of ["galinha", "vaca", "porco", "ovelha"])
  test(name + " compactada mantém pivôs, olhos e menos malhas", async () => {
    const bytes = await readFile("app/models/" + name + ".glb");
    const { scene } = await new GLTFLoader().parseAsync(
      Uint8Array.from(bytes).buffer,
      "",
    );
    const count = () => {
      let meshes = 0,
        vertices = 0;
      scene.traverse((o) => {
        if (!o.isMesh) return;
        meshes++;
        vertices += o.geometry.attributes.position.count;
      });
      return [meshes, vertices];
    };
    const [before, points] = count();
    compact(scene);
    const [after, same] = count();
    assert.equal(points, same);
    assert.ok(after <= 12 && after < before, before + " → " + after);
    for (const id of ["head", "tail", "legLF", "legRF", "eyes"])
      assert.ok(scene.getObjectByName(id), id);
    assert.equal(scene.getObjectByName("legLF").children.length, 2);
  });
test("Cultivos mais elaborados demoram mais, e a previsão acerta", () => {
  crops.forEach((c, i) => i && assert.ok(c[4] > crops[i - 1][4]));
  for (const wet of [false, true])
    for (let type = 0; type < 4; type++) {
      const [s, g] = farmOn(2);
      if (wet) s.water = 2;
      s.fields[0] = sow(s, type, g.now());
      g.wait(left(s.fields[0], g.now()) - 1);
      g.plot(0, 0);
      assert.equal(s.stock[type], 0);
      g.wait(1);
      g.plot(0, 0);
      assert.equal(s.stock[type], 1);
    }
});
