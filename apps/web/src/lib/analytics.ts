"use client";

// Visit counting for the live site only. The library is loaded after a visitor says yes.
// A signed-in local account has no stable id beyond its email, so that email is used only
// as the consent-gated PostHog distinct id and person property, never on event properties.

import { readConsent } from "@/lib/consent";

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY ?? "";
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "";
const UI_HOST = process.env.NEXT_PUBLIC_POSTHOG_UI_HOST ?? "";
const LIVE_HOST = (process.env.NEXT_PUBLIC_SITE_HOST || "cardmaxxer-chi.vercel.app").toLowerCase();

type Counter = {
  init: (key: string, options: Record<string, unknown>) => unknown;
  capture: (event: string, properties?: Record<string, unknown>) => void;
  identify: (distinctId: string, properties?: Record<string, unknown>) => void;
  has_opted_out_capturing: () => boolean;
  opt_in_capturing: () => void;
  opt_out_capturing: () => void;
  reset: () => void;
};

let client: Counter | null = null;
let starting: Promise<void> | null = null;
const recent = new Map<string, number>();

function posthogConfigured() {
  const missing = !KEY ? "NEXT_PUBLIC_POSTHOG_KEY" : !HOST ? "NEXT_PUBLIC_POSTHOG_HOST" : "";
  if (missing && typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
    throw new Error(
      `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`,
    );
  }
  return !missing;
}

export function analyticsReadyOnThisSite() {
  return posthogConfigured() && typeof window !== "undefined" && window.location.hostname.toLowerCase() === LIVE_HOST;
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
          ...(UI_HOST ? { ui_host: UI_HOST } : {}),
          person_profiles: "identified_only",
          capture_pageview: false,
          capture_pageleave: false,
          capture_exceptions: {
            capture_unhandled_errors: true,
            capture_unhandled_rejections: true,
            capture_console_errors: false,
          },
          disable_session_recording: true,
          advanced_disable_feature_flags: true,
          persistence: "localStorage+cookie",
          respect_dnt: true,
        });
        client = posthog as Counter;
        if (client.has_opted_out_capturing()) client.opt_in_capturing();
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
  } catch {}
  client = null;
  starting = null;
}

export function identifyAccount(email: string) {
  if (!analyticsReadyOnThisSite() || readConsent() !== "yes") return;
  void startAnalytics().then(() => {
    client?.identify(email, { email });
  });
}

export function resetAnalyticsIdentity() {
  try {
    client?.reset();
  } catch {}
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

export function captureAccountAuth(mode: "signup" | "login") {
  send(mode === "signup" ? "account_signup_completed" : "account_login_completed", { source: "web" });
}

export function captureWalletAdd() {
  send("wallet_card_added", { source: "web" });
}

export function captureWalletRemove() {
  send("wallet_card_removed", { source: "web" });
}

export function capturePointsSaved() {
  send("points_saved", { source: "web" });
}

export function capturePointValueSaved() {
  send("point_value_saved", { source: "web" });
}

export function capturePersonalPromoSaved(action: "created" | "updated") {
  send("personal_promo_saved", { source: "web", action });
}

export function capturePersonalPromoRemoved() {
  send("personal_promo_removed", { source: "web" });
}

function send(
  event:
    | "search_performed"
    | "card_recommended"
    | "account_signup_completed"
    | "account_login_completed"
    | "wallet_card_added"
    | "wallet_card_removed"
    | "points_saved"
    | "point_value_saved"
    | "personal_promo_saved"
    | "personal_promo_removed",
  properties: Record<string, string | boolean>,
) {
  if (!analyticsReadyOnThisSite() || readConsent() !== "yes") return;
  const key = `${event}:${JSON.stringify(properties)}`;
  if (recentlySent(key)) return;
  void startAnalytics().then(() => {
    client?.capture(event, properties);
  });
}
