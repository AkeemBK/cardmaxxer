"use client";

// Counts of actions on this browser only. Never sent anywhere. Not a count of other people's visits.

import { useSyncExternalStore } from "react";

const KEY = "cardmaxxer.usage.v1";
const EVENT = "cardmaxxer-usage-change";

export type UsageCounts = {
  search_performed: number;
  card_recommended: number;
  wallet_card_added: number;
  points_saved: number;
};

const EMPTY: UsageCounts = {
  search_performed: 0,
  card_recommended: 0,
  wallet_card_added: 0,
  points_saved: 0,
};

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

export function parseUsage(raw: string | null): UsageCounts {
  const counts = { ...EMPTY };
  if (!raw) return counts;
  try {
    const value = JSON.parse(raw) as Partial<UsageCounts>;
    for (const key of Object.keys(EMPTY) as (keyof UsageCounts)[]) {
      const amount = value[key];
      if (typeof amount === "number" && Number.isFinite(amount) && amount >= 0) counts[key] = Math.floor(amount);
    }
  } catch {
    // Ignore a damaged save and show zeros.
  }
  return counts;
}

export function recordUsage(name: keyof UsageCounts) {
  try {
    const counts = parseUsage(window.localStorage.getItem(KEY));
    counts[name] += 1;
    window.localStorage.setItem(KEY, JSON.stringify(counts));
  } catch {
    // Storage blocked: the count is skipped.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useUsage() {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  return { counts: parseUsage(raw), ready: raw !== null };
}
