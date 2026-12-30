"use client";

// Sign-up saved only in this browser. The password is stored as a scrambled hash, never as the password itself.
// Nothing is sent to a server. Another phone or computer will not see the account.

import { useSyncExternalStore } from "react";
import { adoptLegacyWallet } from "@/lib/wallet";

const ACCOUNTS = "cardmaxxer.accounts.v1";
const SESSION = "cardmaxxer.session.v1";
const EVENT = "cardmaxxer-account-change";

export type AuthResult = { ok: true } | { ok: false; error: string };

type Account = { email: string; salt: string; hash: string };

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

function notify() {
  window.dispatchEvent(new Event(EVENT));
}

function readSession(): string {
  try {
    return window.localStorage.getItem(SESSION) ?? "";
  } catch {
    return "";
  }
}

/** Emails signed up on this device. No passwords. */
export function listAccountEmails(): string[] {
  return readAccounts().map((account) => account.email);
}

function readAccounts(): Account[] {
  try {
    const raw = window.localStorage.getItem(ACCOUNTS);
    if (!raw) return [];
    const value = JSON.parse(raw) as unknown;
    if (!Array.isArray(value)) return [];
    return value.filter(
      (item): item is Account =>
        !!item &&
        typeof item === "object" &&
        typeof (item as Account).email === "string" &&
        typeof (item as Account).salt === "string" &&
        typeof (item as Account).hash === "string",
    );
  } catch {
    return [];
  }
}

function writeAccounts(list: Account[]) {
  window.localStorage.setItem(ACCOUNTS, JSON.stringify(list));
}

function normaliseEmail(email: string) {
  return email.trim().toLowerCase();
}

function validEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function bytesToHex(bytes: Uint8Array) {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

async function hashPassword(password: string, salt: Uint8Array) {
  const saltBytes = new Uint8Array(salt.byteLength);
  saltBytes.set(salt);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: saltBytes, iterations: 100_000 }, key, 256);
  return bytesToHex(new Uint8Array(bits));
}

function startSession(email: string) {
  window.localStorage.setItem(SESSION, email);
  adoptLegacyWallet(email);
  notify();
}

/** Only allow a path on this site, so a link cannot send someone elsewhere. */
export function safeNext(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/login")) return "/wallet";
  if (value.includes("://") || value.includes("\\")) return "/wallet";
  return value;
}

export async function signUp(emailRaw: string, password: string, confirm: string): Promise<AuthResult> {
  const email = normaliseEmail(emailRaw);
  if (!validEmail(email)) return { ok: false, error: "Enter a valid email address." };
  if (password.length < 8) return { ok: false, error: "Use a password of at least 8 characters." };
  if (password !== confirm) return { ok: false, error: "Those passwords do not match." };
  if (!globalThis.crypto?.subtle) return { ok: false, error: "This browser could not save a password. Try Chrome." };
  try {
    const accounts = readAccounts();
    if (accounts.some((account) => account.email === email)) {
      return { ok: false, error: "That email is already signed up on this device. Log in instead." };
    }
    const salt = new Uint8Array(16);
    crypto.getRandomValues(salt);
    const hash = await hashPassword(password, salt);
    accounts.push({ email, salt: bytesToHex(salt), hash });
    writeAccounts(accounts);
    startSession(email);
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not save the account on this device. Check that the browser allows saved site data." };
  }
}

/**
 * Sets a new password for an account that already exists on this device.
 * We cannot email a reset link: the account is not stored on a server.
 * Signing in happens here, because the person is already on that device.
 */
export async function resetPassword(emailRaw: string, password: string, confirm: string): Promise<AuthResult> {
  const email = normaliseEmail(emailRaw);
  if (!validEmail(email)) return { ok: false, error: "Enter a valid email address." };
  if (password.length < 8) return { ok: false, error: "Use a password of at least 8 characters." };
  if (password !== confirm) return { ok: false, error: "Those passwords do not match." };
  if (!globalThis.crypto?.subtle) return { ok: false, error: "This browser could not save a password. Try Chrome." };
  try {
    const accounts = readAccounts();
    const index = accounts.findIndex((account) => account.email === email);
    if (index < 0) {
      return {
        ok: false,
        error: "That email is not signed up in this browser. A reset only works in the browser where you created the account.",
      };
    }
    const salt = new Uint8Array(16);
    crypto.getRandomValues(salt);
    const hash = await hashPassword(password, salt);
    accounts[index] = { email, salt: bytesToHex(salt), hash };
    writeAccounts(accounts);
    startSession(email);
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not save the new password on this device. Check that the browser allows saved site data." };
  }
}

export async function logIn(emailRaw: string, password: string): Promise<AuthResult> {
  const email = normaliseEmail(emailRaw);
  if (!validEmail(email) || !password) return { ok: false, error: "Enter the email and password you used on this device." };
  if (!globalThis.crypto?.subtle) return { ok: false, error: "This browser could not check the password. Try Chrome." };
  const account = readAccounts().find((item) => item.email === email);
  if (!account) return { ok: false, error: "That email or password does not match an account on this device." };
  try {
    const hash = await hashPassword(password, hexToBytes(account.salt));
    if (hash !== account.hash) return { ok: false, error: "That email or password does not match an account on this device." };
    startSession(email);
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not check the password on this device." };
  }
}

export function logOut() {
  try {
    window.localStorage.removeItem(SESSION);
  } catch {
    // Storage blocked: the page will still look signed out after a refresh if the session could not be cleared.
  }
  notify();
}

/** The email of the person signed in on this device, or null when nobody is. */
export function useAccount() {
  const raw = useSyncExternalStore(subscribe, readSession, () => null);
  const ready = raw !== null;
  const signedIn = raw ? readAccounts().some((account) => account.email === raw) : false;
  return { email: signedIn && raw ? raw : null, ready, logOut };
}
