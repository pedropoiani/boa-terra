import test from "node:test";
import assert from "node:assert/strict";
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, v),
};
const { load, parse, restore, save } = await import("../app/src/storage.ts");
const key = "boaTerraV1";
test("Partida danificada volta da reserva e o original é guardado", () => {
  store.clear();
  const { state } = load();
  state.money = 9999;
  state.day = 7;
  save(state);
  const broken = store.get(key).slice(0, -5);
  store.set(key, broken);
  const next = load();
  assert.equal(next.state.money, 9999);
  assert.match(next.notice, /recuperada/);
  assert.equal(store.get(key + "-danificada"), broken);
  save(next.state);
  assert.deepEqual(load(), { state: next.state, notice: "" });
});
test("Sem reserva, avisa e preserva o original", () => {
  store.clear();
  store.set(key, "{quebrado");
  const { state, notice } = load();
  save(state);
  assert.equal(state.money, 50);
  assert.match(notice, /danificada/);
  assert.equal(store.get(key + "-danificada"), "{quebrado");
});
test("Primeira visita e armazenamento bloqueado não travam", () => {
  store.clear();
  assert.equal(load().notice, "");
  const real = globalThis.localStorage;
  const fail = () => {
    throw new Error("bloqueado");
  };
  globalThis.localStorage = { getItem: fail, setItem: fail };
  assert.equal(load().state.money, 50);
  assert.equal(save(restore()), false);
  globalThis.localStorage = real;
});
test("Aceita partidas antigas e recusa valores sem sentido", () => {
  const old = { fields: Array(16).fill(null), stock: [1, 0, 0, 0], money: 80 };
  assert.equal(parse(JSON.stringify(old)).money, 80);
  const full = restore(old);
  assert.deepEqual(parse(JSON.stringify(full)), full);
  for (const bad of [
    { money: null, stock: ["x", 0, 0, 0] },
    { money: -1 },
    { money: "9" },
    { fields: [] },
    { fields: Array(16).fill({ type: 9, start: 1 }) },
    { lake: 9 },
    { land: 99 },
    { layout: [] },
    { extra: [null] },
  ])
    assert.equal(parse(JSON.stringify({ ...full, ...bad })), undefined);
  for (const text of ["", "[]", "null", "3", null])
    assert.equal(parse(text), undefined);
});
