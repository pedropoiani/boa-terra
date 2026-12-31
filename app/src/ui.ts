import type { FarmState, Lookup, Purchase, Target } from "./types";
import {
  appleLimit,
  cost,
  crops,
  dayLength,
  order,
  effort,
  fishDays,
  goods,
  lakes,
  nightfall,
  restTime,
  rush,
  snacks,
  species,
  upgrades,
} from "./catalog";
import {
  daytime,
  level,
  maxEnergy,
  missions,
  packPrice,
  products,
  restIn,
  span,
} from "./economy";
import { rains, skies, weather } from "./weather";
import { production, grown, left, sow, vacant } from "./farm";
import { sowing } from "./sowing";
import { hud } from "./hud";
const tabs = [
  ["🐔", "Cuidados", "Alimente os animais e cuide da lavoura."],
  ["🐟", "Lago", "Alimente os peixes por 2 dias e depois pesque."],
  ["🛒", "Loja", "Terrenos, sementes, animais, melhorias e trevos."],
  ["🪙", "Mercado", "Reserve trigo para os animais e os peixes."],
  [
    "🎁",
    "Missões",
    "Cada nível rende 10 moedas. A cada 5, também 5 sementes de morango e 1 trevo.",
  ],
];
interface Card {
  icon: string;
  title: string;
  detail: string;
  // Progresso de 0 a 1
  bar?: number;
  done?: boolean;
}
export function interfaceFor(
  s: FarmState,
  game: ReturnType<typeof import("./farm").createFarm>,
  $: Lookup,
  sync: () => boolean,
  plotAt: (p: { clientX: number; clientY: number }) => number | undefined,
) {
  let selected = 0,
    tab = 0,
    sleeping = false,
    warned = false,
    // Atualiza a janela do terreno enquanto ela está aberta.
    refresh: (() => void) | undefined;
  const tiredText = "Sem energia. Volta 1 ⚡ a cada " + span(restTime) + ". Comer ou dormir recupera mais.";
  const { price, total } = game;
  const paint = hud(s, $);
  const panel = $("panel") as HTMLDialogElement;
  // Não reescreve texto igual, para o leitor de tela não repetir a cada segundo.
  const put = (id: string, text: string) => {
    if ($(id).textContent !== text) $(id).textContent = text;
  };
  const say = (t: string) => ($("hint").textContent = t);
  const plotMenu = $("plotMenu") as HTMLDialogElement;
  const confirmPlot = $("confirmPlot") as HTMLButtonElement;
  const rushPlot = $("rushPlot") as HTMLButtonElement;
  $("cancelPlot").onclick = () => plotMenu.close();
  plotMenu.onclick = e => {
    if (e.target === plotMenu) plotMenu.close();
  };

  function choosePlot(index: number) {
    planting(false);
    const locked = (s.plotOrder ?? order).indexOf(index) >= s.land;
    rushPlot.hidden = true;
    refresh = undefined;
    const choices = $("varieties");
    choices.replaceChildren();
    const balance = () => ($("plotBalance").textContent = "Terreno " + (index + 1) + " · 🪙 " + s.money + " · ⚡ " + s.energy);
    balance();
    if (!plotMenu.open) plotMenu.showModal();
    if (locked) {
      $("plotTitle").textContent = "Comprar mais um terreno?";
      const amount = price();
      confirmPlot.disabled = s.money < amount;
      $("plotDetail").textContent = confirmPlot.disabled
        ? "Faltam " + (amount - s.money) + " moedas para comprar este terreno."
        : "Este terreno ficará pronto para plantar. Saldo após a compra: " + (s.money - amount) + " moedas.";
      confirmPlot.textContent = "Comprar terreno · 🪙 " + amount;
      confirmPlot.onclick = () => {
        run(() => game.expand(index));
        if (s.plotOrder?.[s.land - 1] === index) choosePlot(index);
      };
      return;
    }
    $("plotTitle").textContent = "O que plantar?";
    let seed = selected;
    function preview(i: number) {
      seed = i;
      const [name, icon, cost, sale] = crops[i];
      const short = !s.seeds[i] && s.money < cost;
      confirmPlot.disabled = short || s.energy < effort.plot;
      confirmPlot.textContent = "Plantar " + icon + " " + name;
      put("plotDetail", s.energy < effort.plot
        ? tiredText
        : short ? "Faltam " + (cost - s.money) + " moedas. O trigo é grátis."
        : "Colheita em " + span(left(sow(s, i))) + " · Venda por 🪙 " + sale + " · Custo ⚡ " + effort.plot);
      Array.from(choices.children).forEach((el, j) =>
        el.setAttribute("aria-pressed", String(i === j)));
    }
    crops.forEach(([name, icon, cost, , time], i) => {
      const button = document.createElement("button");
      const info = document.createElement("small");
      info.textContent = (s.seeds[i] ? "Estoque ×" + s.seeds[i] : cost ? "🪙 " + cost : "Grátis")
        + " · " + span(time * 1000);
      button.append(icon + " " + name, info);
      button.onclick = () => preview(i);
      choices.append(button);
    });
    preview(seed);
    refresh = () => {
      balance();
      preview(seed);
    };
    confirmPlot.onclick = () => {
      choose(seed);
      plotMenu.close();
      run(() => game.plot(index, seed));
    };
  }
  // Mostra o que está plantado: quanto cresceu, quando colher e quanto vale.
  function showCrop(index: number) {
    const field = s.fields[index];
    if (!field) return;
    refresh = () => showCrop(index);
    planting(false);
    const [name, icon, , sale] = crops[field.type];
    const growth = grown(field),
      ready = growth === 1,
      wet = s.water === s.day || s.sprinkler,
      need = ready ? effort.plot : effort.water;
    $("plotTitle").textContent = icon + " " + name;
    $("plotBalance").textContent =
      "Terreno " + (index + 1) + " · Dia " + s.day + " · ⚡ " + s.energy;
    const box = document.createElement("div"),
      track = document.createElement("div");
    box.className = "crop";
    track.className = "bar";
    track.style.setProperty("--p", growth * 100 + "%");
    box.append(track);
    for (const [label, value] of [
      ["Crescimento", Math.floor(growth * 100) + "%"],
      [
        "Colheita",
        ready
          ? "✅ Pronta!"
          : "Em " + span(left(field)),
      ],
      [
        "Rega",
        ready
          ? "Não precisa mais"
          : s.water === s.day && rains(s)
            ? "🌧️ A chuva já regou hoje"
            : s.sprinkler
              ? "💦 Irrigação automática"
              : wet
                ? "💧 Lavoura regada hoje"
                : "Ainda não regada hoje",
      ],
      ["Venda", "🪙 " + sale],
      ["No celeiro", "×" + s.stock[field.type]],
    ]) {
      const row = document.createElement("div"),
        strong = document.createElement("b");
      row.className = "row";
      strong.textContent = value;
      row.append(label, strong);
      box.append(row);
    }
    $("varieties").replaceChildren(box);
    const act = ready || !wet,
      tired = act && s.energy < need;
    put("plotDetail", tired
      ? tiredText
      : !ready && !wet
        ? "Regar adianta 25% do crescimento da lavoura."
        : "");
    confirmPlot.disabled = tired;
    confirmPlot.textContent = ready
      ? "Colher · ⚡ " + need
      : wet
        ? "Voltar à fazenda"
        : "💧 Regar a lavoura · ⚡ " + need;
    confirmPlot.onclick = () => {
      if (ready || wet) plotMenu.close();
      if (ready) run(() => game.plot(index, selected));
      else if (!wet) {
        run(game.irrigate);
        showCrop(index);
      }
    };
    rushPlot.hidden = ready;
    rushPlot.disabled = s.clovers < rush.plant;
    rushPlot.textContent =
      "Amadurecer agora · 🍀 " + rush.plant + " de " + s.clovers;
    rushPlot.onclick = () => {
      run(() => game.hurry(index));
      showCrop(index);
    };
    if (!plotMenu.open) plotMenu.showModal();
  }
  function open(i: number) {
    tab = i;
    $("notice").textContent = "";
    menu();
    // Os cartões só entram animados ao trocar de aba, não a cada compra.
    $("tools").classList.remove("enter");
    void $("tools").offsetWidth;
    $("tools").classList.add("enter");
    if (!panel.open) panel.showModal();
    $("tools").scrollTop = 0;
  }
  $("closePanel").onclick = () => panel.close();
  // Tocar fora do painel fecha.
  panel.onclick = (e) => {
    if (e.target === panel) panel.close();
  };
  function tabButtons(parent: HTMLElement) {
    return tabs.map(([icon, name], i) => {
      const btn = document.createElement("button"),
        img = document.createElement("i");
      img.textContent = icon;
      btn.append(img, name);
      btn.onclick = () => open(i);
      parent.append(btn);
      return btn;
    });
  }
  const heads = tabButtons($("tabs"));
  $("hunger").onclick = () => open(0);
  $("menu").onclick = () => open(0);
  $("shop").onclick = () => open(2);
  $("sell").onclick = () => open(3);
  function planting(show: boolean) {
    $("planting").hidden = !show;
    $("seeds").classList.toggle("enter", show);
    $("plant").setAttribute("aria-expanded", String(show));
  }
  function choose(seed: number) {
    selected = seed;
    $("plant").querySelector("i")!.textContent = crops[seed][1];
  }
  $("plant").onclick = () => {
    const show = $("planting").hidden;
    planting(show);
    if (show) say("Arraste a semente até a terra e passe pelos terrenos");
  };
  sowing($, {
    plotAt: (p) => {
      const i = sleeping ? undefined : plotAt(p);
      return i !== undefined && vacant(s, i) ? i : undefined;
    },
    choose: (seed) => {
      choose(seed);
      update();
    },
    plant: (index, seed) => {
      run(() => game.plot(index, seed));
      return !vacant(s, index);
    },
    done: (seed, planted) => {
      const [name, icon] = crops[seed];
      if (!planted) say("Arraste até um terreno vazio para plantar");
      else if (planted > 1)
        say(icon + " " + name + " em " + planted + " terrenos!");
    },
  });
  $("build").addEventListener("click", () => planting(false));

  function heading(text: string) {
    const el = document.createElement("h3");
    el.textContent = text;
    $("tools").append(el);
  }
  function card({ icon, title, detail, bar, done }: Card) {
    const el = document.createElement("div"),
      img = document.createElement("i"),
      text = document.createElement("div"),
      sub = document.createElement("small"),
      actions = document.createElement("span");
    el.className = done ? "card done" : "card";
    el.style.setProperty("--i", String(Math.min(8, $("tools").children.length)));
    img.textContent = icon;
    sub.textContent = detail;
    text.append(title, sub);
    if (bar != null) {
      const track = document.createElement("div");
      track.className = "bar";
      track.style.setProperty("--p", Math.min(1, bar) * 100 + "%");
      text.append(track);
    }
    el.append(img, text, actions);
    $("tools").append(el);
    return (name: string, fn: () => string | undefined, disabled = false) => {
      const btn = document.createElement("button");
      btn.textContent = name;
      btn.disabled = disabled;
      btn.onclick = () => {
        const scroll = $("tools").scrollTop;
        const msg = fn();
        update();
        $("notice").textContent = msg ?? "";
        $("tools").scrollTop = scroll;
      };
      actions.append(btn);
    };
  }
  // Compra: mostra o preço e só libera com saldo.
  function sale(
    info: Card,
    amount: number,
    fn: () => string | undefined,
    owned = false,
  ) {
    card({ ...info, done: owned })(
      owned ? "✓ Seu" : "🪙 " + amount,
      fn,
      owned || s.money < amount,
    );
  }

  // O tempo de descanso muda a cada segundo, sem recriar o cartão.
  function resting() {
    const el = document.getElementById("rest");
    if (!el) return;
    const max = maxEnergy(s),
      wait = restIn(s, max);
    el.querySelector("small")!.textContent =
      s.energy +
      " de " +
      max +
      (wait
        ? " · cheia em " + span(wait) + ". Dormir à noite enche tudo."
        : " · cheia!");
    el.querySelector<HTMLElement>(".bar")!.style.setProperty(
      "--p",
      (s.energy / max) * 100 + "%",
    );
  }
  function care() {
    const [name, icon, effect] = skies[weather(s)],
      [soon, soonIcon] = skies[weather({ ...s, day: s.day + 1 })];
    card({
      icon,
      title: "Hoje: " + name.toLowerCase(),
      detail: effect + " Amanhã: " + soonIcon + " " + soon.toLowerCase() + ".",
    });
    if (s.pens[1]) {
      card({
        icon: "🐄",
        title: s.fed ? "Vaca alimentada" : "Vaca com fome",
        detail: (s.fed
          ? "Ao amanhecer: " + production(s, 1) + " 🥛"
          : "Escolha uma refeição para todos. Milho rende +1 🥛.") +
          " · Estoque: " + s.extra[1] + " 🥛",
      });
    }
    if (s.fed) {
      card({ icon: "✅", title: "Animais alimentados", done: true,
        detail: "Amanhã: " + s.pens.map((owned, i) =>
          owned ? production(s, i) + " " + goods[i] : "").filter(Boolean).join(" · ") });
    } else {
      for (const food of s.pens[1] ? [0, 2] : [0]) {
        const [name, icon] = crops[food];
        card({
          icon, title: name + " ×" + s.stock[food],
          detail: !s.stock[food] ? "Plante e colha " + name.toLowerCase() + " primeiro."
            : "1 para todos · ⚡1 · +5 XP" +
              (s.pens[1] ? " · " + (s.penLevels[1] + Number(food === 2)) + " 🥛" : ""),
        })("Alimentar", () => game.feed(food), !s.stock[food] || s.energy < effort.feed);
      }
    }
    const wet = s.water === s.day || s.sprinkler;
    card({
      icon: "💧",
      title: "Lavoura",
      detail: rains(s) && s.water === s.day
        ? "A chuva já regou tudo hoje"
        : s.sprinkler
        ? "Irrigação ligada: tudo nasce 25% adiantado"
        : "Adianta 25% do crescimento · ⚡" + effort.water,
      done: wet,
    })(
      wet ? "✓ Feito" : "Regar",
      game.irrigate,
      wet || !s.fields.some(Boolean) || s.energy < effort.water,
    );
    if (s.orchard)
      card({
        icon: "🍎",
        title: "Macieira",
        detail:
          s.apples + " de " + appleLimit + " maçãs maduras · ⚡" + effort.pick,
        bar: s.apples / appleLimit,
      })("Colher", game.pick, !s.apples || s.energy < effort.pick);
    card({
      icon: "🌾",
      title: "Trigo no celeiro: " + s.stock[0],
      detail: "Alimenta animais e peixes. O plantio é grátis.",
    });
    const full = s.energy >= maxEnergy(s);
    heading("Energia");
    card({ icon: "⚡", title: "Descanso", detail: "", bar: 0 });
    $("tools").lastElementChild!.id = "rest";
    resting();
    const food = snacks.filter(({ item }) => s.extra[item]);
    for (const { item, energy } of food) {
      const { name, icon, price } = products[crops.length + item];
      card({
        icon,
        title: name + " ×" + s.extra[item],
        detail: "+" + energy + " ⚡ · no mercado vale 🪙 " + price,
      })("Comer", () => game.eat(item), full);
    }
    if (!food.length)
      card({
        icon: "🧺",
        title: "Nada para comer",
        detail: "Ovo, leite, maçã e peixe recuperam energia.",
      });
  }
  function water() {
    const now = lakes[s.lake - 1],
      next = lakes[s.lake],
      ready = s.fishGrowth >= fishDays;
    card({
      icon: "🐟",
      title: ready ? "Cardume pronto!" : "Cardume crescendo",
      detail: ready
        ? "Rende " + now.fish + " peixes · ⚡" + effort.fish + " · +10 XP"
        : s.fishGrowth + " de " + fishDays + " dias alimentados · 1 dia dura " + span(dayLength),
      bar: s.fishGrowth / fishDays,
    })("Pescar", game.fish, !ready || s.energy < effort.fish);
    if (!ready)
      card({
        icon: "🍀",
        title: "Apressar o cardume",
        detail: "Fica pronto para a pesca agora mesmo",
      })(
        "🍀 " + rush.fish,
        () => game.hurry("fish"),
        s.clovers < rush.fish,
      );
    card({
      icon: "🌾",
      title: "Alimentar os peixes",
      detail: ready
        ? "Pesque antes de alimentar o próximo cardume"
        : s.fishFed
          ? "Já comeram. Eles crescem durante a noite."
          : now.food +
            " trigo (você tem " +
            s.stock[0] +
            ") · ⚡" +
            effort.feed,
      done: s.fishFed,
    })(
      s.fishFed ? "✓ Feito" : "Alimentar",
      game.feedFish,
      ready || s.fishFed || s.stock[0] < now.food || s.energy < effort.feed,
    );
    if (next)
      sale(
        {
          icon: "🏞️",
          title: "Aumentar para " + next.name.toLowerCase(),
          detail:
            "De " +
            now.fish +
            " para " +
            next.fish +
            " peixes · come " +
            next.food +
            " trigo",
        },
        next.price,
        game.enlarge,
      );
    else
      card({
        icon: "🏞️",
        title: now.name,
        detail: "Tamanho máximo · " + now.fish + " peixes por pesca",
        done: true,
      });
    card({
      icon: "🧺",
      title: "Peixes no celeiro: " + s.extra[5],
      detail: products[crops.length + 5].price + " moedas cada",
    })(
      "Vender",
      () => {
        open(3);
        return "";
      },
      !s.extra[5],
    );
  }
  function shop() {
    heading("Terreno");
    sale(
      {
        icon: "🟫",
        title: s.land < order.length ? "Novo terreno" : "Todos os terrenos",
        detail: s.land + " de " + order.length + " liberados",
        bar: s.land / order.length,
      },
      price(),
      game.expand,
      s.land >= order.length,
    );
    heading("Sementes · leve 5, pague 4");
    crops.forEach(([name, icon], i) => {
      if (!i) return;
      const locked = level(s) < i;
      card({
        icon,
        title: name + " ×5",
        detail: locked
          ? "Disponível no nível " + i
          : s.seeds[i] + " sementes guardadas",
      })(
        locked ? "🔒 Nível " + i : "🪙 " + packPrice(i),
        () => game.pack(i),
        locked || s.money < packPrice(i),
      );
    });
    const offer = (
      icon: string,
      title: string,
      detail: string,
      p: number,
      id: Purchase,
    ) =>
      sale(
        { icon, title, detail },
        p,
        () => game.purchase(id),
        typeof id === "number" ? s.pens[id] : s[id],
      );
    heading("Animais");
    species.forEach((v, i) => {
      if (s.pens[i]) {
        const current = s.penLevels[i], price = upgrades[current - 1];
        sale({
          icon: goods[i], title: v + " · Nível " + current,
          detail: current + " por dia alimentado" +
            (price ? " · Melhorar para " + (current + 1) : " · Máximo"),
        }, price, () => game.upgrade(i), !price);
        return;
      }
      offer(
        goods[i],
        v,
        products[crops.length + i].name + " · 1 por dia alimentado",
        cost[i],
        i,
      );
    });
    heading("Melhorias");
    offer(
      "🍎",
      "Macieira",
      "1 maçã por dia · acumula até " + appleLimit,
      game.prices.orchard,
      "orchard",
    );
    offer(
      "💦",
      "Irrigação",
      "Tudo que você plantar nasce 25% adiantado",
      game.prices.sprinkler,
      "sprinkler",
    );
    heading("Trevos · você tem " + s.clovers);
    const growing = s.fields.filter(
      (f) => f && left(f),
    ).length;
    card({
      icon: "🌱",
      title: "Amadurecer a lavoura",
      detail: growing
        ? growing + (growing > 1 ? " plantas ficam prontas" : " planta fica pronta") + " agora"
        : "Nenhuma planta crescendo",
    })(
      "🍀 " + rush.fields,
      () => game.hurry("fields"),
      !growing || s.clovers < rush.fields,
    );
    const rested = s.energy >= maxEnergy(s);
    card({
      icon: "☕",
      title: "Café reforçado",
      detail: rested
        ? "Sua energia já está cheia"
        : "Energia cheia na hora, sem esperar",
    })(
      "🍀 " + rush.energy,
      () => game.hurry("energy"),
      rested || s.clovers < rush.energy,
    );
    card({
      icon: "🍀",
      title: "Como conseguir trevos",
      detail:
        "1 por missão, 1 a cada 5 níveis e, com sorte, 1 escondido na colheita.",
    });
  }
  function market() {
    const stock = [...s.stock, ...s.extra];
    if (!total()) {
      card({
        icon: "🧺",
        title: "Celeiro vazio",
        detail: "Colha, pesque ou alimente os animais para ter o que vender.",
      });
      return;
    }
    card({
      icon: "🏠",
      title: "Celeiro inteiro",
      detail: stock.reduce((a, b) => a + b, 0) + " produtos",
    })("Tudo · 🪙 " + total(), game.sell);
    products.forEach(({ name, icon, price }, i) => {
      const n = stock[i];
      if (!n) return;
      const add = card({
        icon,
        title: name + " ×" + n,
        detail: price + " moedas cada",
      });
      add("1", () => game.sale(i, 1));
      if (n > 1) add("Todos · " + n * price, () => game.sale(i, n));
    });
  }
  function goals() {
    card({
      icon: "⭐",
      title: "Nível " + level(s) + " · " + (s.xp % 50) + "/50 XP",
      detail: "Colher e pescar +10 XP · Alimentar animais +5 XP",
      bar: (s.xp % 50) / 50,
    });
    const next = level(s) + 1;
    card({
      icon: "🏅",
      title: "Próximo nível · " + next,
      detail:
        "Faltam " +
        (50 - (s.xp % 50)) +
        " XP · +10 moedas" +
        (next <= 11 ? ", +2 de energia" : "") +
        (next === 2
          ? " e pacote de milho na loja"
          : next === 3
            ? " e pacote de morango na loja"
            : next % 5 === 0
              ? ", 5 sementes de morango e 1 trevo 🍀"
              : ""),
    });
    card({
      icon: "🔁",
      title: "Meta recorrente · " + (s.harvest % 10) + "/10",
      detail: "A cada 10 colheitas você ganha 30 moedas.",
      bar: (s.harvest % 10) / 10,
    });
    const open = [...missions].sort(
      (a, b) =>
        Number(s.claimed.includes(a.id)) - Number(s.claimed.includes(b.id)),
    );
    for (const m of open) {
      const done = s.claimed.includes(m.id),
        n = Math.min(m.target, s[m.key]);
      card({
        icon: done ? "✅" : n < m.target ? "🎯" : "🎁",
        title: m.title,
        detail: n + "/" + m.target + " · +" + m.coins + " moedas · +15 XP · +1 🍀",
        bar: n / m.target,
        done,
      })(
        done ? "Recebido" : "Resgatar",
        () => game.claim(m.id),
        done || n < m.target,
      );
    }
  }
  function menu() {
    const [icon, name, detail] = tabs[tab];
    $("title").textContent = icon + " " + name;
    $("stock").textContent = detail;
    heads.forEach((el, i) =>
      el.setAttribute("aria-pressed", String(i === tab)),
    );
    $("tools").replaceChildren();
    [care, water, shop, market, goals][tab]();
  }

  // Nível, relógio, energia e avisos. Roda a cada segundo, sem recriar botões.
  function status() {
    const ready = paint();
    resting();
    $("next").classList.toggle("ready", daytime(s) >= nightfall);
    // Bolinha nos menus em que há algo pronto para fazer agora.
    const fishing =
      s.fishGrowth >= fishDays
        ? s.energy >= effort.fish
        : !s.fishFed &&
          s.stock[0] >= lakes[s.lake - 1].food &&
          s.energy >= effort.feed;
    const alerts = [
      (!s.fed && (s.stock[0] > 0 || (s.pens[1] && s.stock[2] > 0)) && s.energy >= effort.feed) ||
        (s.apples > 0 && s.energy >= effort.pick),
      fishing,
      false,
      false,
      ready > 0,
    ];
    heads.forEach((el, i) => el.classList.toggle("alert", alerts[i]));
    // O lago é uma aba de Cuidados, então o aviso dele aparece no mesmo botão.
    $("menu").classList.toggle("alert", alerts[0] || alerts[1]);
  }
  // Redesenha a fazenda e salva.
  function store() {
    look = scenery();
    const ok = sync();
    $("saved").textContent = ok ? "✓ Salvo" : "Só nesta sessão";
    if (!ok && !warned) {
      warned = true;
      say("Não foi possível salvar. Guarde uma cópia no menu ☰.");
    }
  }
  // O que muda sozinho com o tempo: o desenho das plantas e os botões do painel.
  const scenery = () =>
    s.day + ":" + s.fields.map((f) => (f ? Math.floor(grown(f) * 4) : "-"));
  const options = () =>
    [scenery(), Math.min(2, s.energy), s.energy >= maxEnergy(s)].join();
  let look = "",
    offered = "";
  function refreshPanel() {
    offered = options();
    if (!panel.open) return;
    const scroll = $("tools").scrollTop;
    $("tools").classList.remove("enter");
    menu();
    $("tools").scrollTop = scroll;
  }
  const ripe = () => s.fields.filter((f) => f && !left(f)).length;
  let ripeBefore = 0;
  function update() {
    status();
    $("hunger").innerText = "Fome!\n🌾 " + s.stock[0] + " · 🌽 " + s.stock[2];
    ripeBefore = ripe();
    $("sell").title = "Mercado · " + total() + " moedas em estoque";
    $("buy").textContent =
      s.land < order.length ? "+ Terreno · 🪙 " + price() : order.length + " terrenos";
    ($("buy") as HTMLButtonElement).disabled =
      s.land === order.length || s.money < price();
    // Os botões só entram animados ao abrir a bandeja, não a cada plantio.
    $("seeds").classList.remove("enter");
    $("seeds").replaceChildren(
      ...crops.map(([name, icon, cost, , time], i) => {
        const btn = document.createElement("button"),
          img = document.createElement("i"),
          sub = document.createElement("small");
        img.textContent = icon;
        sub.textContent =
          (s.seeds[i] ? "×" + s.seeds[i] : cost ? "🪙 " + cost : "Grátis") +
          " · " +
          span(time * 1000);
        btn.append(img, name, sub);
        btn.setAttribute("aria-pressed", String(i === selected));
        btn.onclick = () => {
          choose(i);
          planting(false);
          say("Toque na terra para plantar " + name.toLowerCase());
          update();
        };
        return btn;
      }),
    );
    $("info").textContent =
      crops[selected][0] +
      " vende por " +
      crops[selected][3] +
      " · " +
      s.stock[selected] +
      " no celeiro";
    store();
    refreshPanel();
  }
  function run(fn: () => string | undefined) {
    const message = fn();
    if (message) say(message);
    update();
  }
  $("clock").onclick = () =>
    say(
      "1 dia dura " +
        span(dayLength) +
        ". Amanhece em " +
        span((1 - daytime(s)) * dayLength) +
        ".",
    );
  $("goal").onclick = () => open(4);
  $("energy").onclick = () => {
    open(0);
    // A seção da energia é a última dos cuidados.
    $("tools").scrollTop = $("tools").scrollHeight;
  };
  $("luck").onclick = () => {
    open(2);
    // A seção dos trevos é a última da loja.
    $("tools").scrollTop = $("tools").scrollHeight;
  };
  $("buy").onclick = () => run(game.expand);
  // Escurece a tela, vira o dia e salva antes de amanhecer.
  function newDay(turn: () => string | undefined) {
    sleeping = true;
    const veil = $("night");
    veil.firstElementChild!.textContent = "🌙 Boa noite...";
    veil.classList.add("on");
    setTimeout(() => {
      run(turn);
      veil.firstElementChild!.textContent = "🌅 Dia " + s.day + " · " + skies[weather(s)].slice(0, 2).reverse().join(" ");
    }, 500);
    setTimeout(() => {
      veil.classList.remove("on");
      sleeping = false;
    }, 1300);
  }
  $("next").onclick = () => {
    if (sleeping) return;
    if (daytime(s) < nightfall) run(game.sleep);
    else newDay(game.sleep);
  };
  function beat() {
    if (sleeping || document.hidden) return;
    if (daytime(s) >= 1) {
      // Com uma janela ou a construção aberta, o dia vira sem interromper.
      if (panel.open || plotMenu.open || !$("builder").hidden) run(game.tick);
      else return newDay(game.tick);
    } else game.tick();
    status();
    if (scenery() !== look) store();
    if (options() !== offered) refreshPanel();
    if (plotMenu.open) refresh?.();
    const n = ripe();
    if (n > ripeBefore && $("builder").hidden)
      say(n + (n > 1 ? " prontos" : " pronto") + "! Toque na planta para colher.");
    ripeBefore = n;
  }
  setInterval(beat, 1000);
  document.addEventListener("visibilitychange", beat);
  update();
  return (target: Target) => {
    if (sleeping) return;
    if (target === "tree") run(game.pick);
    else if (target === "lake")
      run(s.fishGrowth >= fishDays ? game.fish : game.feedFish);
    else {
      const field = s.fields[target];
      if (!field) choosePlot(target);
      // Pronta, a planta é colhida no toque. Crescendo ou sem energia, abre a ficha.
      else if (
        !left(field) &&
        s.energy >= effort.plot
      )
        run(() => game.plot(target, selected));
      else showCrop(target);
    }
  };
}
