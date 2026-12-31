import type { FarmState, Purchase, Rush } from "./types";
import {
  appleLimit,
  cost,
  crops,
  dayLength,
  effort,
  fishDays,
  lakes,
  nightfall,
  order,
  restTime,
  rush,
  snacks,
  values,
  upgrades,
  species,
  waterBoost,
} from "./catalog";
import { rains } from "./weather";
import { claim, level, lucky, maxEnergy, pack, products, restIn, sellProduct, span } from "./economy";
type Field = NonNullable<FarmState["fields"][number]>;
const growTime = (f: Field) => crops[f.type][4] * 1000;
// Crescimento de 0 a 1 e o tempo que falta, em milissegundos.
export const grown = (f: Field, now = Date.now()) =>
  Math.min(1, Math.max(0, (now - f.start) / growTime(f)));
export const left = (f: Field, now = Date.now()) =>
  Math.max(0, f.start + growTime(f) - now);
// Na terra regada a muda já nasce adiantada. A chuva soma com a irrigação:
// ninguém perde por já ter regadores.
export const sow = (s: FarmState, type: number, now = Date.now()): Field => ({
  type,
  start:
    now -
    Math.round(
      crops[type][4] *
        1000 *
        waterBoost *
        (Number(s.sprinkler) + Number(s.water === s.day)),
    ),
});
// Terreno comprado e sem planta.
export const vacant = (s: FarmState, i: number) =>
  order.includes(i) && !s.fields[i] && (s.plotOrder ?? order).indexOf(i) < s.land;
