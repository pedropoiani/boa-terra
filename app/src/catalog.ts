// Nome, ícone, custo da semente, preço de venda, dias. Preserve os índices dos itens salvos.
export const crops: [string, string, number, number, number][] = [
  ["Trigo", "🌾", 0, 5, 1],
  ["Cenoura", "🥕", 4, 15, 2],
  ["Milho", "🌽", 8, 28, 3],
  ["Morango", "🍓", 15, 48, 4],
];
export const order = [0, 1, 4, 5, 2, 6, 8, 9, 10, 3, 7, 11, 12, 13, 14, 15];
export const species = ["Galinheiro", "Estábulo", "Chiqueiro", "Aprisco"],
  goods = ["🥚", "🥛", "🐷", "🧶", "🍎", "🐟"],
  values = [6, 16, 21, 26, 10, 18],
  cost = [0, 75, 120, 180];
// Energia gasta em cada tarefa. Vender, comprar e construir não cansam.
export const effort = { plot: 1, water: 2, feed: 1, fish: 2, pick: 1 };
// Trevos, a moeda rara: custo de cada aceleração. O dia não avança com elas.
export const rush = { plant: 1, fish: 1, energy: 2, fields: 3 };
export const appleLimit = 3;
// Dias alimentados até o cardume ficar pronto para a pesca.
export const fishDays = 2;
// price é o custo para chegar àquele tamanho. food é o trigo por refeição.
export const lakes = [
  { name: "Lago pequeno", fish: 2, food: 1, price: 0 },
  { name: "Lago médio", fish: 4, food: 2, price: 150 },
  { name: "Lago grande", fish: 6, food: 3, price: 320 },
];
