"use client";

// Sign-up and log-in through Supabase. The password is stored by Supabase, not in this browser.
// An old account saved only in this browser is no longer used to sign in.

import { useEffect, useState } from "react";
import { adoptLegacyWallet } from "@/lib/wallet";
import { clearPersonalCache, ensurePersonal } from "@/lib/personal-store";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

const OLD_ACCOUNTS = "cardmaxxer.accounts.v1";
const OLD_SESSION = "cardmaxxer.session.v1";
const EVENT = "cardmaxxer-account-change";

export type AuthResult = { ok: true; message?: string } | { ok: false; error: string };

type OldAccount = { email: string };

function notify() {
  window.dispatchEvent(new Event(EVENT));
}

function normaliseEmail(email: string) {
  return email.trim().toLowerCase();
}

function validEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function cleanName(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function readOldAccounts(): OldAccount[] {
  try {
    const raw = window.localStorage.getItem(OLD_ACCOUNTS);
    if (!raw) return [];
    const value = JSON.parse(raw) as unknown;
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is OldAccount => !!item && typeof item === "object" && typeof (item as OldAccount).email === "string");
  } catch {
    return [];
  }
}

/** Emails from the old browser accounts. Used only for the admin counts on this computer. */
export function listAccountEmails(): string[] {
  return readOldAccounts().map((account) => account.email);
}

/** The old signed-in email on this browser, if that account has not been moved yet. */
export function leftoverLocalEmail() {
  try {
    const email = window.localStorage.getItem(OLD_SESSION) ?? "";
    return readOldAccounts().some((account) => account.email === email) ? email : "";
  } catch {
    return "";
  }
}

function clearOldAccount(email: string) {
  try {
    const left = readOldAccounts().filter((account) => account.email !== email);
    window.localStorage.setItem(OLD_ACCOUNTS, JSON.stringify(left));
    if ((window.localStorage.getItem(OLD_SESSION) ?? "") === email) window.localStorage.removeItem(OLD_SESSION);
  } catch {
    // The old browser sign-in is no longer used, even if this clean-up cannot run.
  }
}

async function afterSignIn(email: string) {
  adoptLegacyWallet(email);
  await ensurePersonal(email);
  clearOldAccount(email);
  notify();
}

function notReady(): AuthResult {
  return { ok: false, error: "Accounts are not connected on this copy of the site yet." };
}

/** Only allow a path on this site, so a link cannot send someone elsewhere. */
export function safeNext(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/login")) return "/wallet";
  if (value.includes("://") || value.includes("\\")) return "/wallet";
  return value;
}

export async function signUp(
  firstNameRaw: string,
  lastNameRaw: string,
  emailRaw: string,
  password: string,
  confirm: string,
): Promise<AuthResult> {
  const firstName = cleanName(firstNameRaw);
  const lastName = cleanName(lastNameRaw);
  const email = normaliseEmail(emailRaw);
  if (!firstName) return { ok: false, error: "Enter your first name." };
  if (!lastName) return { ok: false, error: "Enter your last name." };
  if (!validEmail(email)) return { ok: false, error: "Enter a valid email address." };
  if (password.length < 8) return { ok: false, error: "Use a password of at least 8 characters." };
  if (password !== confirm) return { ok: false, error: "Those passwords do not match." };
  const supabase = getSupabase();
  if (!supabase) return notReady();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { first_name: firstName, last_name: lastName } },
  });
  if (error) {
    if (/already|registered/i.test(error.message)) return { ok: false, error: "That email already has an account. Log in instead." };
    if (/not authorized|invalid/i.test(error.message)) return { ok: false, error: "That email cannot be used yet. Try the email on the Supabase team, or turn off email confirmation for this test." };
    if (/rate limit|too many/i.test(error.message)) return { ok: false, error: "Too many tries just now. Wait a few minutes, then try again." };
    if (/confirmation email|error sending/i.test(error.message)) return { ok: false, error: "The account was not created because the confirmation email could not be sent." };
    if (/database error saving new user/i.test(error.message)) return { ok: false, error: "The account tables are not ready yet. The setup SQL needs to be run in Supabase." };
    return { ok: false, error: "Could not create the account. Try again." };
  }
  if (!data.session) {
    return { ok: true, message: "Check your email to finish creating the account, then log in." };
  }
  await afterSignIn(email);
  return { ok: true };
}

export async function logIn(emailRaw: string, password: string): Promise<AuthResult> {
  const email = normaliseEmail(emailRaw);
  if (!validEmail(email) || !password) return { ok: false, error: "Enter your email and password." };
  const supabase = getSupabase();
  if (!supabase) return notReady();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { ok: false, error: "That email or password does not match an account." };
  await afterSignIn(email);
  return { ok: true };
}

/** Ask Supabase to email a reset link. The reply does not say whether the email has an account. */
export async function requestPasswordReset(emailRaw: string): Promise<AuthResult> {
  const email = normaliseEmail(emailRaw);
  if (!validEmail(email)) return { ok: false, error: "Enter a valid email address." };
  const supabase = getSupabase();
  if (!supabase) return notReady();
  const redirectTo = `${window.location.origin}/reset-password`;
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) return { ok: false, error: "Could not send a reset email. Try again later." };
  return { ok: true, message: "If that email has an account, we sent a reset link. Check the inbox and the spam folder." };
}

export async function saveNewPassword(password: string, confirm: string): Promise<AuthResult> {
  if (password.length < 8) return { ok: false, error: "Use a password of at least 8 characters." };
  if (password !== confirm) return { ok: false, error: "Those passwords do not match." };
  const supabase = getSupabase();
  if (!supabase) return notReady();
  const { data } = await supabase.auth.getSession();
  if (!data.session) return { ok: false, error: "Open the reset link from your email, then choose a new password." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, error: "Could not save the new password. Open the reset link again." };
  const email = data.session.user.email ? normaliseEmail(data.session.user.email) : "";
  if (email) await afterSignIn(email);
  return { ok: true };
}

export async function logOut() {
  const supabase = getSupabase();
  if (supabase) await supabase.auth.signOut();
  clearPersonalCache();
  notify();
}

/** The email of the person signed in, or null when nobody is. */
export function useAccount() {
  const [email, setEmail] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabaseConfigured() || !supabase) {
      setEmail(null);
      setReady(true);
      return;
    }
    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      const next = data.session?.user.email ? normaliseEmail(data.session.user.email) : null;
      if (next) await afterSignIn(next);
      if (!active) return;
      setEmail(next);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = session?.user.email ? normaliseEmail(session.user.email) : null;
      setEmail(next);
      setReady(true);
      if (next) void afterSignIn(next);
      else clearPersonalCache();
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return { email, ready, logOut };
}
