"use client";

// Visit counting and click recordings for the live site only. The library is loaded after a visitor says yes.
// A signed-in email can be linked after that yes. Passwords and typed text are hidden. Card numbers are never sent.
// Page views and page leaves are both sent, so PostHog Web analytics can measure bounce rate and time on site.

import type { CaptureResult } from "posthog-js";
import { readConsent } from "@/lib/consent";

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY ?? "";
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com";
// The live site's address(es). NEXT_PUBLIC_SITE_HOST in Vercel can list several, comma-separated.
// "www." is treated as the same site, so cardmaxxer.com and www.cardmaxxer.com both count.
const LIVE_HOSTS = (process.env.NEXT_PUBLIC_SITE_HOST || "cardmaxxer.com")
  .split(",")
  .map((h) => h.trim().toLowerCase().replace(/^www\./, ""))
  .filter(Boolean);

type Counter = {
  init: (key: string, options: Record<string, unknown>) => unknown;
  capture: (event: string, properties?: Record<string, unknown>) => void;
  identify: (id: string, properties?: Record<string, string>) => void;
  opt_out_capturing: () => void;
  reset: () => void;
  startSessionRecording?: () => void;
  stopSessionRecording?: () => void;
};

let client: Counter | null = null;
let starting: Promise<void> | null = null;
const recent = new Map<string, number>();

export function analyticsReadyOnThisSite() {
  return Boolean(KEY) && typeof window !== "undefined" && LIVE_HOSTS.includes(window.location.hostname.toLowerCase().replace(/^www\./, ""));
}

function onAdminPage() {
  return typeof window !== "undefined" && window.location.pathname.startsWith("/admin");
}

function cleanText(value: string) {
  const trimmed = value.replace(/\s+/g, " ").trim().slice(0, 80);
  if (!trimmed || trimmed.includes("@")) return "Unknown";
  return trimmed;
}

function cleanId(value: string) {
  const trimmed = value.trim().slice(0, 80);
  if (!/^[A-Za-z0-9_-]+$/.test(trimmed)) return "unknown";
  return trimmed;
}

export function startAnalytics() {
  if (!analyticsReadyOnThisSite() || readConsent() !== "yes") return Promise.resolve();
  if (client) return Promise.resolve();
  if (!starting) {
    starting = import("posthog-js")
      .then(({ default: posthog }) => {
        posthog.init(KEY, {
          api_host: HOST,
          ui_host: "https://eu.posthog.com",
          person_profiles: "identified_only",
          capture_pageview: false,
          capture_pageleave: true,
          autocapture: false,
          disable_session_recording: true,
          session_recording: {
            maskAllInputs: true,
            maskInputOptions: { password: true, email: true },
            maskTextSelector: ".ph-mask",
          },
          advanced_disable_feature_flags: true,
          persistence: "localStorage+cookie",
          respect_dnt: true,
          before_send: (event: CaptureResult | null) => {
            if (!event) return event;
            if (onAdminPage() && (event.event === "$pageview" || event.event === "$pageleave")) return null;
            return event;
          },
        });
        client = posthog as Counter;
      })
      .catch(() => {
        starting = null;
      });
  }
  return starting;
}

/** Click recordings stay off on the sign-in and admin pages, where a password can be on screen. */
export function setClickRecording(on: boolean) {
  if (!client) return;
  try {
    if (on) client.startSessionRecording?.();
    else client.stopSessionRecording?.();
  } catch {
    // Recording was already in this state.
  }
}

/** Links the signed-in email after the visitor has allowed cookies. Nothing else is attached. */
export function linkAccountEmail(email: string) {
  if (!analyticsReadyOnThisSite() || readConsent() !== "yes") return;
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return;
  void startAnalytics().then(() => {
    client?.identify(clean, { email: clean });
  });
}

/** Drops the linked email when the person logs out, without turning counting off. */
export function unlinkAccount() {
  if (!client || readConsent() !== "yes") return;
  try {
    client.reset();
  } catch {
    // The counter was already cleared.
  }
}

export function stopAnalytics() {
  if (!client) return;
  try {
    client.stopSessionRecording?.();
    client.opt_out_capturing();
    client.reset();
  } catch {
    // The counter was already stopped.
  }
  client = null;
  starting = null;
}

function recentlySent(key: string) {
  const now = Date.now();
  const last = recent.get(key) ?? 0;
  if (now - last < 1500) return true;
  recent.set(key, now);
  return false;
}

export function capturePageview() {
  if (!analyticsReadyOnThisSite() || readConsent() !== "yes") return;
  if (onAdminPage()) return;
  if (recentlySent("$pageview")) return;
  void startAnalytics().then(() => {
    client?.capture("$pageview");
  });
}

export function captureSearch(input: { merchantId: string; merchantName: string; foreignCurrency: boolean }) {
  send("search_performed", {
    source: "web",
    merchant_id: cleanId(input.merchantId),
    merchant_name: cleanText(input.merchantName),
    foreign_currency: input.foreignCurrency,
  });
}

export function captureRecommendation(input: { merchantName: string; cardId: string; cardName: string }) {
  send("card_recommended", {
    source: "web",
    merchant_name: cleanText(input.merchantName),
    card_id: cleanId(input.cardId),
    card_name: cleanText(input.cardName),
  });
}

export function captureWalletAdd() {
  send("wallet_card_added", { source: "web" });
}

export function capturePointsSaved() {
  send("points_saved", { source: "web" });
}

function send(event: "search_performed" | "card_recommended" | "wallet_card_added" | "points_saved", properties: Record<string, string | boolean>) {
  if (!analyticsReadyOnThisSite() || readConsent() !== "yes") return;
  const key = `${event}:${JSON.stringify(properties)}`;
  if (recentlySent(key)) return;
  void startAnalytics().then(() => {
    client?.capture(event, properties);
  });
}
