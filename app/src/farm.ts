import type { FarmState, Purchase } from "./types";
import { crops, order, values, cost } from "./catalog";
export function createFarm(s: FarmState) {
  const price = () => 50 + 30 * (s.land - 9);
  const total = () =>
    s.stock.reduce(
      (n, v, i) => n + v * crops[i][3],
      s.extra.reduce((a, v, i) => a + v * values[i], 0),
    );
  function water() {
    s.fields.forEach((f) => {
      if (f && s.day - f.start < crops[f.type][4]) f.start--;
    });
    s.water = s.day;
  }

  function feed() {
    if (s.fed) return "Já alimentados.";
    if (!s.stock[0]) return "Colha trigo antes de vender.";
    s.stock[0]--;
    s.fed = true;
    return "A produção chega no próximo dia.";
  }
  function irrigate() {
    if (s.water === s.day || s.sprinkler || !s.fields.some(Boolean))
      return "Rega indisponível.";
    water();
    return "Plantas regadas!";
  }
  const prices = { orchard: 90, sprinkler: 140 };
  function purchase(id: Purchase) {
    const pen = typeof id === "number";
    const amount = pen ? cost[id] : prices[id];
    if (!Number.isFinite(amount) || (pen ? s.pens[id] : s[id]))
      return "Compra indisponível.";
    if (s.money < amount) return "Faltam " + (amount - s.money) + " moedas.";
    s.money -= amount;
    if (pen) s.pens[id] = true;
    else s[id] = true;
    return "Compra concluída!";
  }
  function plot(i: number, selected: number) {
    if (!order.includes(i) || !crops[selected]) return;
    let message: string | undefined;
    const say = (text: string) => (message = text);
    const f = s.fields[i],
      t = f ? f.type : selected,
      c = crops[t];
    if (order.indexOf(i) >= s.land)
      return say("Compre o próximo terreno no botão abaixo.");
    if (f) {
      let left = c[4] - s.day + f.start;
      if (left > 0) return say(c[0] + " · faltam " + left + " dia(s)");
      s.fields[i] = null;
      s.stock[t]++;
      s.harvest++;
      say(c[1] + " Colheita guardada no celeiro!");
      if (s.harvest % 10 === 0) {
        s.quests++;
        s.money += 30;
        say("Meta cumprida! +30 moedas");
      }
    } else {
      if (s.money < c[2]) return say("Poucas moedas? O trigo é grátis.");
      s.money -= c[2];
      s.fields[i] = { type: t, start: s.day };
      say(c[0] + " · colha no dia " + (s.day + c[4]));
    }
    return message;
  }
  function advance() {
    s.day++;
    if (s.fed)
      s.pens.forEach((v, i) => {
        if (v) s.extra[i]++;
      });
    s.fed = false;
    if (s.orchard) s.extra[4]++;
    if (s.sprinkler) water();
    let n = s.fields.filter(
      (f) => f && s.day - f.start >= crops[f.type][4],
    ).length;
    return n
      ? n + " prontos! Toque na base da planta para colher."
      : "Dia " + s.day + " · toque na terra para plantar";
  }
  function sell() {
    let n = total();
    if (!n) return "Celeiro vazio. Colha primeiro.";
    s.money += n;
    s.stock.fill(0);
    s.extra.fill(0);
    return "Venda concluída! +" + n + " moedas";
  }
  function expand() {
    if (s.land >= 16) return;
    if (s.money < price()) return "Faltam " + (price() - s.money) + " moedas";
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
    prices,
    purchase,
  };
}
