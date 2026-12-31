import type { FarmState } from "./types";
import { crops, dayLength, goods, nightfall, restTime, values } from "./catalog";
export const products = [
  ...crops.map(([name, icon, , price]) => ({ name, icon, price })),
  ...["Ovo", "Leite", "Porco", "Lã", "Maçã", "Peixe"].map((name, i) => ({
    name,
    icon: goods[i],
    price: values[i],
  })),
];
export const level = (s: FarmState) => 1 + Math.floor(s.xp / 50);
export const maxEnergy = (s: FarmState) => Math.min(40, 18 + 2 * level(s));
// Milissegundos até o descanso levar a energia a n pontos.
export const restIn = (s: FarmState, n: number, now = Date.now()) =>
  n > s.energy ? Math.max(0, s.rest + (n - s.energy) * restTime - now) : 0;
// 0 é o amanhecer e 1 é a noite. O dia passa em tempo real.
export const daytime = (s: FarmState, now = Date.now()) =>
  Math.min(1, Math.max(0, (now - s.dawn) / dayLength));
// Tempo em texto: "45 s", "2 min" ou "1 min 30 s".
export function span(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000)),
    m = Math.floor(total / 60),
    sec = total % 60;
  return [m ? m + " min" : "", sec || !m ? sec + " s" : ""]
    .filter(Boolean)
    .join(" ");
}
export function period(s: FarmState, now = Date.now()) {
  const t = daytime(s, now);
  return t < 0.35
    ? "🌅 Manhã"
    : t < 0.65
      ? "☀️ Tarde"
      : t < nightfall
        ? "🌇 Entardecer"
        : "🌙 Noite";
}
// Relógio da fazenda, em minutos desde a meia-noite: das 6h às 22h. Anda em
// tempo real, e cada trecho começa junto com o período correspondente.
const hours = [
  [0, 6],
  [0.35, 12],
  [0.65, 17],
  [nightfall, 19],
  [1, 22],
];
export function minutes(s: FarmState, now = Date.now()) {
  const t = daytime(s, now);
  let i = 0;
  while (i < hours.length - 2 && t >= hours[i + 1][0]) i++;
  const [from, start] = hours[i],
    [to, end] = hours[i + 1];
  return Math.floor(60 * (start + ((end - start) * (t - from)) / (to - from)));
}
// Um trevo aparece em cerca de 1 a cada 50 colheitas. O sorteio depende só da
// fazenda e do número da colheita: recarregar não muda o resultado.
export function lucky({ farmId, harvest }: Pick<FarmState, "farmId" | "harvest">) {
  let seed = 2166136261;
  for (const c of farmId + ":trevo:" + harvest)
    seed = Math.imul(seed ^ c.codePointAt(0)!, 16777619);
  seed = Math.imul(seed ^ (seed >>> 15), 2246822519);
  return ((seed ^ (seed >>> 13)) >>> 0) % 50 === 0;
}
export const missions = [
  {
    id: "first",
    title: "Colha 3 cultivos",
    key: "harvest",
    target: 3,
    coins: 12,
  },
  {
    id: "market",
    title: "Venda 5 produtos",
    key: "sold",
    target: 5,
    coins: 20,
  },
  {
    id: "feed",
    title: "Alimente os animais em 3 dias",
    key: "meals",
    target: 3,
    coins: 25,
  },
  {
    id: "land",
    title: "Tenha 12 terrenos",
    key: "land",
    target: 12,
    coins: 40,
  },
  {
    id: "trade",
    title: "Venda 40 produtos",
    key: "sold",
    target: 40,
    coins: 60,
  },
  {
    id: "fish",
    title: "Pesque 6 peixes",
    key: "fished",
    target: 6,
    coins: 35,
  },
  {
    id: "lake",
    title: "Aumente o lago",
    key: "lake",
    target: 2,
    coins: 40,
  },
] as const;
export function claim(s: FarmState, id: string) {
  const m = missions.find((v) => v.id === id);
  if (!m || s.claimed.includes(id) || s[m.key] < m.target)
    return "Recompensa indisponível.";
  s.claimed.push(id);
  s.money += m.coins;
  s.clovers++;
  s.xp += 15;
  return "Missão concluída! +" + m.coins + " moedas, +15 XP e +1 trevo 🍀";
}
export function packPrice(i: number) {
  return crops[i][2] * 4;
}
export function pack(s: FarmState, i: number) {
  if (!Number.isInteger(i) || i < 1 || i >= crops.length || level(s) < i)
    return "Pacote indisponível.";
  const cost = packPrice(i);
  if (s.money < cost) return "Faltam " + (cost - s.money) + " moedas.";
  s.money -= cost;
  s.seeds[i] += 5;
  return "Você guardou 5 sementes de " + crops[i][0].toLowerCase() + ".";
}
export function sellProduct(s: FarmState, i: number, n: number) {
  if (!Number.isInteger(i) || !products[i] || !Number.isSafeInteger(n) || n < 1)
    return "Venda inválida.";
  const stock = i < crops.length ? s.stock : s.extra;
  const j = i < crops.length ? i : i - crops.length;
  if (stock[j] < n) return "Estoque insuficiente.";
  const amount = products[i].price * n;
  stock[j] -= n;
  s.sold += n;
  s.money += amount;
  return "Venda concluída! +" + amount + " moedas";
}
