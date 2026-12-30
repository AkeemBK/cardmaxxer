"use client";

/**
 * Device store for shop promos.
 *
 * Access rules live in access-rules.ts. This file only reads and writes
 * this browser. A Supabase store, or a store that replaces Supabase, must
 * be a separate file and must call those same rules. Do not import a
 * database vendor here.
 *
 * platformStore.mode stays "device" until the founders say they have
 * signed up to Supabase. Remind them when this file comes up.
 */

import { useCallback, useEffect, useSyncExternalStore } from "react";
import {
  canAccess,
  deletePromo,
  dropExpired,
  localDateISO,
  platformStore,
  upsertPromo,
  visiblePromos,
  type Actor,
  type PersonalPromo,
  type PromoContext,
  type PromoInput,
  type PromoIssue,
} from "@/lib/access-rules";

const KEY = "cardmaxxer.promos.v1";
const EVENT = "cardmaxxer-promos-change";

type Store = Record<string, PersonalPromo[]>;

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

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

function notify() {
  window.dispatchEvent(new Event(EVENT));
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

function persist(actor: Actor, ownerEmail: string, promos: PersonalPromo[]) {
  if (platformStore.mode !== "device") return false;
  if (!canAccess(actor, ownerEmail, "write", "promo")) return false;
  const all = parse(read());
  all[ownerEmail] = promos;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    return false;
  }
  notify();
  return true;
}

/** Shop promos for the signed-in person. Empty until sign-in, and only the ones still in date. */
export function usePromos(email: string | null, catalogue: PromoContext) {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const today = useSyncExternalStore(subscribeToday, localDateISO, () => null);
  const ready = raw !== null && today !== null;
  const actor: Actor = email ? { email } : null;
  const mine = email ? (parse(raw)[email] ?? []) : [];
  const promos = email && today ? visiblePromos(actor, email, mine, today) : [];

  useEffect(() => {
    if (!email || !today) return;
    if (!canAccess({ email }, email, "write", "promo")) return;
    const current = parse(read())[email] ?? [];
    const swept = dropExpired(current, today);
    if (swept.removed > 0) persist({ email }, email, swept.promos);
  }, [email, today]);

  const save = useCallback(
    (input: PromoInput, editingId?: string | null): PromoIssue | null => {
      if (!email || !today) return "sign_in";
      const current = parse(read())[email] ?? [];
      const result = upsertPromo({ email }, email, current, input, catalogue, today, {
        id: crypto.randomUUID(),
        updatedAt: new Date().toISOString(),
        editingId,
      });
      if (!result.ok) return result.issue;
      persist({ email }, email, result.promos);
      return null;
    },
    [catalogue, email, today],
  );

  const remove = useCallback(
    (id: string): PromoIssue | null => {
      if (!email) return "sign_in";
      const current = parse(read())[email] ?? [];
      const result = deletePromo({ email }, email, current, id);
      if (!result.ok) return result.issue;
      persist({ email }, email, result.promos);
      return null;
    },
    [email],
  );

  return { promos, ready, today, save, remove };
}
