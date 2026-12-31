import type { FarmState } from "./types";

// Nome, ícone e o que o jogador percebe na fazenda.
export const skies = {
  sun: ["Sol", "☀️", "Céu limpo o dia todo."],
  cloud: ["Nublado", "⛅", "Nuvens passando sobre a fazenda."],
  mist: ["Neblina", "🌫️", "Some ao longo da manhã."],
  rain: ["Chuva", "🌧️", "Rega a lavoura de graça."],
  storm: ["Tempestade", "⛈️", "Rega a lavoura de graça."],
} as const;
export type Sky = keyof typeof skies;
type Place = Pick<FarmState, "farmId" | "day">;

// O tempo depende só da fazenda e do dia: nada a salvar, recarregar não muda o
// resultado e um servidor chega ao mesmo valor. Cada bloco de 5 dias embaralha
// um baralho com ao menos uma chuva, para nunca faltar nem sobrar água.
export function weather({ farmId, day }: Place): Sky {
  if (day < 2) return "sun";
  const block = Math.floor((day - 2) / 5);
  let seed = 2166136261;
  for (const c of farmId + ":" + block)
    seed = Math.imul(seed ^ c.codePointAt(0)!, 16777619);
  const roll = (n: number) => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x6d2b79f5;
    return ((seed ^ (seed >>> 13)) >>> 0) % n;
  };
  const deck: Sky[] = [
    "sun",
    "sun",
    "rain",
    roll(2) ? "cloud" : "mist",
    roll(2) ? "sun" : "storm",
  ];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = roll(i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck[(day - 2) % 5];
}
export const rains = (s: Place) => ["rain", "storm"].includes(weather(s));
