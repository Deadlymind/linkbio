"use client";
import { useCallback, useSyncExternalStore } from "react";

const never = () => () => undefined;

/** False on the server and while the page wakes up, true from then on. */
export const useMounted = (): boolean =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

/** Whether the window fits a media query. False until the page is awake. */
export function useMedia(query: string): boolean {
  const listen = useCallback(
    (changed: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", changed);
      return () => list.removeEventListener("change", changed);
    },
    [query],
  );
  return useSyncExternalStore(
    listen,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export const calm = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
