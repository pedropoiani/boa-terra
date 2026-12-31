import type { Lookup } from "./types";
import { crops } from "./catalog";
interface Point {
  clientX: number;
  clientY: number;
}
interface Actions {
  // Terreno vazio sob o ponto da tela, se houver.
  plotAt: (p: Point) => number | undefined;
  choose: (seed: number) => void;
  // Devolve se plantou. Falta de energia ou de moedas encerra o gesto.
  plant: (index: number, seed: number) => boolean;
  done: (seed: number, planted: number) => void;
}
// Arrastar uma semente da bandeja planta em cada terreno vazio do caminho.
// Um toque sem arrastar continua apenas escolhendo a semente.
export function sowing($: Lookup, { plotAt, choose, plant, done }: Actions) {
  // A bandeja recria os botões a cada plantio; o contêiner não muda e por isso
  // é ele que acompanha o dedo.
  const seeds = $("seeds"),
    ghost = $("carried");
  let drag:
    | { id: number; seed: number; at: Point; on: boolean; planted: number; stuck: boolean }
    | undefined,
    // O arraste acabou de terminar: o clique que vem depois não é um toque.
    dragged = false;
  function visit(p: Point) {
    if (!drag || drag.stuck) return;
    const tray = $("planting").getBoundingClientRect();
    // No celular deitado a bandeja fica por cima da lavoura.
    if (
      p.clientX >= tray.left &&
      p.clientX <= tray.right &&
      p.clientY >= tray.top &&
      p.clientY <= tray.bottom
    )
      return;
    const index = plotAt(p);
    if (index === undefined) return;
    if (plant(index, drag.seed)) drag.planted++;
    else {
      drag.stuck = true;
      ghost.classList.add("stuck");
    }
  }
  function end(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return;
    const { on, seed, planted, stuck } = drag;
    drag = undefined;
    ghost.hidden = true;
    dragged = on;
    if (on && !stuck) done(seed, planted);
  }
  seeds.addEventListener("pointerdown", (e) => {
    if (drag || e.button) return;
    dragged = false;
    const button = (e.target as Element).closest("button");
    if (!button) return;
    drag = {
      id: e.pointerId,
      seed: [...seeds.children].indexOf(button),
      at: { clientX: e.clientX, clientY: e.clientY },
      on: false,
      planted: 0,
      stuck: false,
    };
  });
  seeds.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const { clientX, clientY } = e,
      from = drag.at,
      dx = clientX - from.clientX,
      dy = clientY - from.clientY,
      far = Math.hypot(dx, dy);
    if (!drag.on) {
      if (far < 7) return;
      drag.on = true;
      seeds.setPointerCapture(e.pointerId);
      choose(drag.seed);
      ghost.textContent = crops[drag.seed][1];
      ghost.classList.remove("stuck");
      ghost.hidden = false;
    }
    ghost.style.translate = clientX + "px " + clientY + "px";
    // Um gesto rápido pula pixels: confere também o caminho entre os pontos.
    const steps = Math.ceil(far / 10);
    for (let i = 1; i <= steps; i++)
      visit({
        clientX: from.clientX + (dx * i) / steps,
        clientY: from.clientY + (dy * i) / steps,
      });
    drag.at = { clientX, clientY };
  });
  seeds.addEventListener("pointerup", end);
  seeds.addEventListener("pointercancel", end);
  seeds.addEventListener("lostpointercapture", (e) => {
    // A captura sai do botão para o contêiner no início do arraste.
    if (e.target === seeds) end(e);
  });
  seeds.addEventListener(
    "click",
    (e) => {
      // detail 0 é o teclado, que sempre escolhe a semente.
      if (dragged && e.detail) e.stopPropagation();
      dragged = false;
    },
    true,
  );
  // Soltar o mouse fora da bandeja antes de o arraste começar.
  addEventListener("pointerup", end);
}
