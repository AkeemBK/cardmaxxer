import type { Metadata } from "next";
import Link from "next/link";
import { PageFrame } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Privacy and cookies · Cardmaxxer",
  description: "What Cardmaxxer stores on your device, and what visit counting does if you allow cookies.",
};

export default function PrivacyPage() {
  return (
    <PageFrame>
      <article className="rounded-2xl bg-white p-5 ring-1 ring-stone-200 sm:p-6">
        <h1 className="font-serif text-3xl font-semibold leading-tight text-stone-950">Privacy and cookies</h1>
        <div className="mt-4 h-1 w-12 rounded-full bg-clay" aria-hidden />
        <div className="mt-5 space-y-4 text-base leading-relaxed text-stone-700">
          <p>Cardmaxxer does not ask for a card number, a bank login, or a statement. A wallet is a list of card names you tick yourself.</p>
          <p>
            Your sign-up, password, cards, points balances, and personalised offers stay in this browser. They are not sent to us. The password is stored only as a scrambled code on this device. Another phone will not see them until a shared account store is connected.
          </p>
          <p>
            If you click Accept on the cookie banner, the live site can count the page you open, the shop you look up, whether that search was in a foreign currency, the card that came out top, and whether the visit was on a phone or a computer. It can also record clicks and scrolls, with anything you type hidden, including passwords and email addresses in a box. Points balances on the page are hidden in a recording. If you are signed in, the email on this device can be linked to that count. If you sign in with the same email on a phone and a laptop, those visits can be counted as one person, and as two devices. This uses PostHog, stored in the EU. Recordings are kept for 30 days on the free plan. Until that tool is connected in the site settings, nothing is sent.
          </p>
          <p>If you click Reject, the site still works. We do not set an analytics cookie, we do not record clicks, and we do not link your email.</p>
          <p>You can change that choice later with Change cookie choice at the bottom of a page. That choice is saved on this device only.</p>
          <p>
            This page describes what the site does today. It is not a lawyer&apos;s privacy policy. Before the site is shared widely, the founders should have it checked, name a contact for access and deletion requests, and register with the ICO if the fee applies.
          </p>
          <p>
            <Link href="/" className="font-medium text-clay-ink underline decoration-clay/40 underline-offset-4">
              Back to search
            </Link>
          </p>
        </div>
      </article>
    </PageFrame>
  );
}