function water(s: FarmState, now: number) {
  s.fields.forEach((f) => {
    if (f && left(f, now)) f.start -= Math.round(growTime(f) * waterBoost);
  });
  s.water = s.day;
}
export function production(s: FarmState, i: number) {
  return s.penLevels[i] + Number(i === 1 && s.cornFed);
}
function dawn(s: FarmState, now: number) {
  s.day++;
  if (s.fed)
    s.pens.forEach((v, i) => {
      if (v) s.extra[i] += production(s, i);
    });
  s.fed = s.cornFed = false;
  if (s.orchard) s.apples = Math.min(appleLimit, s.apples + 1);
  if (s.fishFed) s.fishGrowth++;
  s.fishFed = false;
  if (rains(s)) water(s, now);
}
function news(s: FarmState, now: number) {
  const n = s.fields.filter((f) => f && !left(f, now)).length;
  return (
    (rains(s) && s.fields.some(Boolean) ? "🌧️ A chuva regou a lavoura! " : "") +
    (n
      ? n + (n > 1 ? " prontos" : " pronto") + "! Toque na planta para colher."
      : "Dia " + s.day + " · toque na terra para plantar")
  );
}
// Põe a fazenda em dia com o relógio real: energia e amanheceres, inclusive os
// que passaram com o jogo fechado. Devolve a notícia se começou outro dia.
export function tick(s: FarmState, now = Date.now()) {
  // Relógio do aparelho atrasado: traz tudo junto, sem travar nem perder nada.
  const back = Math.max(0, s.dawn - now);
  s.dawn -= back;
  s.rest = Math.min(now, s.rest - back);
  if (back) s.fields.forEach((f) => f && (f.start -= back));
  const points = Math.floor((now - s.rest) / restTime);
  s.energy = Math.min(maxEnergy(s), s.energy + points);
  s.rest = s.energy === maxEnergy(s) ? now : s.rest + points * restTime;
  const days = Math.floor((now - s.dawn) / dayLength);
  if (!days) return;
  s.dawn += days * dayLength;
  // Depois de poucos dias nada mais se acumula: o resto só conta no calendário.
  const steps = Math.min(5, days);
  s.day += days - steps;
  for (let i = 0; i < steps; i++) dawn(s, now);
  return news(s, now);
}
function rules(s: FarmState, now = Date.now()) {
  const price = () => 50 + 30 * (s.land - 9);
  const total = () =>
    s.stock.reduce(
      (n, v, i) => n + v * crops[i][3],
      s.extra.reduce((a, v, i) => a + v * values[i], 0),
    );
  const tired = (n: number) =>
    s.energy < n
      ? "Falta energia. Espere " +
        span(restIn(s, n, now)) +
        (snacks.some(({ item }) => s.extra[item])
          ? " ou coma algo em Cuidados."
          : ".")
      : undefined;
  function upgrade(i: number) {
    if (!Number.isInteger(i) || !s.pens[i]) return "Compre o abrigo primeiro.";
    const amount = upgrades[s.penLevels[i] - 1];
    if (!amount) return "Nível máximo.";
    if (s.money < amount) return "Moedas insuficientes.";
    s.money -= amount;
    s.penLevels[i]++;
    return species[i] + " no nível " + s.penLevels[i] + "!";
  }
  function feed(food = 0) {
    if (s.fed) return "Já alimentados.";
    if (food !== 0 && (food !== 2 || !s.pens[1])) return "Alimento indisponível.";
    if (!s.stock[food]) return "Falta " + crops[food][0].toLowerCase() + " no celeiro.";
    if (tired(effort.feed)) return tired(effort.feed);
    s.energy -= effort.feed;
    s.stock[food]--;
    s.cornFed = food === 2;
    s.fed = true;
    s.meals++;
    s.xp += 5;
    return "A produção chega no próximo dia.";
  }
  // Come um produto do celeiro. O que passar do máximo se perde.
  function eat(item: number) {
    const snack = snacks.find((v) => v.item === item);
    if (!snack) return "Isso não dá para comer.";
    const { name, icon } = products[crops.length + item];
    if (!s.extra[item]) return "Falta " + name.toLowerCase() + " no celeiro.";
    const gain = Math.min(snack.energy, maxEnergy(s) - s.energy);
    if (gain <= 0) return "Sua energia já está cheia.";
    s.extra[item]--;
    s.energy += gain;
    return icon + " Que delícia! +" + gain + " ⚡";
  }
  function irrigate() {
    if (s.water === s.day || s.sprinkler || !s.fields.some(Boolean))
      return "Rega indisponível.";
    if (tired(effort.water)) return tired(effort.water);
    s.energy -= effort.water;
    water(s, now);
    return "Lavoura regada! Hoje tudo cresce mais rápido.";
  }
  function feedFish() {
    const { food } = lakes[s.lake - 1];
    if (s.fishGrowth >= fishDays) return "O cardume está pronto. Pesque!";
    if (s.fishFed) return "Os peixes já comeram hoje.";
    if (s.stock[0] < food)
      return "Os peixes precisam de " + food + " trigo do celeiro.";
    if (tired(effort.feed)) return tired(effort.feed);
    s.energy -= effort.feed;
    s.stock[0] -= food;
    s.fishFed = true;
    return "Peixes alimentados! Eles crescem durante a noite.";
  }
  function fish() {
    if (s.fishGrowth < fishDays) return "Os peixes ainda estão crescendo.";
    if (tired(effort.fish)) return tired(effort.fish);
    const n = lakes[s.lake - 1].fish;
    s.energy -= effort.fish;
    s.fishGrowth = 0;
    s.extra[5] += n;
    s.fished += n;
    s.xp += 10;
    return "🐟 Você pescou " + n + " peixes!";
  }
  function enlarge() {
    const next = lakes[s.lake];
    if (!next) return "O lago já está no tamanho máximo.";
    if (s.money < next.price)
      return "Faltam " + (next.price - s.money) + " moedas.";
    s.money -= next.price;
    s.lake++;
    return next.name + " pronto! Agora rende " + next.fish + " peixes.";
  }
  function pick() {
    if (!s.orchard || !s.apples) return "Nenhuma maçã madura ainda.";
    if (tired(effort.pick)) return tired(effort.pick);
    const n = s.apples;
    s.energy -= effort.pick;
    s.extra[4] += n;
    s.apples = 0;
    return "🍎 " + n + (n > 1 ? " maçãs colhidas!" : " maçã colhida!");
  }
  const prices = { orchard: 90, sprinkler: 140 };
  function purchase(id: Purchase) {
    const pen = typeof id === "number";
    const amount = pen ? cost[id] : prices[id];
    if (
      (pen ? !Number.isInteger(id) : id !== "orchard" && id !== "sprinkler") ||
      !Number.isFinite(amount) ||
      (pen ? s.pens[id] : s[id])
    )
      return "Compra indisponível.";
    if (s.money < amount) return "Faltam " + (amount - s.money) + " moedas.";
    s.money -= amount;
    if (pen) s.pens[id] = true;
    else s[id] = true;
    return "Compra concluída!";
  }
  function plot(i: number, selected: number) {
    if (!Number.isInteger(selected) || !order.includes(i) || !crops[selected])
      return;
    let message: string | undefined;
    const say = (text: string) => (message = text);
    const f = s.fields[i],
      t = f ? f.type : selected,
      c = crops[t];
    if ((s.plotOrder ?? order).indexOf(i) >= s.land)
      return say("Toque no + para comprar este terreno.");
    if (f) {
      const wait = left(f, now);
      if (wait) return say(c[0] + " · colha em " + span(wait));
      if (tired(effort.plot)) return tired(effort.plot);
      s.energy -= effort.plot;
      s.fields[i] = null;
      s.stock[t]++;
      s.harvest++;
      s.xp += 10;
      say(c[1] + " " + c[0] + " no celeiro!");
      if (s.harvest % 10 === 0) {
        s.quests++;
        s.money += 30;
        say("Meta cumprida! +30 moedas");
      }
      if (lucky(s)) {
        s.clovers++;
        say(message + " · 🍀 Você achou um trevo!");
      }
    } else {
      if (!s.seeds[t] && s.money < c[2])
        return say("Poucas moedas? O trigo é grátis.");
      if (tired(effort.plot)) return tired(effort.plot);
      s.energy -= effort.plot;
      if (s.seeds[t]) s.seeds[t]--;
      else s.money -= c[2];
      const field = sow(s, t, now);
      s.fields[i] = field;
      say(
        c[0] +
          " · colha em " +
          span(left(field, now)) +
          (field.start < now ? " · 💧 a terra regada adiantou" : ""),
      );
    }
    return message;
  }
  // Gasta trevos para adiantar um processo. O dia continua o mesmo.
  function hurry(target: Rush) {
    const ripening = (f: Field | null) =>
      !!f && left(f, now) > 0;
    let price: number, blocked: string | false, message: string;
    let apply: () => void;
    const ripen = (f: Field | null) => {
      if (f && ripening(f)) f.start = now - growTime(f);
    };
    if (target === "energy") {
      price = rush.energy;
      blocked = s.energy >= maxEnergy(s) && "Sua energia já está cheia.";
      message = "Energia recuperada! O dia continua.";
      apply = () => (s.energy = maxEnergy(s));
    } else if (target === "fish") {
      price = rush.fish;
      blocked = s.fishGrowth >= fishDays && "O cardume está pronto. Pesque!";
      message = "Cardume pronto para a pesca!";
      apply = () => (s.fishGrowth = fishDays);
    } else if (target === "fields") {
      price = rush.fields;
      blocked = !s.fields.some(ripening) && "Nenhuma planta crescendo.";
      message = "Lavoura pronta para colher!";
      apply = () => s.fields.forEach(ripen);
    } else {
      if (!order.includes(target)) return "Ação inválida.";
      price = rush.plant;
      blocked = !ripening(s.fields[target]) && "Nenhuma planta crescendo aqui.";
      message = "Planta pronta para colher!";
      apply = () => ripen(s.fields[target]);
    }
    if (blocked) return blocked;
    if (s.clovers < price)
      return "Faltam " + (price - s.clovers) + " trevo(s) 🍀.";
    s.clovers -= price;
    apply();
    return "🍀 " + message;
  }
  // Dormir pula o resto da noite e recupera toda a energia.
  function sleep() {
    const wait = s.dawn + nightfall * dayLength - now;
    if (wait > 0)
      return "Ainda é dia. Você poderá dormir em " + span(wait) + ".";
    s.dawn = s.rest = now;
    dawn(s, now);
    s.energy = maxEnergy(s);
    return news(s, now);
  }
  function sell() {
    let n = total();
    if (!n) return "Celeiro vazio. Colha primeiro.";
    s.sold += [...s.stock, ...s.extra].reduce((a, b) => a + b, 0);
    s.money += n;
    s.stock.fill(0);
    s.extra.fill(0);
    return "Venda concluída! +" + n + " moedas";
  }
  function expand(index?: number) {
    if (s.land >= order.length) return;
    if (s.money < price()) return "Faltam " + (price() - s.money) + " moedas";
    const sequence = [...(s.plotOrder ?? order)];
    const pos = index === undefined ? s.land : sequence.indexOf(index);
    if (pos < s.land) return "Escolha um terreno com +.";
    [sequence[s.land], sequence[pos]] = [sequence[pos], sequence[s.land]];
    s.plotOrder = sequence;
    s.money -= price();
    s.land++;
    return "Novo terreno liberado!";
  }
  return {
    plot,
    sleep,
    sell,
    expand,
    price,
    total,
    feed,
    upgrade,
    irrigate,
    feedFish,
    fish,
    enlarge,
    pick,
    prices,
    purchase,
    hurry,
    eat,
  };
}

