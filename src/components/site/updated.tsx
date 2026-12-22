"use client";
import { locale, t } from "@/i18n";
import { useLocale } from "@/use-locale";

/** The day of the last change to a text, written the way the reader's language does it. */
export function Updated({ on }: { on: string }) {
  useLocale();
  const date = new Intl.DateTimeFormat(locale(), { dateStyle: "long", timeZone: "UTC" }).format(new Date(on));
  return <p className="quiet">{t("Last updated: {date}", { date })}</p>;
}
