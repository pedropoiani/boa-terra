import type { FarmState, Purchase, Rush } from "./types";
import {
  appleLimit,
  cost,
  crops,
  effort,
  fishDays,
  lakes,
  order,
  rush,
  values,
} from "./catalog";
import { rains } from "./weather";
import { claim, level, lucky, maxEnergy, pack, sellProduct } from "./economy";
type Field = NonNullable<FarmState["fields"][number]>;
// Na chuva a muda já nasce regada. O trigo leva só um dia e não adianta.
export const sow = (s: FarmState, type: number): Field => ({
  type,
  start: s.day - Number(rains(s) && crops[type][4] > 1),
});
// Dia em que a planta estará pronta, contando a irrigação e as próximas chuvas.
// Repete as regas de advance. Regar à mão adianta esse dia.
export function harvestDay(s: FarmState, { type, start }: Field) {
  const days = crops[type][4];
  let day = s.day;
  while (day - start < days) {
    day++;
    if (s.sprinkler && day - start < days) start--;
    if (rains({ farmId: s.farmId, day }) && day - start < days) start--;
  }
  return day;
}
function rules(s: FarmState) {
  const price = () => 50 + 30 * (s.land - 9);
  const total = () =>
    s.stock.reduce(
      (n, v, i) => n + v * crops[i][3],
      s.extra.reduce((a, v, i) => a + v * values[i], 0),
    );
  const tired = (n: number) =>
    s.energy < n ? "Sem energia. Durma para começar um novo dia." : undefined;
  function water() {
    s.fields.forEach((f) => {
      if (f && s.day - f.start < crops[f.type][4]) f.start--;
    });
    s.water = s.day;
  }

  function feed() {
    if (s.fed) return "Já alimentados.";
    if (!s.stock[0]) return "Falta trigo no celeiro para alimentar.";
    if (tired(effort.feed)) return tired(effort.feed);
    s.energy -= effort.feed;
    s.stock[0]--;
    s.fed = true;
    s.meals++;
    s.xp += 5;
    return "A produção chega no próximo dia.";
  }
  function irrigate() {
    if (s.water === s.day || s.sprinkler || !s.fields.some(Boolean))
      return "Rega indisponível.";
    if (tired(effort.water)) return tired(effort.water);
    s.energy -= effort.water;
    water();
    return "Plantas regadas!";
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
      let left = c[4] - s.day + f.start;
      if (left > 0) return say(c[0] + " · faltam " + left + " dia(s)");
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
      const field = sow(s, t);
      s.fields[i] = field;
      say(
        c[0] +
          " · colha no dia " +
          harvestDay(s, field) +
          (field.start < s.day ? " · 🌧️ a chuva adiantou" : ""),
      );
    }
    return message;
  }
  // Gasta trevos para adiantar um processo. O dia continua o mesmo.
  function hurry(target: Rush) {
    const ripening = (f: Field | null) =>
      !!f && s.day - f.start < crops[f.type][4];
    let price: number, blocked: string | false, message: string;
    let apply: () => void;
    const ripen = (f: Field | null) => {
      if (f && ripening(f)) f.start = s.day - crops[f.type][4];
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
  function advance() {
    s.day++;
    if (s.fed)
      s.pens.forEach((v, i) => {
        if (v) s.extra[i]++;
      });
    s.fed = false;
    if (s.orchard) s.apples = Math.min(appleLimit, s.apples + 1);
    if (s.fishFed) s.fishGrowth++;
    s.fishFed = false;
    s.energy = maxEnergy(s);
    if (s.sprinkler) water();
    // A chuva soma com a irrigação: ninguém perde por já ter regadores.
    const wet = rains(s),
      growing = s.fields.some(Boolean);
    if (wet) water();
    const news = wet && growing ? "🌧️ A chuva regou a lavoura! " : "";
    let n = s.fields.filter(
      (f) => f && s.day - f.start >= crops[f.type][4],
    ).length;
    return n
      ? news + n + " prontos! Toque na planta para colher."
      : news + "Dia " + s.day + " · toque na terra para plantar";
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
    if (s.land >= 16) return;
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
    advance,
    sell,
    expand,
    price,
    total,
    feed,
    irrigate,
    feedFish,
    fish,
    enlarge,
    pick,
    prices,
    purchase,
    hurry,
  };
}

type Action =
  | { type: "feed" | "irrigate" | "advance" | "sell" }
  | { type: "expand"; index?: number }
  | { type: "feedFish" | "fish" | "enlarge" | "pick" }
  | { type: "plot"; index: number; seed: number }
  | { type: "purchase"; item: Purchase }
  | { type: "rush"; target: Rush }
  | { type: "pack"; seed: number }
  | { type: "claim"; id: string }
  | { type: "sale"; product: number; quantity: number };
export interface Command {
  farmId: string;
  revision: number;
  action: Action;
}

// Aplicar sobre o estado da fazenda já autorizada pelo anfitrião.
export function applyCommand(s: FarmState, cmd: Command) {
  if (cmd.farmId !== s.farmId || cmd.revision !== s.revision)
    return "Partida desatualizada. Sincronize novamente.";
  const a = cmd.action,
    game = rules(s),
    before = level(s);
  function execute() {
    switch (a.type) {
      case "feed":
        return game.feed();
      case "advance":
        return game.advance();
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
export function createFarm(s: FarmState) {
  const send = (action: Action) =>
    applyCommand(s, { farmId: s.farmId, revision: s.revision, action });
  const { price, total, prices } = rules(s);
  return {
    price,
    total,
    prices,
    plot: (index: number, seed: number) => send({ type: "plot", index, seed }),
    purchase: (item: Purchase) => send({ type: "purchase", item }),
    hurry: (target: Rush) => send({ type: "rush", target }),
    pack: (seed: number) => send({ type: "pack", seed }),
    sale: (product: number, quantity: number) =>
      send({ type: "sale", product, quantity }),
    claim: (id: string) => send({ type: "claim", id }),
    feed: () => send({ type: "feed" }),
    irrigate: () => send({ type: "irrigate" }),
    advance: () => send({ type: "advance" }),
    expand: (index?: number) => send({ type: "expand", index }),
    sell: () => send({ type: "sell" }),
    feedFish: () => send({ type: "feedFish" }),
    fish: () => send({ type: "fish" }),
    enlarge: () => send({ type: "enlarge" }),
    pick: () => send({ type: "pick" }),
  };
}
