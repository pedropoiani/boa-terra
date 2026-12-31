import type { FarmState, Lookup, Purchase } from "./types";
import { species, goods, cost, crops } from "./catalog";
export function interfaceFor(
  s: FarmState,
  game: ReturnType<typeof import("./farm").createFarm>,
  $: Lookup,
  sync: () => boolean,
) {
  let selected = 0;
  const { price, total } = game;
  const say = (t: string) => ($("hint").textContent = t);
  function menu() {
    $("stock").textContent =
      "Produção • " + goods.map((v, i) => v + " " + s.extra[i]).join("  ");
    let tools = $("tools");
    tools.replaceChildren();
    function action(name: string, fn: () => string, disabled = false) {
      let el = document.createElement("button");
      el.textContent = name;
      el.style.width = "100%";
      el.disabled = disabled;
      if (disabled) el.style.opacity = "0.55";
      (el as HTMLElement).onclick = () => {
        let msg = fn();
        update();
        menu();
        $("notice").textContent = msg;
      };
      tools.append(el);
    }

    action(
      s.fed ? "Alimentados até amanhã" : "🌾 Alimentar todos • 1 trigo",
      game.feed,
      s.fed,
    );
    action(
      "💧 Regar tudo • +1 dia de crescimento",
      game.irrigate,
      s.water === s.day || !s.fields.some(Boolean) || s.sprinkler,
    );
    function offer(name: string, p: number, id: Purchase) {
      action(name + " • " + p + " moedas", () => game.purchase(id));
    }
    species.forEach((v, i) => {
      if (!s.pens[i]) offer(goods[i] + " " + v, cost[i], i);
    });
    if (!s.orchard) offer("🍎 Macieira", game.prices.orchard, "orchard");
    if (!s.sprinkler)
      offer("💦 Irrigação automática", game.prices.sprinkler, "sprinkler");
  }
  $("menu").onclick = () => {
    menu();
    $("notice").textContent =
      "Cada criação alimentada rende um produto por dia. A macieira produz sozinha. Venda tudo pelo botão principal.";
    ($("panel") as HTMLDialogElement).showModal();
  };
  function update() {
    $("cash").textContent = "🪙 " + s.money;
    $("day").textContent = "Dia " + s.day;
    $("goal").textContent =
      "Nível " +
      (1 + Math.floor(s.harvest / 5)) +
      " · " +
      (s.harvest % 10) +
      "/10 colhidos · bônus 30";
    $("sell").textContent = "Vender · " + total();
    $("buy").textContent =
      s.land < 16 ? "+ Terreno · " + price() : "16 terrenos";
    ($("buy") as HTMLButtonElement).disabled = s.land === 16;
    $("seeds").innerHTML = crops
      .map(
        ([name, icon, cost, value, days], i) =>
          '<button class="' +
          (i === selected ? "on" : "") +
          '"><i>' +
          icon +
          "</i>" +
          name +
          "<small>" +
          (cost || "Grátis") +
          " · " +
          days +
          "d</small></button>",
      )
      .join("");
    [...$("seeds").children].forEach(
      (el, i) =>
        ((el as HTMLElement).onclick = () => {
          selected = i;
          say("Toque na terra para plantar " + crops[i][0].toLowerCase());
          update();
        }),
    );
    $("info").textContent =
      "Venda por unidade: " +
      crops[selected][3] +
      "  ·  Celeiro " +
      s.stock.map((v, i) => crops[i][1] + v).join(" ");

    $("saved").textContent = sync()
      ? "✓ Salvo neste navegador"
      : "Só nesta sessão";
  }
  function run(fn: () => string | undefined) {
    const message = fn();
    if (message) say(message);
    update();
  }
  $("next").onclick = () => run(game.advance);
  $("sell").onclick = () => run(game.sell);
  $("buy").onclick = () => run(game.expand);
  update();
  return (i: number) => run(() => game.plot(i, selected));
}