type Action =
  | { type: "feed"; food?: number }
  | { type: "upgrade"; index: number }
  | { type: "irrigate" | "sleep" | "sell" }
  | { type: "expand"; index?: number }
  | { type: "feedFish" | "fish" | "enlarge" | "pick" }
  | { type: "plot"; index: number; seed: number }
  | { type: "purchase"; item: Purchase }
  | { type: "rush"; target: Rush }
  | { type: "eat"; item: number }
  | { type: "pack"; seed: number }
  | { type: "claim"; id: string }
  | { type: "sale"; product: number; quantity: number };
export interface Command {
  farmId: string;
  revision: number;
  action: Action;
}

// Aplicar sobre o estado da fazenda já autorizada pelo anfitrião.
export function applyCommand(s: FarmState, cmd: Command, now = Date.now()) {
  if (cmd.farmId !== s.farmId || cmd.revision !== s.revision)
    return "Partida desatualizada. Sincronize novamente.";
  tick(s, now);
  const a = cmd.action,
    game = rules(s, now),
    before = level(s),
    limit = maxEnergy(s);
  function execute() {
    switch (a.type) {
      case "feed":
        return game.feed(a.food);
      case "upgrade":
        return game.upgrade(a.index);
      case "sleep":
        return game.sleep();
      case "irrigate":
        return game.irrigate();
      case "expand":
        return game.expand(a.index);
      case "feedFish":
        return game.feedFish();
      case "fish":
        return game.fish();
      case "enlarge":
        return game.enlarge();
      case "pick":
        return game.pick();
      case "sell":
        return game.sell();
      case "plot":
        return game.plot(a.index, a.seed);
      case "purchase":
        return game.purchase(a.item);
      case "rush":
        return game.hurry(a.target);
      case "eat":
        return game.eat(a.item);
      case "pack":
        return pack(s, a.seed);
      case "claim":
        return claim(s, a.id);
      case "sale":
        return sellProduct(s, a.product, a.quantity);
      default:
        return "Ação inválida.";
    }
  }
  const message = execute();
  s.revision++;
  if (level(s) > before) {
    s.money += 10;
    // O espaço ganho com o nível já vem cheio.
    s.energy += maxEnergy(s) - limit;
    const bonus = level(s) % 5 === 0;
    if (bonus) {
      s.seeds[3] += 5;
      s.clovers++;
    }
    return (
      message +
      " · Nível " +
      level(s) +
      "! +10 moedas" +
      (bonus ? ", 5 sementes de morango e 1 trevo 🍀" : "")
    );
  }
  return message;
}
export function createFarm(s: FarmState, clock = Date.now) {
  const send = (action: Action) =>
    applyCommand(
      s,
      { farmId: s.farmId, revision: s.revision, action },
      clock(),
    );
  const { price, total, prices } = rules(s);
  return {
    price,
    total,
    prices,
    plot: (index: number, seed: number) => send({ type: "plot", index, seed }),
    purchase: (item: Purchase) => send({ type: "purchase", item }),
    hurry: (target: Rush) => send({ type: "rush", target }),
    eat: (item: number) => send({ type: "eat", item }),
    pack: (seed: number) => send({ type: "pack", seed }),
    sale: (product: number, quantity: number) =>
      send({ type: "sale", product, quantity }),
    claim: (id: string) => send({ type: "claim", id }),
    feed: (food = 0) => send({ type: "feed", food }),
    upgrade: (index: number) => send({ type: "upgrade", index }),
    irrigate: () => send({ type: "irrigate" }),
    sleep: () => send({ type: "sleep" }),
    tick: () => tick(s, clock()),
    expand: (index?: number) => send({ type: "expand", index }),
    sell: () => send({ type: "sell" }),
    feedFish: () => send({ type: "feedFish" }),
    fish: () => send({ type: "fish" }),
    enlarge: () => send({ type: "enlarge" }),
    pick: () => send({ type: "pick" }),
  };
}
