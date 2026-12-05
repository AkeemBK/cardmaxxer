"use client";

// What one point is worth, for the signed-in person only. Saved on this device. Guests keep the default.

import { useCallback, useSyncExternalStore } from "react";
import { canAccess } from "@/lib/access-rules";

const KEY = "cardmaxxer.point-values.v1";
const EVENT = "cardmaxxer-point-values-change";

type Store = Record<string, Record<string, number>>;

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

function parse(raw: string | null): Store {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const out: Store = {};
    for (const [email, programs] of Object.entries(value as Record<string, unknown>)) {
      if (!programs || typeof programs !== "object" || Array.isArray(programs)) continue;
      const values: Record<string, number> = {};
      for (const [id, pence] of Object.entries(programs as Record<string, unknown>)) {
        if (typeof pence !== "number" || !Number.isFinite(pence)) continue;
        const rounded = Math.round(pence * 100) / 100;
        if (rounded < 0.01 || rounded > 10) continue;
        values[id] = rounded;
      }
      out[email] = values;
    }
    return out;
  } catch {
    return {};
  }
}

/** Pence per point the signed-in person chose. Empty when nobody is signed in. */
export function usePointValues(email: string | null) {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const ready = raw !== null;
  const values = email ? (parse(raw)[email] ?? {}) : {};

  const setValue = useCallback(
    (programId: string, pence: number | null) => {
      if (!email || !canAccess({ email }, email, "write", "pointValue")) return;
      const all = parse(read());
      const mine = { ...(all[email] ?? {}) };
      if (pence === null) {
        delete mine[programId];
      } else {
        if (!Number.isFinite(pence)) return;
        const rounded = Math.round(pence * 100) / 100;
        if (rounded < 0.01 || rounded > 10) return;
        mine[programId] = rounded;
      }
      all[email] = mine;
      try {
        window.localStorage.setItem(KEY, JSON.stringify(all));
      } catch {
        // Can't save: the number stays on screen until the page is refreshed.
      }
      window.dispatchEvent(new Event(EVENT));
    },
    [email],
  );

  return { values, ready, setValue };
}
