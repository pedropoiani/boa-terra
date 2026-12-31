import type { FarmState, Lookup } from "./types";
import { skies, weather } from "./weather";
import { level, maxEnergy, minutes, missions, period, restIn, span } from "./economy";

// Nível, dinheiro e energia desenhados sobre a fazenda, com os efeitos de ganho.
export function hud(s: FarmState, $: Lookup) {
  const panel = $("panel") as HTMLDialogElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let money = s.money,
    clovers = s.clovers,
    shown = s.money,
    rank = level(s),
    frame = 0;
  const firstDay = s.day;
  function pulse(el: HTMLElement, name: string) {
    el.classList.remove(name);
    // Ler a largura reinicia a animação quando os ganhos são seguidos.
    void el.offsetWidth;
    el.classList.add(name);
  }
  function float(parent: HTMLElement, name: string, text: string) {
    const el = document.createElement("span");
    el.className = name;
    el.textContent = text;
    el.setAttribute("aria-hidden", "true");
    parent.append(el);
    setTimeout(() => el.remove(), name === "levelup" ? 1900 : 1000);
  }
  function write() {
    $("coins").textContent = $("purse").textContent = String(Math.round(shown));
  }
  function count() {
    cancelAnimationFrame(frame);
    if (calm.matches) {
      shown = s.money;
      return write();
    }
    const from = shown,
      to = s.money,
      start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 450));
      shown = t < 1 ? from + (to - from) * (1 - (1 - t) ** 3) : to;
      write();
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }
  write();
  return () => {
    const max = maxEnergy(s),
      xp = s.xp % 50,
      now = level(s),
      ready = missions.filter(
        (m) => !s.claimed.includes(m.id) && s[m.key] >= m.target,
      ).length;
    $("rank").textContent = String(now);
    $("xp").textContent = xp + "/50 XP";
    $("goal").style.setProperty("--xp", xp * 2 + "%");
    $("goal").setAttribute(
      "aria-label",
      `Nível ${now}, ${xp} de 50 XP. ${ready ? ready + " prêmios para resgatar" : "Ver missões"}`,
    );
    $("gift").hidden = !ready;
    $("gift").textContent = "🎁 " + ready;
    const clock = minutes(s),
      time = [clock / 60, clock % 60]
        .map((n) => String(Math.floor(n)).padStart(2, "0"))
        .join(":"),
      // Contar os dias faz os ponteiros andarem sempre para a frente.
      turned = (s.day - firstDay) * 1440 + clock;
    $("hourHand").style.transform = `rotate(${turned / 2}deg)`;
    $("minuteHand").style.transform = `rotate(${turned * 6}deg)`;
    $("time").textContent = time;
    $("period").textContent = period(s);
    $("clock").setAttribute(
      "aria-label",
      `Relógio da fazenda: ${time}, ${period(s)}, dia ${s.day}`,
    );
    $("day").textContent = skies[weather(s)][1] + " Dia " + s.day + " ·";
    $("power").textContent = "⚡ " +
      s.energy +
      "/" +
      max +
      (s.energy < max ? " · +1 em " + span(restIn(s, s.energy + 1)) : "");
    $("charge").style.width = (s.energy / max) * 100 + "%";
    $("energy").setAttribute(
      "aria-label",
      `Energia: ${s.energy} de ${max}. Ver como recuperar`,
    );
    $("energy").classList.toggle("low", s.energy <= max * 0.2);
    $("fuel").textContent = "⚡ " + s.energy;
    if (s.money !== money) {
      const gain = s.money - money;
      money = s.money;
      count();
      // Com um painel aberto, o saldo visível é o dele.
      const purse = $(panel.open ? "wallet" : "cash");
      pulse(purse, gain > 0 ? "gain" : "spend");
      float(
        purse,
        gain > 0 ? "delta" : "delta minus",
        (gain > 0 ? "+" : "−") + Math.abs(gain),
      );
    }
    $("clovers").textContent = $("pouch").textContent = String(s.clovers);
    $("luck").setAttribute("aria-label", `Trevos: ${s.clovers}. Ver como usar`);
    if (s.clovers !== clovers) {
      const gain = s.clovers - clovers;
      clovers = s.clovers;
      const purse = $(panel.open ? "luckPurse" : "luck");
      pulse(purse, gain > 0 ? "gain" : "spend");
      float(
        purse,
        gain > 0 ? "delta" : "delta minus",
        (gain > 0 ? "+" : "−") + Math.abs(gain) + " 🍀",
      );
    }
    if (now > rank) {
      pulse($("goal"), "up");
      float(panel.open ? panel : $("hud"), "levelup", "⭐ Nível " + now + "!");
    }
    rank = now;
    return ready;
  };
}
