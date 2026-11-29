"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { logIn, safeNext, signUp } from "@/lib/account";

const fieldClass =
  "mt-2 w-full rounded-2xl border border-line bg-stone-50 px-4 py-3.5 text-base outline-none placeholder:text-stone-500 focus:border-stone-800 focus:bg-white focus:ring-4 focus:ring-stone-100";

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<"signup" | "login">(params.get("mode") === "login" ? "login" : "signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    const result = mode === "signup" ? await signUp(email, password, confirm) : await logIn(email, password);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push(safeNext(params.get("next")));
  }

  return (
    <section className="rounded-3xl bg-white p-5 shadow-[0_16px_40px_rgba(21,36,51,0.16)] ring-1 ring-stone-200 sm:p-6" aria-labelledby="login-title">
      <h1 id="login-title" className="text-3xl font-semibold tracking-tight text-stone-900">
        Sign up or log in
      </h1>
      <div className="mt-4 h-1 w-12 rounded-full bg-clay" aria-hidden />
      <p className="mt-4 text-base leading-relaxed text-stone-600">
        Do this before you add cards. We never ask for a card number or a bank login.
      </p>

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
            className={`rounded-xl py-3 text-sm font-medium ${mode === value ? "bg-clay text-white shadow-sm" : "text-stone-600"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} noValidate className="mt-5">
        <label htmlFor="email" className="block text-sm font-medium text-stone-700">
          Email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className={fieldClass}
        />

        <label htmlFor="password" className="mt-4 block text-sm font-medium text-stone-700">
          Password
        </label>
        <input
          id="password"
          type="password"
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className={fieldClass}
        />
        {mode === "signup" && <p className="mt-1 text-xs text-stone-500">At least 8 characters.</p>}

        {mode === "signup" && (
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
              className={fieldClass}
            />
          </>
        )}

        {error && (
          <p role="alert" className="mt-4 text-sm text-amber-800">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-clay px-5 text-sm font-medium text-white hover:bg-clay-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay disabled:opacity-60"
        >
          {busy ? "Please wait" : mode === "signup" ? "Create account" : "Log in"}
        </button>
      </form>

      <p className="mt-5 text-sm leading-relaxed text-stone-600">
        This account stays on this device. We do not send your email or password anywhere. It works on this phone or computer only.
      </p>
    </section>
  );
}
