"use client";
import type { CSSProperties } from "react";
import { t } from "@/i18n";
import { wordWidth } from "@/lib/bio/stickers";
import { useLocale } from "@/use-locale";

/** Stands where the name goes, wherever a language puts it. */
const HERE = "\u0001";

/** The headline of the page. The name in it is a field, and the same name stands on the phone. */
export function Title({ name, onName }: { name: string; onName: (name: string) => void }) {
  useLocale();
  const [before, after = ""] = t("The link in the bio of {name}", { name: HERE }).split(HERE);
  const empty = t("somebody new");
  // The fat face is a little narrower than the average the estimate was made for.
  const fit = { "--em": Math.max(3, wordWidth(name || empty) * 0.92 + 0.12).toFixed(2) } as CSSProperties;
  return (
    <h1 className="title" translate="no">
      {before.trim() ? <span>{before} </span> : null}
      <span className="title-name" style={fit}>
        <span aria-hidden="true">{name || empty}</span>
        <input
          type="text"
          value={name}
          maxLength={60}
          placeholder={empty}
          aria-label={t("Name on the page")}
          autoComplete="off"
          spellCheck={false}
          onFocus={(event) => event.target.select()}
          onChange={(event) => onName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
      </span>
      {after.trim() ? <span> {after}</span> : null}
    </h1>
  );
}
