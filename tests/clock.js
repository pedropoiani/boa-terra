import { createFarm, tick } from "../app/src/farm.ts";
import { dayLength } from "../app/src/catalog.ts";

// Fazenda com relógio simulado: wait passa o tempo e nextDay vai ao amanhecer.
export function timed(s) {
  let now = s.dawn;
  const wait = (ms) => tick(s, (now += ms));
  return {
    ...createFarm(s, () => now),
    now: () => now,
    wait,
    nextDay: () => wait(s.dawn + dayLength - now),
  };
}
