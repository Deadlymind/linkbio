"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";

// Keep each sentence translatable as a whole, including the position of the
// highlighted phrase and the filename. Text is always rendered through React.
export function Intro() {
  useLocale();
  const [lead, end] = t("Your link-in-bio page in {file}.").split("{file}");
  const [before, after] = t("Build your page in the browser, download it as a single {file} file and host it anywhere. No subscription or tracking. You decide when to publish it or take it down.").split("{file}");
  return (
    <>
      <h1 className="mt-5 text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-6xl" data-user-content="">
        {lead}<span className="text-brand">{t("one file you own")}</span>{end}
      </h1>
      <p className="mt-5 max-w-xl text-lg text-pretty text-muted-foreground" data-user-content="">
        {before}<code dir="ltr" className="rounded bg-muted px-1.5 py-0.5 text-[0.9em]">index.html</code>{after}
      </p>
    </>
  );
}
