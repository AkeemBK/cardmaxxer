"use client";

// Who may open the admin page. The email list stays on the server.
// An account can also be made an admin on this computer. Another computer will not know about that.

import { useEffect, useState, useSyncExternalStore } from "react";

const KEY = "cardmaxxer.admins.v1";
const EVENT = "cardmaxxer-admin-change";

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

function parse(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw) as unknown;
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export function grantAdmin(email: string) {
  const normalised = email.trim().toLowerCase();
  const list = parse(read());
  if (!list.includes(normalised)) list.push(normalised);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Storage blocked: the account stays a normal account.
  }
  window.dispatchEvent(new Event(EVENT));
}

type Check = { email: string; admin: boolean };

export function useAdmin(email: string | null) {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const localAdmins = parse(raw);
  const normalised = email?.trim().toLowerCase() ?? "";
  const local = normalised !== "" && localAdmins.includes(normalised);
  const [checked, setChecked] = useState<Check | null>(null);

  useEffect(() => {
    if (!normalised || local) return;
    let cancel = false;
    void fetch("/api/admin-access", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: normalised }),
    })
      .then(async (response) => {
        const body = (await response.json()) as { admin?: unknown };
        if (!cancel) setChecked({ email: normalised, admin: response.ok && body.admin === true });
      })
      .catch(() => {
        if (!cancel) setChecked({ email: normalised, admin: false });
      });
    return () => {
      cancel = true;
    };
  }, [normalised, local]);

  const serverKnown = checked?.email === normalised;
  return {
    ready: raw !== null && (normalised === "" || local || serverKnown),
    admin: local || (checked?.email === normalised && checked.admin),
    grant: () => {
      if (email) grantAdmin(email);
    },
  };
}
