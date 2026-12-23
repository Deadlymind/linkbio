"use client";
import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LanguageMenu } from "@/app/language";
import { DesignSwitch } from "@/design/DesignSwitch";
import { LoadoutButton } from "@/kit";
import { pages } from "@/lib/site";
import { closeFlyout, Flyout } from "./flyout";
import { ThemeButton } from "./theme-button";

/** The same row on every page: name, pages, design, language, theme, all apps. On a phone the pages and the design fold into a menu. */
export function SiteHeader() {
  const here = usePathname();
  const links = (className?: string) => (
    <nav aria-label="Main">
      {pages.map(({ href, title }) => (
        <Link key={href} href={href} className={className} aria-current={here === href ? "page" : undefined} onClick={(event) => closeFlyout(event.currentTarget)}>
          {title}
        </Link>
      ))}
    </nav>
  );
  return (
    <header className="site-head">
      <Link href="/" className="brand" translate="no">
        {/* eslint-disable-next-line @next/next/no-img-element -- a small SVG that is its own best size */}
        <img src="/kit/icons/linkbio.svg" alt="" width={34} height={34} />
        LinkBio
      </Link>
      {links()}
      <div className="site-tools">
        <DesignSwitch here="new" />
        <LanguageMenu />
        <ThemeButton />
        <Flyout className="icon-button pages-button" label="Menu" title="Menu" sheetClass="pages" button={<Menu size={23} aria-hidden="true" />}>
          {links("choice")}
          <DesignSwitch here="new" row className="choice" />
        </Flyout>
        <LoadoutButton />
      </div>
    </header>
  );
}

export function SkipLink() {
  return (
    <a className="skip" href="#main">
      Skip to the content
    </a>
  );
}
