"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { saveNewPassword } from "@/lib/account";

const fieldClass =
  "mt-2 w-full rounded-2xl border border-line bg-stone-50 px-4 py-3.5 text-base outline-none placeholder:text-stone-500 focus:border-stone-800 focus:bg-white focus:ring-4 focus:ring-stone-100";

export default function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    const result = await saveNewPassword(password, confirm);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push("/wallet");
  }

  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_16px_40px_rgba(21,36,51,0.16)] sm:p-6" aria-labelledby="reset-title">
      <h1 id="reset-title" className="font-serif text-3xl font-semibold leading-tight text-stone-900">
        Choose a new password
      </h1>
      <div className="mt-4 h-1 w-12 rounded-full bg-clay" aria-hidden />
      <p className="mt-4 text-base leading-relaxed text-stone-600">
        Use the link from your email, then type a new password. We&apos;ll never ask for your card number.
      </p>
      <form onSubmit={onSubmit} noValidate className="ph-no-capture mt-5">
        <label htmlFor="password" className="block text-sm font-medium text-stone-700">
          New password
        </label>
        <input
          id="password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className={fieldClass}
        />
        <p className="mt-1 text-sm text-stone-600">At least 8 characters.</p>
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
        {error && (
          <p role="alert" className="mt-4 text-sm text-amber-800">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-clay px-5 text-sm font-medium text-white hover:bg-clay-deep disabled:opacity-60"
        >
          {busy ? "Please wait" : "Save new password"}
        </button>
      </form>
    </section>
  );
}
