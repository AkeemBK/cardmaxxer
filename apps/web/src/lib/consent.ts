"use client";

// The visitor's yes or no for visit counting. Stored on this device only.

import { useSyncExternalStore } from "react";

const KEY = "cardmaxxer.analytics-consent.v1";
const EVENT = "cardmaxxer-consent-change";

export type Consent = "yes" | "no" | "unknown";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

export function readConsent(): Consent {
  try {
    const value = window.localStorage.getItem(KEY);
    if (value === "yes" || value === "no") return value;
    return "unknown";
  } catch {
    return "unknown";
  }
}

export function forgetConsent() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: the banner cannot be shown again.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function setConsent(value: "yes" | "no") {
  try {
    window.localStorage.setItem(KEY, value);
  } catch {
    // Storage blocked: the choice is forgotten on the next page.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useConsent() {
  return useSyncExternalStore(subscribe, readConsent, () => "unknown" as Consent);
}
