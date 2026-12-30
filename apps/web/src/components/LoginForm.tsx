"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { logIn, resetPassword, safeNext, signUp, useAccount } from "@/lib/account";

const fieldClass =
  "mt-2 w-full rounded-2xl border border-line bg-stone-50 px-4 py-3.5 text-base outline-none placeholder:text-stone-500 focus:border-stone-800 focus:bg-white focus:ring-4 focus:ring-stone-100";

function errorField(message: string, email: string): "email" | "password" | "confirm" | "form" {
  if (/valid email|already signed up/i.test(message)) return "email";
  if (/at least 8 characters/i.test(message)) return "password";
  if (/do not match/i.test(message)) return "confirm";
  if (/email and password/i.test(message)) return email.trim() ? "password" : "email";
  if (/not signed up on this device/i.test(message)) return "email";
  if (/does not match an account|could not check the password/i.test(message)) return "password";
  return "form";
}

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const account = useAccount();
  const [mode, setMode] = useState<"signup" | "login" | "reset">(params.get("mode") === "login" ? "login" : "signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const where = error ? errorField(error, email) : null;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    const result =
      mode === "signup" ? await signUp(email, password, confirm) : mode === "reset" ? await resetPassword(email, password, confirm) : await logIn(email, password);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push(safeNext(params.get("next")));
  }

  if (!account.ready) {
    return (
      <div className="h-80 animate-pulse rounded-3xl bg-white motion-reduce:animate-none" role="status" aria-live="polite">
        <p className="sr-only">Loading your account</p>
      </div>
    );
  }

  if (account.email) {
    return (
      <section className="rounded-2xl bg-white p-5 shadow-[0_16px_40px_rgba(21,36,51,0.16)] sm:p-6" aria-labelledby="login-title">
        <h1 id="login-title" className="font-serif text-3xl font-semibold leading-tight text-stone-900">
          You&apos;re signed in
        </h1>
        <p className="mt-4 text-base leading-relaxed text-stone-600">
          You&apos;re signed in. Your cards are in your wallet. We&apos;ll never ask for your card number or a bank login.
        </p>
        <Link href="/wallet" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-clay px-5 text-sm font-medium text-white hover:bg-clay-deep">
          Go to your cards
        </Link>
      </section>
    );
  }

  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_16px_40px_rgba(21,36,51,0.16)] sm:p-6" aria-labelledby="login-title">
      <h1 id="login-title" className="font-serif text-3xl font-semibold leading-tight text-stone-900">
        {mode === "reset" ? "Set a new password" : "Sign up or log in"}
      </h1>
      <div className="mt-4 h-1 w-12 rounded-full bg-clay" aria-hidden />
      <p className="mt-4 text-base leading-relaxed text-stone-600">
        {mode === "reset"
          ? "We cannot email a reset link yet. If you signed up in this browser, choose a new password here. We'll never ask for your card number."
          : "Do this before you add cards. We never ask for a card number or a bank login."}
      </p>

      {mode !== "reset" && (
      <div className="mt-5 grid grid-cols-2 gap-1 rounded-2xl bg-stone-100 p-1" role="group" aria-label="Sign up or log in">
        {(
          [
            ["signup", "Sign up"],
            ["login", "Log in"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            onClick={() => {
              setMode(value);
              setError("");
            }}
            className={`min-h-11 rounded-xl py-3 text-sm font-medium ${mode === value ? "bg-clay text-white shadow-sm" : "bg-white text-stone-800 ring-1 ring-stone-300"}`}
          >
            {label}
          </button>
        ))}
      </div>
      )}

      <form onSubmit={onSubmit} noValidate className="ph-no-capture mt-5">
        <label htmlFor="email" className="block text-sm font-medium text-stone-700">
          Email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          aria-invalid={where === "email"}
          aria-describedby={where === "email" ? "email-error" : undefined}
          onChange={(event) => setEmail(event.target.value)}
          className={fieldClass}
        />
        {where === "email" && (
          <p id="email-error" role="alert" className="mt-2 text-sm text-amber-800">
            {error}
          </p>
        )}

        <label htmlFor="password" className="mt-4 block text-sm font-medium text-stone-700">
          {mode === "reset" ? "New password" : "Password"}
        </label>
        <input
          id="password"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          value={password}
          aria-invalid={where === "password"}
          aria-describedby={where === "password" ? "password-error" : undefined}
          onChange={(event) => setPassword(event.target.value)}
          className={fieldClass}
        />
        {mode !== "login" && <p className="mt-1 text-sm text-stone-600">At least 8 characters.</p>}
        {where === "password" && (
          <p id="password-error" role="alert" className="mt-2 text-sm text-amber-800">
            {error}
          </p>
        )}

        {mode !== "login" && (
          <>
            <label htmlFor="confirm" className="mt-4 block text-sm font-medium text-stone-700">
              Repeat password
            </label>
            <input
              id="confirm"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              aria-invalid={where === "confirm"}
              aria-describedby={where === "confirm" ? "confirm-error" : undefined}
              className={fieldClass}
            />
            {where === "confirm" && (
              <p id="confirm-error" role="alert" className="mt-2 text-sm text-amber-800">
                {error}
              </p>
            )}
          </>
        )}

        {where === "form" && (
          <p role="alert" className="mt-4 text-sm text-amber-800">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-clay px-5 text-sm font-medium text-white hover:bg-clay-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay disabled:opacity-60"
        >
          {busy ? "Please wait" : mode === "signup" ? "Create account" : mode === "reset" ? "Save new password" : "Log in"}
        </button>
      </form>

      {mode === "login" && (
        <button
          type="button"
          onClick={() => {
            setMode("reset");
            setError("");
            setPassword("");
            setConfirm("");
          }}
          className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4"
        >
          Forgot your password?
        </button>
      )}
      {mode === "reset" && (
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setError("");
            setPassword("");
            setConfirm("");
          }}
          className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-stone-700 underline decoration-stone-300 underline-offset-4"
        >
          Back to log in
        </button>
      )}

      <p className="mt-5 text-sm leading-relaxed text-stone-600">
        {mode === "reset"
          ? "Anyone using this browser can set a new password for an email saved here. Your password is never sent anywhere."
          : "Your password is never sent anywhere, and it will not follow you to another browser yet. We'll never ask for your card number, your PIN, or a bank login."}
      </p>
    </section>
  );
}
