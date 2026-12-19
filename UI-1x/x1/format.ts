import { formatDate, t } from "@app/i18n";

/** "Played today", "Played 3 days ago", or the date, from a Unix time. */
export function whenPlayed(seconds: number): string {
  if (!seconds) return "";
  const then = new Date(seconds * 1000);
  const days = Math.floor((Date.now() - then.getTime()) / 86_400_000);
  if (days <= 0) return t("played.today");
  if (days === 1) return t("played.yesterday");
  if (days < 7) return t("played.daysAgo", { days });
  return t("played.on", { date: formatDate(then, { month: "long", day: "numeric", year: "numeric" }) });
}
