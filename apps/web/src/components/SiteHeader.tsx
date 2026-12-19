"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { logOut, useAccount } from "@/lib/account";
import { useAdmin } from "@/lib/admin";
import { ChangeCounting } from "@/components/ConsentBanner";

function Logo() {
  return (
    <svg aria-hidden viewBox="0 0 40 40" className="size-10 shrink-0 text-clay">
      <rect width="40" height="40" rx="12" fill="currentColor" />
      <g clipPath="url(#cardmaxxer-mark)">
        <rect width="22" height="14" x="-11" y="-7" rx="2.2" fill="#fff" fillOpacity="0.45" transform="translate(17 23) rotate(-16)" />
        <g transform="translate(23.5 20.5) rotate(10)">
          <rect width="22" height="14" x="-11" y="-7" rx="2.2" fill="#fff" />
          <rect width="4.6" height="3.2" x="-8.4" y="-4.2" rx="0.7" fill="currentColor" />
        </g>
      </g>
      <defs>
        <clipPath id="cardmaxxer-mark">
          <rect width="40" height="40" rx="12" />
        </clipPath>
      </defs>
    </svg>
  );
}

export default function SiteHeader({ tone = "paper" }: { tone?: "paper" | "on-clay" }) {
  const account = useAccount();
  const admin = useAdmin(account.email);
  const pathname = usePathname();
  const router = useRouter();
  const onClay = tone === "on-clay";

  async function onLogOut() {
    await logOut();
    if (pathname === "/wallet" || pathname === "/admin") router.push("/");
  }

  const walletClass = onClay
    ? "inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-medium text-clay hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    : "inline-flex min-h-11 items-center rounded-xl bg-clay px-4 text-sm font-medium text-white hover:bg-clay-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay";
  const quietClass = onClay
    ? "inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-white underline decoration-white/70 underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    : "inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-stone-700 underline decoration-stone-300 underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay";

  return (
    <header className={onClay ? "relative z-20" : "relative z-20 border-b border-stone-200 bg-white"}>
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className={`flex items-center gap-3 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${onClay ? "focus-visible:outline-white" : "focus-visible:outline-clay"}`}
          >
            <span className={onClay ? "rounded-xl bg-white p-0.5" : undefined}>
              <Logo />
            </span>
            <span className={`text-lg font-semibold tracking-tight ${onClay ? "text-white" : "text-stone-900"}`}>Cardmaxxer</span>
          </Link>
        </div>
        {account.ready ? (
          account.email ? (
            <nav aria-label="Account" className="flex items-center gap-1">
              {admin.ready && admin.admin && (
                <Link href="/admin" className={quietClass} aria-current={pathname === "/admin" ? "page" : undefined}>
                  Admin
                </Link>
              )}
              <Link
                href="/wallet"
                className={pathname === "/wallet" ? quietClass : walletClass}
                aria-current={pathname === "/wallet" ? "page" : undefined}
              >
                Your wallet
              </Link>
              <button type="button" onClick={onLogOut} className={quietClass}>
                Log out
              </button>
            </nav>
          ) : pathname === "/login" ? null : (
            <Link href="/login" className={walletClass}>
              Sign up or log in
            </Link>
          )
        ) : (
          <span className="inline-flex min-h-11 min-w-36" aria-hidden />
        )}
      </div>
    </header>
  );
}

export function PageFrame({ children }: { children: ReactNode }) {
  return (
    <main className="flex-1 bg-paper">
      <div className="bg-stone-950">
        <SiteHeader tone="on-clay" />
      </div>
      <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-10">
        {children}
        <ChangeCounting />
        <p className="mt-2">
          <Link href="/privacy" className="inline-flex min-h-11 items-center text-sm font-medium text-stone-700 underline decoration-stone-300 underline-offset-4">
            Privacy and cookies
          </Link>
        </p>
      </div>
    </main>
  );
}
