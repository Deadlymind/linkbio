"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useLocale } from "@/use-locale";
import { refreshStarter } from "@/lib/bio/starter";
import { createDoc, uid } from "@/lib/bio/defaults";
import { getExample } from "@/lib/bio/examples";
import { getCurrentId, listDocs, loadDoc, saveDoc, setCurrentId } from "@/lib/bio/storage";
import type { Asset, Block, PageDoc, PageSettings, Profile, Theme } from "@/lib/bio/types";

const HISTORY_LIMIT = 100;
/** Edits to the same field within this window become one undo step. */
const COALESCE_MS = 900;

interface State {
  doc: PageDoc | null;
  past: PageDoc[];
  future: PageDoc[];
  lastKey: string | null;
  lastAt: number;
  /** Bumped whenever a different page is opened. */
  session: number;
}

type Action =
  | { type: "open"; doc: PageDoc }
  | { type: "update"; recipe: (doc: PageDoc) => PageDoc; key?: string; at: number }
  | { type: "locale" }
  | { type: "undo" }
  | { type: "redo" };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "locale":
      return { ...state, doc: state.doc && refreshStarter(state.doc), past: state.past.map(refreshStarter), future: state.future.map(refreshStarter) };
    case "open":
      return { doc: refreshStarter(action.doc), past: [], future: [], lastKey: null, lastAt: 0, session: state.session + 1 };
    case "update": {
      if (!state.doc) return state;
      const next = action.recipe(state.doc);
      if (next === state.doc) return state;
      const stamped = { ...refreshStarter(next), updatedAt: action.at };
      const coalesce = action.key !== undefined && action.key === state.lastKey && action.at - state.lastAt < COALESCE_MS;
      return {
        ...state,
        doc: stamped,
        past: coalesce ? state.past : [...state.past, state.doc].slice(-HISTORY_LIMIT),
        future: [],
        lastKey: action.key ?? null,
        lastAt: action.at,
      };
    }
    case "undo": {
      if (!state.doc || !state.past.length) return state;
      const prev = state.past[state.past.length - 1];
      return { ...state, doc: prev, past: state.past.slice(0, -1), future: [state.doc, ...state.future], lastKey: null };
    }
    case "redo": {
      if (!state.doc || !state.future.length) return state;
      const [next, ...rest] = state.future;
      return { ...state, doc: next, past: [...state.past, state.doc], future: rest, lastKey: null };
    }
  }
}

export type SaveState = "saved" | "saving" | "error";

export interface DocStore {
  doc: PageDoc | null;
  session: number;
  canUndo: boolean;
  canRedo: boolean;
  saveState: SaveState;
  open: (doc: PageDoc) => void;
  update: (recipe: (doc: PageDoc) => PageDoc, key?: string) => void;
  undo: () => void;
  redo: () => void;
  /** Writes pending changes to storage right away. */
  flush: () => Promise<void>;
  setProfile: (patch: Partial<Profile>, key?: string) => void;
  setSettings: (patch: Partial<PageSettings>, key?: string) => void;
  setTheme: (recipe: (theme: Theme) => Theme, key?: string) => void;
  setBlock: (id: string, patch: Partial<Block>, key?: string) => void;
  addBlock: (block: Block, afterId?: string | null) => void;
  removeBlock: (id: string) => void;
  duplicateBlock: (id: string) => string | null;
  moveBlock: (id: string, toIndex: number) => void;
  /** Stores an image and returns its ID. Pair it with an update that refers to it. */
  withAsset: (asset: Asset, recipe: (doc: PageDoc, assetId: string) => PageDoc) => void;
}

function reId<T>(value: T): T {
  if (Array.isArray(value)) return value.map(reId) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = k === "id" ? uid("c") : reId(v);
    return out as T;
  }
  return value;
}

