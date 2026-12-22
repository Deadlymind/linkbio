"use client";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";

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

/**
 * Runs one thing at a time. The second half of a double click neither starts it again nor stops it.
 */
export function useOnce(failed: (error: unknown) => void): { busy: boolean; once: (work: () => unknown) => Promise<void> } {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const once = async (work: () => unknown) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    const pause = new Promise((done) => setTimeout(done, 600));
    try {
      await work();
    } catch (error) {
      failed(error);
    }
    await pause;
    running.current = false;
    setBusy(false);
  };
  return { busy, once };
}

export const calm = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
