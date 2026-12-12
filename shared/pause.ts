/**
 * Пауза на абонамент — общи помощни функции (ползват се и от сървъра, и от приложението).
 * Датите са във формат YYYY-MM-DD.
 */

/** Същото правило като в нощната задача: всеки ден / четни / нечетни дати */
export function isVisitDay(visitDays: string, date: string): boolean {
  if (visitDays === "all") return true;
  const day = new Date(date).getUTCDate();
  if (visitDays === "even") return day % 2 === 0;
  if (visitDays === "odd") return day % 2 !== 0;
  return true;
}

export function addDays(date: string, n: number): string {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Брой дни между две дати, включително двете */
export function daysInclusive(from: string, until: string): number {
  const a = new Date(from + "T00:00:00Z").getTime();
  const b = new Date(until + "T00:00:00Z").getTime();
  return Math.round((b - a) / 86400000) + 1;
}

/** Колко посещения ще бъдат пропуснати (= колко кредита ще получи клиентът) */
export function countMissedVisits(visitDays: string, from: string, until: string): number {
  if (!from || !until || until < from) return 0;
  let count = 0;
  for (let d = from; d <= until; d = addDays(d, 1)) {
    if (isVisitDay(visitDays, d)) count++;
  }
  return count;
}

export const MAX_PAUSE_DAYS = 30;