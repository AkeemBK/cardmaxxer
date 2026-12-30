"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAccount } from "@/lib/account";
import { capturePageview, linkAccountEmail, setClickRecording, startAnalytics, stopAnalytics, unlinkAccount } from "@/lib/analytics";
import { forgetConsent, setConsent, useConsent } from "@/lib/consent";

function subscribe() {
  return () => {};
}

export default function ConsentBanner() {
  const consent = useConsent();
  const pathname = usePathname();
  const account = useAccount();
  const onBrowser = useSyncExternalStore(subscribe, () => true, () => false);
  const linked = useRef(false);

  useEffect(() => {
    if (!onBrowser || consent !== "yes") return;
    let cancel = false;
    void startAnalytics().then(() => {
      if (cancel) return;
      const hide = pathname.startsWith("/admin") || pathname.startsWith("/login");
      setClickRecording(!hide);
      if (!hide) capturePageview();
      if (account.email) {
        linked.current = true;
        linkAccountEmail(account.email);
      } else if (linked.current) {
        linked.current = false;
        unlinkAccount();
      }
    });
    return () => {
      cancel = true;
    };
  }, [onBrowser, consent, pathname, account.email]);

  if (!onBrowser || consent !== "unknown") return null;

  return (
    <div className="consent-in fixed inset-x-0 bottom-0 z-40 p-4">
      <section
        aria-labelledby="cookie-title"
        className="mx-auto flex max-w-3xl flex-col gap-4 rounded-2xl bg-white p-5 shadow-[0_16px_40px_rgba(21,36,51,0.16)] ring-1 ring-stone-200 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <h2 id="cookie-title" className="text-base font-semibold text-stone-950">
            Cookies on this site
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-700">
            If you allow cookies, we count visits, record clicks, and can link the email you used to sign in. We never collect a card number. Anything you type, including a password, is hidden in a recording.{" "}
            <Link href="/privacy" className="font-medium text-clay-ink underline decoration-clay/40 underline-offset-4">
              Privacy and cookies
            </Link>
          </p>
        </div>
        <div className="flex shrink-0 gap-3">
          <button
            type="button"
            onClick={() => declineCounting()}
            className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-medium text-stone-900 ring-1 ring-stone-300 hover:bg-stone-50"
          >
            Reject
          </button>
          <button
            type="button"
            onClick={() => {
              setConsent("yes");
              void startAnalytics();
            }}
            className="inline-flex min-h-11 items-center rounded-xl bg-clay px-4 text-sm font-medium text-white hover:bg-clay-deep"
          >
            Accept
          </button>
        </div>
      </section>
    </div>
  );
}

export function declineCounting() {
  setConsent("no");
  stopAnalytics();
}

export function ChangeCounting() {
  const consent = useConsent();
  const onBrowser = useSyncExternalStore(subscribe, () => true, () => false);
  if (!onBrowser || consent === "unknown") return null;
  return (
    <button
      type="button"
      onClick={() => forgetConsent()}
      className="mt-6 inline-flex min-h-11 items-center text-sm font-medium text-stone-700 underline decoration-stone-300 underline-offset-4"
    >
      Change cookie choice
    </button>
  );
}
