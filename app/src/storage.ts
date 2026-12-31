import { initial } from "./layout";
import type { FarmState } from "./types";
const key = "boaTerraV1";
export function restore(old?: Partial<FarmState>) {
  let s: FarmState = {
    farmId: old?.farmId || crypto.getRandomValues(new Uint32Array(4)).join("-"),
    revision: 0,
    xp: 0,
    seeds: [0, 0, 0, 0],
    sold: 0,
    meals: 0,
    claimed: [],
    layout: initial(),
    extra: [0, 0, 0, 0, 0],
    pens: [true, false, false, false],
    fed: false,
    water: -1,
    sprinkler: false,
    orchard: false,
    money: 50,
    day: 1,
    harvest: 0,
    land: 9,
    fields: Array(16).fill(null),
    stock: [0, 0, 0, 0],
    quests: 0,
  };
  if (
    Array.isArray(old?.fields) &&
    old.fields.length === 16 &&
    Array.isArray(old.stock)
  )
    s = { ...s, ...old };
  if (old?.xp == null) s.xp = s.harvest * 10;
  s.extra ??= [0, 0, 0, 0, 0];
  s.pens ??= [true, false, false, false];
  s.fed ??= false;
  s.water ??= -1;
  s.sprinkler ??= false;
  s.orchard ??= false;
  return s;
}
export function load() {
  try {
    return restore(JSON.parse(localStorage.getItem(key) ?? "null"));
  } catch {
    return restore();
  }
}
export function save(s: FarmState) {
  try {
    localStorage.setItem(key, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}
