import { crops, lakes, order } from "./catalog";
import { initial, kinds, settle } from "./layout";
import { maxEnergy } from "./economy";
import type { FarmState } from "./types";
const key = "boaTerraV1";
export function restore(old?: Partial<FarmState>, now = Date.now()) {
  let s: FarmState = {
    farmId: old?.farmId || crypto.getRandomValues(new Uint32Array(4)).join("-"),
    revision: 0,
    xp: 0,
    seeds: [0, 0, 0, 0],
    sold: 0,
    meals: 0,
    claimed: [],
    layout: initial(),
    extra: [0, 0, 0, 0, 0, 0],
    pens: [true, false, false, false],
    fed: false,
    water: -1,
    sprinkler: false,
    orchard: false,
    energy: 20,
    apples: 0,
    lake: 1,
    fishFed: false,
    fishGrowth: 0,
    fished: 0,
    money: 50,
    clovers: 0,
    day: 1,
    dawn: now,
    rest: now,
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
  // Até a 0.11 o plantio guardava o dia. Mantém o quanto cada planta já cresceu.
  if (old?.dawn == null) {
    s.dawn = now;
    s.fields = s.fields.map(
      (f) =>
        f && {
          ...f,
          start:
            now -
            Math.round(
              Math.min(1, Math.max(0, (s.day - f.start) / (f.type + 1))) *
                crops[f.type][4] *
                1000,
            ),
        },
    );
  }
  s.rest ??= now;
  // Partidas antigas recebem os trevos das missões já resgatadas.
  if (old?.clovers == null) s.clovers = s.claimed?.length ?? 0;
  // Copia antes de completar para não alterar o objeto recebido.
  s.extra = [...(s.extra ?? [])];
  while (s.extra.length < 6) s.extra.push(0);
  s.pens ??= [true, false, false, false];
  s.fed ??= false;
  s.water ??= -1;
  s.sprinkler ??= false;
  s.orchard ??= false;
  if (old?.energy == null) s.energy = maxEnergy(s);
  s.layout = settle(s.layout);
  return s;
}
const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const count = (v: unknown) => Number.isSafeInteger(v) && Number(v) >= 0;
const list = (v: unknown, ok: (x: unknown) => boolean) =>
  Array.isArray(v) && v.every(ok);
// Aceita partidas de qualquer versão: campos novos podem faltar, mas os
// presentes precisam fazer sentido.
export function valid(v: unknown): v is Partial<FarmState> {
  if (!isObject(v)) return false;
  const optional = (key: string, ok: (x: unknown) => boolean) =>
    v[key] == null || ok(v[key]);
  const flag = (x: unknown) => typeof x === "boolean";
  return (
    list(
      v.fields,
      (f) =>
        f === null ||
        (isObject(f) &&
          count(f.type) &&
          Number(f.type) < crops.length &&
          Number.isSafeInteger(f.start)),
    ) &&
    (v.fields as unknown[]).length === 16 &&
    list(v.stock, count) &&
    (v.stock as unknown[]).length === crops.length &&
    ["money", "clovers", "day", "harvest", "quests", "xp", "sold", "meals"].every((k) =>
      optional(k, count),
    ) &&
    ["dawn", "rest", "energy", "apples", "fishGrowth", "fished", "revision"].every((k) =>
      optional(k, count),
    ) &&
    ["fed", "sprinkler", "orchard", "fishFed"].every((k) =>
      optional(k, flag),
    ) &&
    optional("farmId", (x) => typeof x === "string") &&
    optional("water", Number.isSafeInteger) &&
    optional("plotOrder", (x) =>
      Array.isArray(x) && x.length === order.length &&
      new Set(x).size === order.length && x.every(i => order.includes(i)) &&
      order.slice(0, 9).every((id, i) => x[i] === id)
    ) &&
    optional("land", (x) => count(x) && Number(x) >= 9 && Number(x) <= 16) &&
    optional("lake", (x) => count(x) && !!lakes[Number(x) - 1]) &&
    optional("extra", (x) => list(x, count)) &&
    optional(
      "seeds",
      (x) => list(x, count) && (x as unknown[]).length === crops.length,
    ) &&
    optional("pens", (x) => list(x, flag) && (x as unknown[]).length === 4) &&
    optional("claimed", (x) => list(x, (id) => typeof id === "string")) &&
    optional(
      "layout",
      (x) =>
        list(
          x,
          (p) =>
            isObject(p) &&
            count(p.kind) &&
            Number(p.kind) < kinds.length &&
            Number.isFinite(p.x) &&
            Number.isFinite(p.z) &&
            count(p.r),
        ) &&
        // As seis primeiras peças são as construções fixas, em ordem.
        (x as { kind: number }[]).length >= 6 &&
        (x as { kind: number }[]).slice(0, 6).every((p, i) => p.kind === i),
    )
  );
}
// Lê o texto de uma partida. Devolve undefined se estiver danificado.
export function parse(text: string | null) {
  try {
    const data: unknown = JSON.parse(text ?? "null");
    return valid(data) ? restore(data) : undefined;
  } catch {
    return undefined;
  }
}
const backup = key + "-reserva",
  damaged = key + "-danificada";
let backupDay = -1;
function write(name: string, text: string) {
  try {
    localStorage.setItem(name, text);
    return true;
  } catch {
    return false;
  }
}
export function load(): { state: FarmState; notice: string } {
  let text: string | null = null,
    spare: string | null = null;
  try {
    text = localStorage.getItem(key);
    spare = localStorage.getItem(backup);
  } catch {
    /* Armazenamento bloqueado: joga só nesta sessão. */
  }
  const main = parse(text);
  if (main) {
    write(backup, JSON.stringify(main));
    backupDay = main.day;
    return { state: main, notice: "" };
  }
  // Nunca descarta o original: ele é guardado antes de qualquer gravação.
  if (text) write(damaged, text);
  const saved = parse(spare);
  if (saved) {
    backupDay = saved.day;
    return {
      state: saved,
      notice: "Partida recuperada da cópia de segurança do dia " + saved.day,
    };
  }
  return {
    state: restore(),
    notice: text
      ? "A partida salva estava danificada. O original foi guardado."
      : "",
  };
}
export function save(s: FarmState) {
  const text = JSON.stringify(s);
  // A cópia de segurança é renovada uma vez por dia do jogo.
  if (s.day !== backupDay && write(backup, text)) backupDay = s.day;
  return write(key, text);
}
