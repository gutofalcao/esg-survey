// Datas sem hora ("AAAA-MM-DD") não podem passar por new Date(): no fuso do Brasil elas voltam um dia.

/** Data de hoje no fuso de quem usa, no formato AAAA-MM-DD. */
export function todayIso(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/** Formata AAAA-MM-DD como DD/MM/AAAA; devolve o texto original quando não é uma data nesse formato. */
export function formatDateOnly(value: string | null | undefined, empty = "—"): string {
  if (!value) return empty;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

/** Um documento vale até o fim do dia do vencimento. */
export function isExpiredOn(expiry: string | null | undefined, today = todayIso()): boolean {
  return !!expiry && expiry.slice(0, 10) < today;
}
