"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ADMIN_PRIVATE_PASSWORD_KEY } from "@/lib/admin-private-session";

type AdminEmailRow = { email: string; fromBootstrap: boolean };
type ManageStatus = "loading" | "password_missing" | "ready";

function subscribePassword() {
  return () => {};
}

function readSavedPassword() {
  try {
    return window.sessionStorage.getItem(ADMIN_PRIVATE_PASSWORD_KEY) ?? "";
  } catch {
    return "";
  }
}

export default function AdminEmails({ signedInEmail }: { signedInEmail: string }) {
  const [status, setStatus] = useState<ManageStatus>("loading");
  const [password, setPassword] = useState("");
  const [emails, setEmails] = useState<AdminEmailRow[] | null>(null);
  const [newEmail, setNewEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const savedPassword = useSyncExternalStore(subscribePassword, readSavedPassword, () => "");
  const triedPassword = useRef("");

  useEffect(() => {
    let cancel = false;
    fetch("/api/admin-emails")
      .then((response) => response.json())
      .then((body: { status?: string }) => {
        if (!cancel) setStatus(body.status === "ready" ? "ready" : "password_missing");
      })
      .catch(() => {
        if (!cancel) setStatus("password_missing");
      });
    return () => {
      cancel = true;
    };
  }, []);

  async function callApi(body: {
    password: string;
    action?: "list" | "add" | "remove";
    email?: string;
  }) {
    const response = await fetch("/api/admin-emails", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, actorEmail: signedInEmail }),
    });
    const payload = (await response.json()) as {
      status?: ManageStatus;
      error?: string;
      emails?: AdminEmailRow[];
    };
    if (payload.status) setStatus(payload.status === "ready" ? "ready" : "password_missing");
    if (!response.ok || !payload.emails) {
      throw new Error(payload.error || "The list could not be updated.");
    }
    return payload.emails;
  }

  async function load(nextPassword: string, remember: boolean) {
    setBusy(true);
    setError("");
    try {
      const rows = await callApi({ password: nextPassword, action: "list" });
      if (remember) window.sessionStorage.setItem(ADMIN_PRIVATE_PASSWORD_KEY, nextPassword);
      setEmails(rows);
    } catch (caught) {
      if (remember) window.sessionStorage.removeItem(ADMIN_PRIVATE_PASSWORD_KEY);
      setEmails(null);
      setError(caught instanceof Error ? caught.message : "The list could not be loaded.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (status !== "ready" || !savedPassword || triedPassword.current === savedPassword) return;
    triedPassword.current = savedPassword;
    let cancel = false;
    void fetch("/api/admin-emails", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: savedPassword, action: "list", actorEmail: signedInEmail }),
    })
      .then(async (response) => {
        const payload = (await response.json()) as { emails?: AdminEmailRow[]; error?: string };
        if (!response.ok || !payload.emails) throw new Error(payload.error || "The list could not be loaded.");
        return payload.emails;
      })
      .then((rows) => {
        if (!cancel) setEmails(rows);
      })
      .catch((caught) => {
        if (!cancel) {
          window.sessionStorage.removeItem(ADMIN_PRIVATE_PASSWORD_KEY);
          setEmails(null);
          setError(caught instanceof Error ? caught.message : "The list could not be loaded.");
        }
      });
    return () => {
      cancel = true;
    };
  }, [status, savedPassword, signedInEmail]);

  async function addEmail() {
    if (!savedPassword && !password) return;
    const nextPassword = savedPassword || password;
    setBusy(true);
    setError("");
    try {
      const rows = await callApi({ password: nextPassword, action: "add", email: newEmail });
      if (!savedPassword) window.sessionStorage.setItem(ADMIN_PRIVATE_PASSWORD_KEY, nextPassword);
      setEmails(rows);
      setNewEmail("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The address could not be added.");
    } finally {
      setBusy(false);
    }
  }

  async function removeEmail(email: string) {
    const nextPassword = savedPassword || password;
    if (!nextPassword) return;
    setBusy(true);
    setError("");
    try {
      const rows = await callApi({ password: nextPassword, action: "remove", email });
      setEmails(rows);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The address could not be removed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-8 rounded-3xl bg-white p-5 ring-1 ring-stone-200 sm:p-6" aria-labelledby="admin-emails-title">
      <h2 id="admin-emails-title" className="text-xl font-semibold tracking-tight">
        Admins
      </h2>
      <div className="mt-4 h-1 w-12 rounded-full bg-clay" aria-hidden />
      <p className="mt-4 text-base leading-relaxed text-stone-600">
        These email addresses can open the admin page. The list stays private. It is not shown in the public website files.
      </p>

      {status === "loading" && <div className="mt-5 h-20 animate-pulse rounded-2xl bg-paper motion-reduce:animate-none" aria-hidden />}

      {status === "password_missing" && (
        <p className="mt-4 text-base font-medium text-stone-800">
          The private password is missing, or it is shorter than 12 characters, so this list stays hidden. Use the same password as the live site numbers.
        </p>
      )}

      {status === "ready" && !emails && savedPassword && !error && (
        <div className="mt-5 h-20 animate-pulse rounded-2xl bg-paper motion-reduce:animate-none" aria-hidden />
      )}

      {status === "ready" && !emails && (!savedPassword || error) && (
        <form
          className="mt-5"
          onSubmit={(event) => {
            event.preventDefault();
            void load(password, true);
          }}
        >
          <label htmlFor="admin-emails-password" className="block text-sm font-medium text-stone-700">
            Private password
          </label>
          <input
            id="admin-emails-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-2 w-full rounded-2xl border border-line bg-stone-50 px-4 py-3 text-base outline-none focus:border-stone-800 focus:bg-white focus:ring-4 focus:ring-stone-100"
          />
          {error && <p className="mt-2 text-sm text-amber-800">{error}</p>}
          <button
            type="submit"
            disabled={busy || password.length === 0}
            className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-clay px-5 text-sm font-medium text-white hover:bg-clay-deep disabled:opacity-60"
          >
            {busy ? "Loading…" : "Show the list"}
          </button>
        </form>
      )}

      {emails && (
        <div className="mt-5">
          <p className="text-sm leading-relaxed text-stone-600">
            Adding someone lets them open the admin page after they sign up with that email. It does not create their account for them.
          </p>
          <ul className="mt-4 divide-y divide-stone-100 rounded-2xl border border-stone-200">
            {emails.map((row) => (
              <li key={row.email} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium">{row.email}</p>
                  {row.fromBootstrap && (
                    <p className="text-sm text-stone-500">From the Vercel bootstrap list. Remove it in Vercel to drop access.</p>
                  )}
                </div>
                {!row.fromBootstrap && (
                  <button
                    type="button"
                    disabled={busy || emails.length <= 1}
                    onClick={() => void removeEmail(row.email)}
                    className="text-sm font-medium text-amber-900 underline decoration-amber-600/50 underline-offset-4 disabled:opacity-50"
                  >
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
          <AddAdminForm busy={busy} newEmail={newEmail} setNewEmail={setNewEmail} onAdd={() => void addEmail()} />
          {error && <p className="mt-3 text-sm text-amber-800">{error}</p>}
        </div>
      )}
    </section>
  );
}

function AddAdminForm({
  busy,
  newEmail,
  setNewEmail,
  onAdd,
}: {
  busy: boolean;
  newEmail: string;
  setNewEmail: (value: string) => void;
  onAdd: () => void;
}) {
  return (
    <form
      className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
      onSubmit={(event) => {
        event.preventDefault();
        onAdd();
      }}
    >
      <div className="min-w-0 flex-1">
        <label htmlFor="admin-emails-add" className="block text-sm font-medium text-stone-700">
          Add an email
        </label>
        <input
          id="admin-emails-add"
          type="email"
          autoComplete="email"
          value={newEmail}
          onChange={(event) => setNewEmail(event.target.value)}
          className="mt-2 w-full rounded-2xl border border-line bg-stone-50 px-4 py-3 text-base outline-none focus:border-stone-800 focus:bg-white focus:ring-4 focus:ring-stone-100"
        />
      </div>
      <button
        type="submit"
        disabled={busy || newEmail.trim().length === 0}
        className="inline-flex min-h-11 items-center rounded-xl bg-clay px-5 text-sm font-medium text-white hover:bg-clay-deep disabled:opacity-60"
      >
        Add
      </button>
    </form>
  );
}