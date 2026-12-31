import type { FarmState, Lookup, Purchase } from "./types";
import { species, goods, cost, crops } from "./catalog";
import { level, missions, products, packPrice } from "./economy";
export function interfaceFor(
  s: FarmState,
  game: ReturnType<typeof import("./farm").createFarm>,
  $: Lookup,
  sync: () => boolean,
) {
  let selected = 0;
  $("shop").onclick = () => open(1);
  function planting(show: boolean) {
    $("planting").hidden = !show;
    $("plant").setAttribute("aria-expanded", String(show));
  }
  $("plant").onclick = () => planting($("planting").hidden);
  $("build").addEventListener("click", () => planting(false));
  const { price, total } = game;
  const say = (t: string) => ($("hint").textContent = t);
  const tabs = ["Cuidados", "Loja", "Mercado", "Missões"];
  let tab = 0;
  function open(i: number) {
    tab = i;
    $("notice").textContent = "";
    menu();
    const panel = $("panel") as HTMLDialogElement;
    if (!panel.open) panel.showModal();
    $("tools").scrollTop = 0;
  }
  tabs.forEach((name, i) => {
    const btn = document.createElement("button");
    btn.textContent = name;
    btn.onclick = () => open(i);
    $("tabs").append(btn);
  });
  function menu() {
    $("title").textContent = "🪙 " + s.money + " · Nível " + level(s);
    [...$("tabs").children].forEach((el, i) =>
      el.setAttribute("aria-pressed", String(i === tab)),
    );
    const tools = $("tools");
    tools.replaceChildren();
    function row(label: string, detail: string) {
      const el = document.createElement("div"),
        text = document.createElement("div"),
        sub = document.createElement("small");
      text.textContent = label;
      sub.textContent = detail;
      text.append(sub);
      el.append(text);
      tools.append(el);
      return (name: string, fn: () => string | undefined, disabled = false) => {
        const btn = document.createElement("button");
        btn.textContent = name;
        btn.disabled = disabled;
        btn.onclick = () => {
          const scroll = tools.scrollTop;
          const msg = fn();
          update();
          menu();
          $("notice").textContent = msg ?? "";
          tools.scrollTop = scroll;
        };
        el.append(btn);
      };
    }
    if (tab === 0) {
      $("stock").textContent =
        "Cada criação alimentada rende um produto no dia seguinte.";
      row(
        "🐔 Animais",
        s.fed ? "Já comeram hoje" : "1 trigo para todos · +5 XP",
      )("Alimentar", game.feed, s.fed);
      row(
        "💧 Lavoura",
        s.sprinkler ? "Rega automática" : "Adiante o crescimento em 1 dia",
      )(
        "Regar",
        game.irrigate,
        s.water === s.day || !s.fields.some(Boolean) || s.sprinkler,
      );
      row("🌾 Trigo disponível", s.stock[0] + " no celeiro")("Mercado", () => {
        open(2);
        return "";
      });
    } else if (tab === 1) {
      $("stock").textContent =
        "Leve 5 sementes pelo preço de 4. O plantio usa o estoque primeiro.";
      crops.forEach(([name, icon], i) => {
        if (!i) return;
        const locked = level(s) < i;
        row(icon + " " + name + " ×5", s.seeds[i] + " sementes guardadas")(
          locked ? "Nível " + i : "🪙 " + packPrice(i),
          () => game.pack(i),
          locked,
        );
      });
      function offer(name: string, detail: string, p: number, id: Purchase) {
        const owned = typeof id === "number" ? s.pens[id] : s[id];
        row(name, detail)(
          owned ? "Adquirido" : "🪙 " + p,
          () => game.purchase(id),
          owned,
        );
      }
      species.forEach((v, i) =>
        offer(
          goods[i] + " " + v,
          products[crops.length + i].name + " · 1 por dia",
          cost[i],
          i,
        ),
      );
      offer("🍎 Macieira", "1 maçã por dia", game.prices.orchard, "orchard");
      offer(
        "💦 Irrigação",
        "Rega diária automática",
        game.prices.sprinkler,
        "sprinkler",
      );
    } else if (tab === 2) {
      $("stock").textContent =
        "Venda por produto ou esvazie o celeiro. Reserve trigo para os animais.";
      row("Celeiro", "Total em estoque · 🪙 " + total())(
        "Vender tudo",
        game.sell,
        !total(),
      );
      const stock = [...s.stock, ...s.extra];
      products.forEach(({ name, icon, price }, i) => {
        const n = stock[i];
        const add = row(
          icon + " " + name + " ×" + n,
          price + " moedas por unidade",
        );
        if (n) {
          add("Vender 1", () => game.sale(i, 1));
          if (n > 1) add("Lote · " + n * price, () => game.sale(i, n));
        }
      });
    } else {
      $("stock").textContent =
        "A cada 50 XP, ganhe 10 moedas. A cada 5 níveis, ganhe também 5 sementes de morango.";
      row(
        "⭐ " + (s.xp % 50) + "/50 XP · Nível " + level(s),
        "Colher +10 XP · Alimentar +5 XP",
      );
      const next = level(s) + 1;
      row(
        "Próximo nível · " + next,
        "Faltam " +
          (50 - (s.xp % 50)) +
          " XP · +10 moedas" +
          (next === 2
            ? " e pacote de milho na loja"
            : next === 3
              ? " e pacote de morango na loja"
              : next % 5 === 0
                ? " e 5 sementes de morango"
                : ""),
      );
      for (const m of missions) {
        const done = s.claimed.includes(m.id),
          n = Math.min(m.target, s[m.key]);
        row(
          m.title,
          n + "/" + m.target + " · +" + m.coins + " moedas · +15 XP",
        )(
          done ? "Recebido" : "Resgatar",
          () => game.claim(m.id),
          done || n < m.target,
        );
      }
      row(
        "Meta recorrente · " + (s.harvest % 10) + "/10",
        "A cada 10 colheitas você ganha 30 moedas automaticamente.",
      );
    }
  }
  $("menu").onclick = () => open(0);
  $("goal").onclick = () => open(3);
  $("sell").onclick = () => open(2);
  function update() {
    $("cash").textContent = "🪙 " + s.money;
    $("day").textContent = "Dia " + s.day;
    const ready = missions.filter(
      (m) => !s.claimed.includes(m.id) && s[m.key] >= m.target,
    ).length;
    $("goal").textContent =
      "Nível " +
      level(s) +
      " · " +
      (s.xp % 50) +
      "/50 XP" +
      (ready ? " 🎁 " + ready : "");
    $("goal").style.setProperty("--xp", (s.xp % 50) * 2 + "%");
    $("sell").title = "Mercado · " + total() + " moedas em estoque";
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
          (s.seeds[i] ? "×" + Number(s.seeds[i]) : cost || "Grátis") +
          " · " +
          days +
          "d</small></button>",
      )
      .join("");
    [...$("seeds").children].forEach(
      (el, i) =>
        ((el as HTMLElement).onclick = () => {
          selected = i;
          planting(false);
          $("plant").querySelector("i")!.textContent = crops[i][1];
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

  $("buy").onclick = () => run(game.expand);
  update();
  return (i: number) => run(() => game.plot(i, selected));
}
