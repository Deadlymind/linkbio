"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { type CSSProperties, type PointerEvent as Pointed, type ReactNode, useDeferredValue, useId, useMemo, useRef, useState } from "react";
import { t } from "@/i18n";
import { renderMini } from "@/components/page/frame";
import { Mini } from "@/components/page/mini";
import { groundOf } from "@/components/page/outfit";
import type { Addresses } from "@/components/page/urls";
import { EXAMPLES } from "@/lib/bio/examples";
import { THEMES, wear } from "@/lib/bio/themes";
import type { PageDoc } from "@/lib/bio/types";
import { useLocale } from "@/use-locale";

const count = THEMES.length;
/** How far a phone is from the one in front, the short way round. */
const distance = (index: number, front: number): number => ((((index - front + count / 2) % count) + count) % count) - count / 2;

/** One line in which every example is a link to the workspace. */
function Others(): ReactNode {
  const names: Record<string, string> = { creator: t("a photographer"), shop: t("a potter"), musician: t("a band"), freelancer: t("a designer"), restaurant: t("a trattoria") };
  return (
    <ul className="others">
      {EXAMPLES.filter((one) => names[one.id]).map((one) => (
        <li key={one.id}>
          <Link href={`/builder/?example=${one.id}`}>{names[one.id]}</Link>
        </li>
      ))}
    </ul>
  );
}

/** The same page twelve times, each time dressed differently. Leaf with the arrow keys, a swipe or the buttons. */
export function Fan({ doc, addresses, wearing, onWear }: { doc: PageDoc; addresses: Addresses; wearing: string; onWear: (id: string) => void }) {
  useLocale();
  const [front, setFront] = useState(9);
  const group = useId();
  const swipe = useRef<{ x: number; front: number } | null>(null);
  const late = useDeferredValue(doc);
  const pages = useMemo(() => THEMES.map((preset) => ({ ...preset, page: renderMini({ ...late, theme: wear(late.theme, preset.theme) }, addresses.of) })), [late, addresses]);
  const now = THEMES[front];
  const on = wearing === now.id;
  const leaf = (by: number) => setFront((at) => (at + by + count) % count);

  const drag = (event: Pointed) => {
    if (!swipe.current) return;
    const steps = Math.round((swipe.current.x - event.clientX) / 70);
    setFront((((swipe.current.front + steps) % count) + count) % count);
  };

  return (
    <section className="fan-part" aria-labelledby="fan-title" id="examples">
      <div className="fan-words">
        <h2 id="fan-title">One page, twelve outfits</h2>
        <p>The words, links and stickers stay where they are. Type, colours, shapes and the ground change together, and every text stays readable.</p>
      </div>
      <div
        className="fan"
        role="radiogroup"
        aria-label={t("Outfits")}
        onPointerDown={(event) => {
          if (event.isPrimary) swipe.current = { x: event.clientX, front };
        }}
        onPointerMove={drag}
        onPointerUp={() => {
          swipe.current = null;
        }}
        onPointerCancel={() => {
          swipe.current = null;
        }}
        onPointerLeave={() => {
          swipe.current = null;
        }}
      >
        {pages.map(({ id, name, theme, page }, index) => {
          const far = distance(index, front);
          return (
            <label key={id} className="fan-one" data-hidden={far === -count / 2 || undefined} style={{ "--d": far, "--a": Math.abs(far), zIndex: 20 - Math.abs(far) } as CSSProperties}>
              <input type="radio" className="unseen" name={group} checked={index === front} onChange={() => setFront(index)} aria-label={t(name)} />
              <span className="fan-phone">
                <span className="fan-screen" style={{ background: groundOf(theme, 0.6) }}>
                  <Mini page={page} width={228} height={456} />
                </span>
              </span>
            </label>
          );
        })}
      </div>
      <div className="fan-control">
        <button type="button" className="icon-button" onClick={() => leaf(-1)} aria-label={t("Previous outfit")} title={t("Previous outfit")}>
          <ChevronLeft size={28} aria-hidden="true" />
        </button>
        <div className="fan-name" aria-live="polite">
          <strong className="fat">{t(now.name)}</strong>
          <span>{t(now.blurb)}</span>
        </div>
        <button type="button" className="icon-button" onClick={() => leaf(1)} aria-label={t("Next outfit")} title={t("Next outfit")}>
          <ChevronRight size={28} aria-hidden="true" />
        </button>
      </div>
      <button type="button" className="btn fan-wear" aria-disabled={on} onClick={() => !on && onWear(now.id)}>
        {on ? t("The page wears it") : t("Put it on the page")}
      </button>
      <div className="fan-others">
        <h3>Or start from somebody else’s page</h3>
        <Others />
      </div>
    </section>
  );
}