export function useDocStore(): DocStore {
  const [state, dispatch] = useReducer(reducer, { doc: null, past: [], future: [], lastKey: null, lastAt: 0, session: 0 });
  const lang = useLocale();
  useEffect(() => { dispatch({ type: "locale" }); }, [lang]);
  const [savedDoc, setSavedDoc] = useState<PageDoc | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const latest = useRef<PageDoc | null>(null);
  const saved = useRef<PageDoc | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // First load: an example from the address bar, else the last page, else a fresh one.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      // A development remount must not consume the example before it opens.
      await Promise.resolve();
      if (cancelled) return;
      let doc: PageDoc | null = null;
      const params = new URLSearchParams(window.location.search);
      const exampleId = params.get("example");
      if (exampleId) {
        const example = getExample(exampleId);
        if (example) doc = { ...example.build(), id: uid("p") };
      } else if (params.get("new")) {
        doc = createDoc();
      }
      if (exampleId || params.get("new")) {
        params.delete("example");
        params.delete("new");
        window.history.replaceState(window.history.state, "", window.location.pathname + (params.size ? "?" + params.toString() : "") + window.location.hash);
      }
      try {
        if (!doc) {
          const current = getCurrentId();
          if (current) doc = await loadDoc(current);
        }
        if (!doc) {
          const list = await listDocs();
          if (list.length) doc = await loadDoc(list[0].id);
        }
      } catch {
        doc = null;
      }
      if (!doc) doc = createDoc();
      if (cancelled) return;
      dispatch({ type: "open", doc });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback(async () => {
    const doc = latest.current;
    if (!doc || doc === saved.current) return;
    try {
      await saveDoc(doc);
      saved.current = doc;
      setCurrentId(doc.id);
      setSavedDoc(doc);
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }, []);

  // Autosave shortly after every change.
  useEffect(() => {
    latest.current = state.doc;
    if (!state.doc || state.doc === saved.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void persist(), 500);
  }, [state.doc, persist]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void persist();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
      void persist();
    };
  }, [persist]);

  const update = useCallback((recipe: (doc: PageDoc) => PageDoc, key?: string) => {
    dispatch({ type: "update", recipe, key, at: Date.now() });
  }, []);

  const actions = useMemo(() => {
    const mapBlock = (doc: PageDoc, id: string, fn: (b: Block) => Block): PageDoc => {
      let changed = false;
      const blocks = doc.blocks.map((b) => {
        if (b.id !== id) return b;
        changed = true;
        return fn(b);
      });
      return changed ? { ...doc, blocks } : doc;
    };
    return {
      open: (doc: PageDoc) => {
        void persist().then(() => dispatch({ type: "open", doc }));
      },
      undo: () => dispatch({ type: "undo" }),
      redo: () => dispatch({ type: "redo" }),
      flush: async () => {
        if (timer.current) clearTimeout(timer.current);
        await persist();
      },
      setProfile: (patch: Partial<Profile>, key?: string) => update((d) => ({ ...d, profile: { ...d.profile, ...patch } }), key),
      setSettings: (patch: Partial<PageSettings>, key?: string) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } }), key),
      setTheme: (recipe: (theme: Theme) => Theme, key?: string) => update((d) => ({ ...d, theme: recipe(d.theme) }), key),
      setBlock: (id: string, patch: Partial<Block>, key?: string) => update((d) => mapBlock(d, id, (b) => ({ ...b, ...patch }) as Block), key),
      addBlock: (block: Block, afterId?: string | null) =>
        update((d) => {
          const at = afterId ? d.blocks.findIndex((b) => b.id === afterId) : -1;
          const blocks = [...d.blocks];
          blocks.splice(at >= 0 ? at + 1 : blocks.length, 0, block);
          return { ...d, blocks };
        }),
      removeBlock: (id: string) => update((d) => ({ ...d, blocks: d.blocks.filter((b) => b.id !== id) })),
      duplicateBlock: (id: string) => {
        const newId = uid("b");
        update((d) => {
          const at = d.blocks.findIndex((b) => b.id === id);
          if (at < 0) return d;
          const copy = { ...reId(d.blocks[at]), id: newId } as Block;
          const blocks = [...d.blocks];
          blocks.splice(at + 1, 0, copy);
          return { ...d, blocks };
        });
        return newId;
      },
      moveBlock: (id: string, toIndex: number) =>
        update((d) => {
          const from = d.blocks.findIndex((b) => b.id === id);
          const to = Math.max(0, Math.min(d.blocks.length - 1, toIndex));
          if (from < 0 || from === to) return d;
          const blocks = [...d.blocks];
          const [moved] = blocks.splice(from, 1);
          blocks.splice(to, 0, moved);
          return { ...d, blocks };
        }),
      withAsset: (asset: Asset, recipe: (doc: PageDoc, assetId: string) => PageDoc) =>
        update((d) => recipe({ ...d, assets: { ...d.assets, [asset.id]: asset } }, asset.id)),
    };
  }, [update, persist]);

  return {
    doc: state.doc,
    session: state.session,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    saveState: saveFailed ? "error" : !state.doc || state.doc === savedDoc ? "saved" : "saving",
    update,
    ...actions,
  };
}
