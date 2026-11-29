"use client";

// Who may open the admin page. Emails from the environment, plus any account made an admin on this computer.
// This is not a lock on a server. Another computer will not know about it.

import { useSyncExternalStore } from "react";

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

/** Emails set in NEXT_PUBLIC_ADMIN_EMAILS, comma-separated. Empty when none are set. */
export function adminEmailsFromEnv(): string[] {
  return (process.env.NEXT_PUBLIC_ADMIN_EMAILS ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string | null, localAdmins: string[]) {
  if (!email) return false;
  const normalised = email.trim().toLowerCase();
  return adminEmailsFromEnv().includes(normalised) || localAdmins.includes(normalised);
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

export function useAdmin(email: string | null) {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const localAdmins = parse(raw);
  return {
    ready: raw !== null,
    admin: isAdminEmail(email, localAdmins),
    grant: () => {
      if (email) grantAdmin(email);
    },
  };
}
