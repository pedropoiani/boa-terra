// Nome, ícone, custo da semente, preço de venda, segundos para crescer.
// Quanto mais elaborada a planta, mais demora. Preserve os índices dos itens salvos.
export const crops: [string, string, number, number, number][] = [
  ["Trigo", "🌾", 0, 5, 30],
  ["Cenoura", "🥕", 4, 15, 60],
  ["Milho", "🌽", 8, 28, 120],
  ["Morango", "🍓", 15, 48, 240],
  ["Tomate", "🍅", 24, 75, 360],
  ["Berinjela", "🍆", 36, 110, 480],
  ["Brócolis", "🥦", 52, 165, 720],
  ["Abóbora", "🎃", 75, 240, 960],
];
export const order = [0, 1, 4, 5, 2, 6, 8, 9, 10, 3, 7, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24];
export const upgrades = [150, 350];
export const species = ["Galinheiro", "Estábulo", "Chiqueiro", "Aprisco"],
  goods = ["🥚", "🥛", "🐷", "🧶", "🍎", "🐟"],
  values = [6, 16, 21, 26, 10, 18],
  cost = [0, 75, 120, 180];
// Energia gasta em cada tarefa. Vender, comprar e construir não cansam.
export const effort = { plot: 1, water: 2, feed: 1, fish: 2, pick: 1 };
// Comida do celeiro que recupera energia: posição em extra e pontos.
export const snacks = [
  { item: 0, energy: 2 },
  { item: 4, energy: 3 },
  { item: 1, energy: 5 },
  { item: 5, energy: 6 },
];
// Tempo real, em milissegundos: um dia da fazenda e cada ponto de energia.
export const dayLength = 6 * 60_000;
export const restTime = 10_000;
// Parte do dia em que anoitece e já se pode dormir (19h no relógio).
export const nightfall = 0.85;
// Quanto do crescimento a terra regada adianta.
export const waterBoost = 0.25;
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
