// Nitidez máxima, quadros entre atualizações da sombra e fração das gotas.
export const levels = [
  { ratio: 2, shadow: 2, rain: 1 },
  { ratio: 1.5, shadow: 3, rain: 0.8 },
  { ratio: 1.15, shadow: 4, rain: 0.6 },
  { ratio: 0.85, shadow: 6, rain: 0.4 },
];
// Mede o intervalo entre quadros e baixa um nível quando o aparelho não
// acompanha. Só desce, para a imagem não ficar oscilando.
export function governor(changed: (level: number) => void) {
  let level = 0,
    sum = 0,
    n = 0,
    warmup = 60;
  return {
    get level() {
      return levels[level];
    },
    frame(ms: number) {
      // Troca de aba ou carregamento, e não lentidão.
      if (ms > 400) {
        sum = n = 0;
        return;
      }
      if (warmup-- > 0) return;
      sum += ms;
      if (++n < 45) return;
      const mean = sum / n;
      sum = n = 0;
      if (mean > 43 && level < levels.length - 1) {
        level++;
        warmup = 15;
        changed(level);
      }
    },
  };
}
