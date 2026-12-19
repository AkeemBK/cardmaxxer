import type { Metadata } from "next";
import Link from "next/link";
import { PageFrame } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Privacy and cookies · Cardmaxxer",
  description: "What Cardmaxxer stores, and what visit counting does if you allow cookies.",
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
            If you create an account, we store your email, first name, last name, wallet, points balances, point values, and personalised offers. This is stored in the UK, in our Supabase project in London. The password is stored by that account service, not as the password itself on this page.
          </p>
          <p>
            You can ask to see or delete your account data. Until a contact address is published, ask a founder. We will not use your details for anything other than running your account and, if you allow it, linking a signed-in email to visit counts.
          </p>
          <p>
            If you click Accept on the cookie banner, the live site can count the page you open, the shop you look up, and the card that came out top. It can also record clicks, with anything you type hidden, including passwords and email addresses in a box. If you are signed in, the email on the account can be linked to that count. This uses PostHog, stored in the EU. Until that tool is connected in the site settings, nothing is sent.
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
