"use client";

// "My wallet": the list of card IDs the signed-in person has ticked.
// Saved in Supabase. Never a card number, just product IDs.

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { canAccess } from "@/lib/access-rules";
import { ensurePersonal, readPersonalCache, saveWallet, subscribePersonal } from "@/lib/personal-store";

const LEGACY_KEY = "cardmaxxer.wallet.v1";
const MIGRATED = "cardmaxxer.wallet.migrated.v1";
const EVENT = "cardmaxxer-wallet-change";

export function walletStorageKey(email: string) {
  return `cardmaxxer.wallet.v1:${email}`;
}

function read(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

/** Card IDs saved for this email in the old browser copy. */
export function readWalletIds(email: string): string[] {
  return parse(read(walletStorageKey(email)));
}

function parse(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

/**
 * If this device already had a wallet from before sign-up, give it to the first account and then stop.
 * Later accounts start empty, so they do not all inherit the same cards.
 */
export function adoptLegacyWallet(email: string) {
  const key = walletStorageKey(email);
  try {
    if (!window.localStorage.getItem(key) && !window.localStorage.getItem(MIGRATED)) {
      const legacy = window.localStorage.getItem(LEGACY_KEY);
      if (legacy) {
        window.localStorage.setItem(key, legacy);
        window.localStorage.setItem(MIGRATED, email);
      }
    }
  } catch {
    // Storage blocked: the new account simply starts with no cards.
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Returns the saved card IDs for this email (only those that still exist) and a function to change them. */
export function useWallet(validIds: Set<string>, email: string | null) {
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

  const ids = email && cache?.email === email ? cache.cardIds.filter((id) => validIds.has(id)) : [];

  const save = useCallback(
    (next: string[]) => {
      if (!email || !canAccess({ email }, email, "write", "wallet")) return;
      void saveWallet(email, next);
    },
    [email],
  );

  const toggle = useCallback(
    (id: string) => save(ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]),
    [ids, save],
  );

  return { ids, ready, toggle, clear: () => save([]) };
}
