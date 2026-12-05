// "My wallet": the list of card IDs the signed-in person has ticked.
// Saved only in this browser, one list per email. Never sent anywhere. No card numbers, just product IDs.
import { useCallback, useSyncExternalStore } from "react";
import { canAccess } from "@/lib/access-rules";

const LEGACY_KEY = "cardmaxxer.wallet.v1";
const MIGRATED = "cardmaxxer.wallet.migrated.v1";
const EVENT = "cardmaxxer-wallet-change";

export function walletStorageKey(email: string) {
  return `cardmaxxer.wallet.v1:${email}`;
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

function read(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

/** Card IDs saved for this email, including any that are no longer in the card list. */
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
  const key = email ? walletStorageKey(email) : "";
  // null on the server and during the first paint, so we can tell "not loaded yet" from "no cards saved".
  const raw = useSyncExternalStore(subscribe, () => (key ? read(key) : ""), () => null);
  const ready = raw !== null;
  const ids = parse(raw).filter((id) => validIds.has(id));

  const save = useCallback(
    (next: string[]) => {
      if (!email || !key || !canAccess({ email }, email, "write", "wallet")) return;
      try {
        window.localStorage.setItem(key, JSON.stringify([...new Set(next)]));
      } catch {
        // Can't save (storage blocked): the wallet just won't persist.
      }
      window.dispatchEvent(new Event(EVENT));
    },
    [email, key],
  );

  const toggle = useCallback(
    (id: string) => save(ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]),
    [ids, save],
  );

  return { ids, ready, toggle, clear: () => save([]) };
}
