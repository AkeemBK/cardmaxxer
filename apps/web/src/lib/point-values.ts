"use client";

// What one point is worth, for the signed-in person only. Saved in Supabase. Guests keep the default.

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { canAccess } from "@/lib/access-rules";
import { ensurePersonal, readPersonalCache, savePointValue, subscribePersonal } from "@/lib/personal-store";

const KEY = "cardmaxxer.point-values.v1";

type Store = Record<string, Record<string, number>>;

function read(): string {
  try {
    return window.localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function readAllPointValues(): Store {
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
  const cache = useSyncExternalStore(subscribePersonal, readPersonalCache, () => null);
  const [ready, setReady] = useState(!email);

  useEffect(() => {
    if (!email) {
      setReady(true);
      return;
    }
    let active = true;
    setReady(false);
    ensurePersonal(email).finally(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, [email]);

  const values = email && cache?.email === email ? cache.pointValues : {};

  const setValue = useCallback(
    (programId: string, pence: number | null) => {
      if (!email || !canAccess({ email }, email, "write", "pointValue")) return;
      if (pence !== null) {
        if (!Number.isFinite(pence)) return;
        const rounded = Math.round(pence * 100) / 100;
        if (rounded < 0.01 || rounded > 10) return;
        void savePointValue(email, programId, rounded);
        return;
      }
      void savePointValue(email, programId, null);
    },
    [email],
  );

  return { values, ready, setValue };
}
