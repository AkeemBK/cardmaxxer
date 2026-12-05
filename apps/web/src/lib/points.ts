"use client";

// Points balances the person typed. Saved only in this browser, against their email. Never sent anywhere.

import { useCallback, useSyncExternalStore } from "react";
import { canAccess } from "@/lib/access-rules";

const KEY = "cardmaxxer.points.v1";
const EVENT = "cardmaxxer-points-change";
const MAX = 999_999_999;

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

/** Every saved balance on this device, keyed by email then points programme. */
export function readAllPoints(): Store {
  return parse(read());
}

function parse(raw: string | null): Store {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const out: Store = {};
    for (const [email, programs] of Object.entries(value as Record<string, unknown>)) {
      if (!programs || typeof programs !== "object" || Array.isArray(programs)) continue;
      const balances: Record<string, number> = {};
      for (const [id, amount] of Object.entries(programs as Record<string, unknown>)) {
        if (typeof amount === "number" && Number.isInteger(amount) && amount >= 0 && amount <= MAX) balances[id] = amount;
      }
      out[email] = balances;
    }
    return out;
  } catch {
    return {};
  }
}

/** Points totals for the signed-in email. Empty when nobody is signed in. */
export function usePoints(email: string | null) {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const ready = raw !== null;
  const balances = email ? (parse(raw)[email] ?? {}) : {};

  const setBalance = useCallback(
    (programId: string, value: number | null) => {
      if (!email || !canAccess({ email }, email, "write", "points")) return;
      if (value !== null && (!Number.isInteger(value) || value < 0 || value > MAX)) return;
      const all = parse(read());
      const mine = { ...(all[email] ?? {}) };
      if (value === null) delete mine[programId];
      else mine[programId] = value;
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

  return { balances, ready, setBalance };
}
