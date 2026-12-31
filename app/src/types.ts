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
  day: number;
  harvest: number;
  land: number;
  plotOrder?: number[];
  quests: number;
  fields: ({ type: number; start: number } | null)[];
  stock: number[];
  extra: number[];
  pens: boolean[];
  fed: boolean;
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
export type Purchase = number | "orchard" | "sprinkler";
