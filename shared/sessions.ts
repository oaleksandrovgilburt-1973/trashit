/**
 * Вълни за посещение на стандартни/рециклиращи заявки.
 * Подадена:            Посещение:
 *   20:00 – 07:59  →   сутрин 08:00 – 10:00 (Сутрин 1)
 *   08:00 – 09:59  →   сутрин 10:00 – 12:00 (Сутрин 2)
 *   10:00 – 17:59  →   вечер  18:00 – 20:00 (Вечер 1)
 *   18:00 – 19:59  →   вечер  20:00 – 22:00 (Вечер 2)
 * Часът винаги се смята по София, независимо къде работи кодът.
 */
export type VisitWave = {
  session: "morning" | "evening";
  wave: 1 | 2;
  start: string;
  end: string;
  /** 0 = същия ден, 1 = на следващия ден */
  dayOffset: 0 | 1;
};

function sofiaHour(d: Date): number {
  const h = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Europe/Sofia" }).format(d);
  return parseInt(h, 10) % 24;
}

function sofiaDateKey(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Europe/Sofia" }).format(d);
}

export function getVisitWave(createdAt: Date | string | number): VisitWave {
  const h = sofiaHour(new Date(createdAt));
  if (h >= 20) return { session: "morning", wave: 1, start: "08:00", end: "10:00", dayOffset: 1 };
  if (h < 8)   return { session: "morning", wave: 1, start: "08:00", end: "10:00", dayOffset: 0 };
  if (h < 10)  return { session: "morning", wave: 2, start: "10:00", end: "12:00", dayOffset: 0 };
  if (h < 18)  return { session: "evening", wave: 1, start: "18:00", end: "20:00", dayOffset: 0 };
  return { session: "evening", wave: 2, start: "20:00", end: "22:00", dayOffset: 0 };
}

/** Пълен текст: "днес между 18:00 и 20:00" / "утре между 08:00 и 10:00" / "15.12 между ..." */
export function getVisitWindowText(createdAt: Date | string | number, isBg: boolean): string {
  const created = new Date(createdAt);
  const w = getVisitWave(created);
  const visitKey = sofiaDateKey(new Date(created.getTime() + w.dayOffset * 24 * 60 * 60 * 1000));
  const now = new Date();
  const todayKey = sofiaDateKey(now);
  const tomorrowKey = sofiaDateKey(new Date(now.getTime() + 24 * 60 * 60 * 1000));
  let day: string;
  if (visitKey === todayKey) day = isBg ? "днес" : "today";
  else if (visitKey === tomorrowKey) day = isBg ? "утре" : "tomorrow";
  else { const [, m, dd] = visitKey.split("-"); day = `${dd}.${m}`; }
  return isBg ? `${day} между ${w.start} и ${w.end}` : `${day} between ${w.start} and ${w.end}`;
}

/** Кратък етикет за работник/админ: "🌙 Вечер 2 · 20–22" */
export function getVisitWaveLabel(createdAt: Date | string | number, isBg: boolean): string {
  const w = getVisitWave(createdAt);
  const icon = w.session === "evening" ? "🌙" : "☀️";
  const name = w.session === "evening" ? (isBg ? "Вечер" : "Evening") : (isBg ? "Сутрин" : "Morning");
  return `${icon} ${name} ${w.wave} · ${w.start.slice(0, 2)}–${w.end.slice(0, 2)}`;
}