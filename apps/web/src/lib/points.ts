"use client";

// Points balances the person typed. Saved in Supabase, against their account.

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { canAccess } from "@/lib/access-rules";
import { ensurePersonal, readPersonalCache, savePoints, subscribePersonal } from "@/lib/personal-store";

const KEY = "cardmaxxer.points.v1";
const MAX = 999_999_999;

type Store = Record<string, Record<string, number>>;

function read(): string {
  try {
    return window.localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

/** Every saved balance in the old browser copy, keyed by email then points programme. */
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

  const balances = email && cache?.email === email ? cache.points : {};

  const setBalance = useCallback(
    (programId: string, value: number | null) => {
      if (!email || !canAccess({ email }, email, "write", "points")) return;
      if (value !== null && (!Number.isInteger(value) || value < 0 || value > MAX)) return;
      void savePoints(email, programId, value);
    },
    [email],
  );

  return { balances, ready, setBalance };
}
