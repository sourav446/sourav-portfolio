/*
 * Work experience, calculated from the start date instead of typed by hand, so it goes up by itself
 * every month. Everything that shows it (hero, About, quick facts, the Experience entry and the AI
 * assistant) reads from here.
 */

/** First day at Aim Window Info Tech. Months count from 0, so 1 = February. */
export const CAREER_START = new Date(2025, 1, 1);
/** How the start date is shown on the page. */
export const CAREER_START_LABEL = "Feb 2025";

/** Whole months worked from CAREER_START until `now` (a month counts once its day is reached). */
export function monthsOfExperience(now: Date = new Date()): number {
  let months =
    (now.getFullYear() - CAREER_START.getFullYear()) * 12 + (now.getMonth() - CAREER_START.getMonth());
  if (now.getDate() < CAREER_START.getDate()) months -= 1; // this month isn't complete yet
  return Math.max(0, months);
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Experience as years and months, e.g. "1 yr 10 mos" (short) or "1 year 10 months" (long).
 * Parts that are zero are left out: "2 yrs", "8 mos".
 */
export function experienceLabel(now: Date = new Date(), style: "short" | "long" = "short"): string {
  const total = monthsOfExperience(now);
  const years = Math.floor(total / 12);
  const months = total % 12;
  const y = style === "short" ? plural(years, "yr", "yrs") : plural(years, "year", "years");
  const m = style === "short" ? plural(months, "mo", "mos") : plural(months, "month", "months");
  if (years === 0) return m;
  if (months === 0) return y;
  return `${y} ${m}`;
}
