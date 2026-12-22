"use client";
import type { KeyboardEvent, ReactNode } from "react";

export type Tab<T extends string> = { value: T; name: string; icon?: ReactNode };

type Props<T extends string> = {
  /** What the tabs switch, for people who do not see them. */
  label: string;
  tabs: readonly Tab<T>[];
  /** The open one, or null when all of them are closed. */
  value: T | null;
  onChange: (value: T) => void;
  /** The id of the part of the page that shows the open one. */
  panel: string;
  className?: string;
  /** Marks the tab that was open last, even while everything is closed. */
  last?: T;
};

export const tabId = (panel: string, value: string) => `${panel}-${value}`;

/** Index tabs. The arrow keys go from one to the next. */
export function Tabs<T extends string>({ label, tabs, value, onChange, panel, className = "", last }: Props<T>) {
  const stop = value ?? last ?? tabs[0].value;
  const press = (event: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const by = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, Home: -tabs.length, End: tabs.length }[event.key];
    if (!by) return;
    event.preventDefault();
    const at = tabs.findIndex((tab) => tab.value === stop);
    const next = Math.abs(by) > 1 ? (by > 0 ? tabs.length - 1 : 0) : (at + by + tabs.length) % tabs.length;
    onChange(tabs[next].value);
    event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className={`tabs ${className}`} onKeyDown={press}>
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          id={tabId(panel, tab.value)}
          aria-selected={tab.value === value}
          aria-controls={panel}
          data-last={tab.value === last || undefined}
          tabIndex={tab.value === stop ? 0 : -1}
          onClick={() => onChange(tab.value)}
        >
          {tab.icon}
          <span>{tab.name}</span>
        </button>
      ))}
    </div>
  );
}
