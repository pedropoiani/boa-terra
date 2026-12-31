export interface FarmState {
  farmId: string;
  revision: number;
  xp: number;
  seeds: number[];
  sold: number;
  meals: number;
  claimed: string[];
  layout: import("./layout").Item[];
  money: number;
  // Trevos, a moeda rara que acelera processos.
  clovers: number;
  day: number;
  // Horário real (ms) do último amanhecer e do último ponto de energia recuperado.
  dawn: number;
  rest: number;
  harvest: number;
  land: number;
  plotOrder?: number[];
  quests: number;
  // start é o horário real (ms) do plantio, adiantado pela rega.
  fields: ({ type: number; start: number } | null)[];
  stock: number[];
  extra: number[];
  pens: boolean[];
  fed: boolean;
  cornFed: boolean;
  penLevels: number[];
  water: number;
  sprinkler: boolean;
  orchard: boolean;
  energy: number;
  apples: number;
  lake: number;
  fishFed: boolean;
  fishGrowth: number;
  fished: number;
}
export type Lookup = (id: string) => HTMLElement;
// Terreno (índice), lago ou macieira tocados no mapa.
export type Target = number | "lake" | "tree";
// O que os trevos aceleram: um terreno (índice), a lavoura, o cardume ou a energia.
export type Rush = number | "fields" | "fish" | "energy";
export type Purchase = number | "orchard" | "sprinkler";
