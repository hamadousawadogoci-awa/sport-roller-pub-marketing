// Dates calendaires à l'heure d'Abidjan (CLAUDE.md §7 règle 9). Fonctions pures, testables.
import { TIME_ZONE } from "./format";

const isoDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Jour calendaire à Abidjan, au format "AAAA-MM-JJ". */
export function abidjanDay(now: Date = new Date()): string {
  return isoDay.format(now);
}

/** Année en cours à Abidjan (sert aux références DV-2026-0001). */
export function abidjanYear(now: Date = new Date()): number {
  return Number(abidjanDay(now).slice(0, 4));
}

/** Vrai si la chaîne est une date réelle au format "AAAA-MM-JJ" (refuse 2026-02-30). */
export function isIsoDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** "AAAA-MM-JJ" + n années (29 février → 1er mars si besoin). */
export function addYearsToIsoDay(day: string, years: number): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y + years, m - 1, d)).toISOString().slice(0, 10);
}

/** "AAAA-MM-JJ" → Date à minuit UTC (= minuit à Abidjan, UTC+0 toute l'année), pour une colonne DATE. */
export function isoDayToDate(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}
