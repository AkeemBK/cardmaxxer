"use client";

// Visit counting for the live site only. The library is loaded after a visitor says yes.
// Nothing here sends a name, an email address, or a card number. We never call identify.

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
  opt_out_capturing: () => void;
  reset: () => void;
};

let client: Counter | null = null;
let starting: Promise<void> | null = null;
const recent = new Map<string, number>();

export function analyticsReadyOnThisSite() {
  return Boolean(KEY) && typeof window !== "undefined" && LIVE_HOSTS.includes(window.location.hostname.toLowerCase().replace(/^www\./, ""));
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
          capture_pageleave: false,
          autocapture: false,
          disable_session_recording: true,
          advanced_disable_feature_flags: true,
          persistence: "localStorage+cookie",
          respect_dnt: true,
        });
        client = posthog as Counter;
      })
      .catch(() => {
        starting = null;
      });
  }
  return starting;
}

export function stopAnalytics() {
  if (!client) return;
  try {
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
  if (window.location.pathname.startsWith("/admin")) return;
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
