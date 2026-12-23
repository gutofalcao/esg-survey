/** Topo do eixo para `ticks` divisões iguais em números redondos, sem achatar valores pequenos. */
export function niceMax(max: number, ticks = 4): number {
  if (!Number.isFinite(max) || max <= 0) return 1;
  const rough = max / ticks;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map(factor => factor * magnitude).find(candidate => candidate >= rough * (1 - 1e-9)) ?? 10 * magnitude;
  return step * ticks;
}

export function chunk<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}
