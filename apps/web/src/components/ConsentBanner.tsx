"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { analyticsReadyOnThisSite, capturePageview, startAnalytics, stopAnalytics } from "@/lib/analytics";
import { forgetConsent, setConsent, useConsent } from "@/lib/consent";

function subscribe() {
  return () => {};
}

export default function ConsentBanner() {
  const consent = useConsent();
  const pathname = usePathname();
  const onBrowser = useSyncExternalStore(subscribe, () => true, () => false);

  useEffect(() => {
    if (!onBrowser || consent !== "yes") return;
    let cancel = false;
    void startAnalytics().then(() => {
      if (!cancel) capturePageview();
    });
    return () => {
      cancel = true;
    };
  }, [onBrowser, consent, pathname]);

  if (!onBrowser || !analyticsReadyOnThisSite() || consent !== "unknown") return null;

  return (
    <div className="consent-in fixed inset-x-0 bottom-0 z-40 p-4">
      <section
        aria-labelledby="count-title"
        className="mx-auto flex max-w-3xl flex-col gap-4 rounded-3xl bg-white p-5 shadow-[0_16px_40px_rgba(21,36,51,0.16)] ring-1 ring-stone-200 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <h2 id="count-title" className="text-base font-semibold">
            May we count your visit?
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            We use the count to see which shops people look up, which card comes out top, and which country the visit came from. If you sign in, we use your email only to link that counted activity to your account; we never collect card numbers.
          </p>
        </div>
        <div className="flex shrink-0 gap-3">
          <button
            type="button"
            onClick={() => declineCounting()}
            className="inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-medium text-stone-700 ring-1 ring-stone-300 hover:bg-stone-50"
          >
            No thanks
          </button>
          <button
            type="button"
            onClick={() => {
              setConsent("yes");
              void startAnalytics();
            }}
            className="inline-flex min-h-11 items-center rounded-xl bg-clay px-4 text-sm font-medium text-white hover:bg-clay-deep"
          >
            Allow counting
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
  if (!onBrowser || !analyticsReadyOnThisSite() || consent === "unknown") return null;
  return (
    <button
      type="button"
      onClick={() => forgetConsent()}
      className="mt-6 inline-flex min-h-11 items-center text-sm font-medium text-stone-700 underline decoration-stone-300 underline-offset-4"
    >
      Change visit counting
    </button>
  );
}
