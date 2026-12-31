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
  quests: number;
  fields: ({ type: number; start: number } | null)[];
  stock: number[];
  extra: number[];
  pens: boolean[];
  fed: boolean;
  water: number;
  sprinkler: boolean;
  orchard: boolean;
}
export type Lookup = (id: string) => HTMLElement;
export type Purchase = number | "orchard" | "sprinkler";
