// "My wallet": the list of card IDs the user has ticked.
// Saved only in this browser (localStorage). Never sent anywhere. No card numbers, just product IDs.
import { useCallback, useSyncExternalStore } from "react";

const KEY = "cardmaxxer.wallet.v1";
const EVENT = "cardmaxxer-wallet-change";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange); // changes made in another tab
  window.addEventListener(EVENT, onChange); // changes made in this tab
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

function read(): string {
  try {
    return window.localStorage.getItem(KEY) ?? "";
  } catch {
    return ""; // storage blocked (e.g. some private browsing modes)
  }
}

function parse(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Returns the saved card IDs (only those that still exist in our data) and a function to change them. */
export function useWallet(validIds: Set<string>) {
  // null on the server and during the first paint, so we can tell "not loaded yet" from "no cards saved".
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const ready = raw !== null;
  const ids = parse(raw).filter((id) => validIds.has(id));

  const save = useCallback((next: string[]) => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify([...new Set(next)]));
    } catch {
      // Can't save (storage blocked): the wallet just won't persist.
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);

  const toggle = useCallback(
    (id: string) => save(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]),
    [ids, save],
  );

  return { ids, ready, toggle, clear: () => save([]) };
}
