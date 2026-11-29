"use client";

// Cards an admin has hidden from search on this browser. The Google Sheet is unchanged.
// Other people still see every card.

import { useMemo, useSyncExternalStore } from "react";

const KEY = "cardmaxxer.hidden-cards.v1";
const EVENT = "cardmaxxer-hidden-cards-change";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

function read(): string {
  try {
    return window.localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

function parse(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw) as unknown;
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function write(ids: string[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify([...new Set(ids)]));
  } catch {
    // Storage blocked: the list stays as it was.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useHiddenCards() {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const ids = useMemo(() => parse(raw), [raw]);
  return {
    ids,
    ready: raw !== null,
    hide: (id: string) => write([...parse(read()), id]),
    show: (id: string) => write(parse(read()).filter((item) => item !== id)),
  };
}
