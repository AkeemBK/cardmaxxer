"use client";

/**
 * Cloud store for shop promos.
 *
 * Access rules live in access-rules.ts. This file reads and writes Supabase
 * and calls those same rules before it saves.
 */

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  canAccess,
  deletePromo,
  dropExpired,
  localDateISO,
  upsertPromo,
  visiblePromos,
  type Actor,
  type PersonalPromo,
  type PromoContext,
  type PromoInput,
  type PromoIssue,
} from "@/lib/access-rules";
import { ensurePersonal, readPersonalCache, savePromos, subscribePersonal } from "@/lib/personal-store";

const KEY = "cardmaxxer.promos.v1";

type Store = Record<string, PersonalPromo[]>;

function subscribeToday(onChange: () => void) {
  const id = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(id);
}

function read(): string {
  try {
    return window.localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

function isPromo(value: unknown): value is PersonalPromo {
  if (!value || typeof value !== "object") return false;
  const promo = value as PersonalPromo;
  return (
    typeof promo.id === "string" &&
    typeof promo.cardId === "string" &&
    typeof promo.merchantId === "string" &&
    typeof promo.percent === "number" &&
    Number.isFinite(promo.percent) &&
    (promo.kind === undefined || promo.kind === "cashback" || promo.kind === "points") &&
    (promo.expiresOn === null || typeof promo.expiresOn === "string") &&
    typeof promo.updatedAt === "string"
  );
}

function parse(raw: string | null): Store {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const out: Store = {};
    for (const [email, promos] of Object.entries(value as Record<string, unknown>)) {
      if (!Array.isArray(promos)) continue;
      out[email] = promos.filter(isPromo);
    }
    return out;
  } catch {
    return {};
  }
}

/** Shop promos in the old browser copy, keyed by email. */
export function readAllPromos(): Store {
  return parse(read());
}

/** Shop promos for the signed-in person. Empty until sign-in, and only the ones still in date. */
export function usePromos(email: string | null, catalogue: PromoContext) {
  const cache = useSyncExternalStore(subscribePersonal, readPersonalCache, () => null);
  const today = useSyncExternalStore(subscribeToday, localDateISO, () => null);
  const [loaded, setLoaded] = useState(!email);
  const ready = loaded && today !== null;
  const actor: Actor = email ? { email } : null;
  const mine = email && cache?.email === email ? cache.promos : [];
  const promos = email && today ? visiblePromos(actor, email, mine, today) : [];

  useEffect(() => {
    if (!email) {
      setLoaded(true);
      return;
    }
    let active = true;
    setLoaded(false);
    ensurePersonal(email).finally(() => {
      if (active) setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [email]);

  useEffect(() => {
    if (!email || !today || !cache || cache.email !== email) return;
    if (!canAccess({ email }, email, "write", "promo")) return;
    const swept = dropExpired(cache.promos, today);
    if (swept.removed > 0) void savePromos(email, swept.promos);
  }, [cache, email, today]);

  const save = useCallback(
    (input: PromoInput, editingId?: string | null): PromoIssue | null => {
      if (!email || !today) return "sign_in";
      const current = cache?.email === email ? cache.promos : [];
      const result = upsertPromo({ email }, email, current, input, catalogue, today, {
        id: crypto.randomUUID(),
        updatedAt: new Date().toISOString(),
        editingId,
      });
      if (!result.ok) return result.issue;
      void savePromos(email, result.promos);
      return null;
    },
    [cache, catalogue, email, today],
  );

  const remove = useCallback(
    (id: string): PromoIssue | null => {
      if (!email) return "sign_in";
      const current = cache?.email === email ? cache.promos : [];
      const result = deletePromo({ email }, email, current, id);
      if (!result.ok) return result.issue;
      void savePromos(email, result.promos);
      return null;
    },
    [cache, email],
  );

  return { promos, ready, today, save, remove };
}
