import { loadData } from "@/lib/data";
import Link from "next/link";
import { Suspense } from "react";
import { ChangeCounting } from "@/components/ConsentBanner";
import HomeIntro from "@/components/HomeIntro";
import ShopSearch from "@/components/ShopSearch";
import SiteHeader from "@/components/SiteHeader";

const steps = [
  {
    title: "Add your cards once",
    body: "Sign up or log in, then tick the cards you own. We only keep the name of the card.",
  },
  {
    title: "Enter the shop",
    body: "Type the shop and the amount. Tick the box if you are paying in a foreign currency.",
  },
  {
    title: "See your best card",
    body: "We show the best card you already own, then the best card overall, and the best card with no fee.",
  },
];

const promises = [
  {
    title: "The maths is shown",
    body: "Cashback, the value of points, and foreign fees, in pounds for this purchase.",
  },
  {
    title: "The source is linked",
    body: "Every rate links to the issuer's page and shows the date we checked it.",
  },
  {
    title: "No card numbers",
    body: "We'll never ask for your card number, your PIN, or a bank login.",
  },
];

function SearchFallback() {
  return (
    <>
      <p className="sr-only">Loading the shop search</p>
      <div className="grid w-full items-start gap-8 px-5 pt-8 pb-2 sm:px-8 sm:pt-10 md:grid-cols-2 md:gap-x-14 lg:pt-12">
        <HomeIntro />
      </div>
    </>
  );
}

export default function Home() {
  const data = loadData();
  return (
    <main className="flex-1 bg-stone-950">
      <a
        href="#shop-search"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-20 focus:rounded-xl focus:bg-white focus:px-4 focus:py-3 focus:text-sm focus:font-medium focus:text-clay"
      >
        Skip to the shop search
      </a>

      <SiteHeader tone="on-clay" />

      <div className="mx-auto w-full max-w-5xl px-3 pt-2 pb-4 sm:px-4 sm:pt-4 sm:pb-10">
        <div className="sheet-in overflow-hidden rounded-2xl bg-white text-stone-900 shadow-[0_16px_40px_rgba(0,0,0,0.28)]">
          <Suspense fallback={<SearchFallback />}>
            <ShopSearch data={data} />
          </Suspense>
        </div>
      </div>

      <section>
        <div className="mx-auto grid max-w-5xl gap-10 px-4 py-12 sm:py-14 lg:grid-cols-2 lg:gap-16">
          <div>
            <h2 className="font-serif text-3xl font-semibold text-white">How it works</h2>
            <ol className="mt-6 space-y-5">
              {steps.map((step, index) => (
                <li key={step.title} className="grid grid-cols-[2rem_1fr] gap-3">
                  <span className="font-serif text-xl font-semibold leading-none text-clay" aria-hidden>
                    {index + 1}
                  </span>
                  <p className="text-pretty text-base leading-relaxed text-white">
                    <span className="font-semibold">{step.title}. </span>
                    {step.body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <h2 className="font-serif text-3xl font-semibold text-white">What we promise</h2>
            <ol className="mt-6 space-y-5">
              {promises.map((item, index) => (
                <li key={item.title} className="grid grid-cols-[2rem_1fr] gap-3">
                  <span className="font-serif text-xl font-semibold leading-none text-clay" aria-hidden>
                    {index + 1}
                  </span>
                  <p className="text-pretty text-base leading-relaxed text-white">
                    <span className="font-semibold">{item.title}. </span>
                    {item.body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/15">
        <div className="mx-auto max-w-5xl px-4 py-10 text-sm leading-relaxed text-white">
          <p>We show the maths and the source. No bank login, no card numbers, ever.</p>
          <p className="mt-1">
            For information only. Not financial advice. Check the card issuer&apos;s terms before relying on a reward rate.
            Where something depends on you (like yearly spend or intro offers), we use the standard, lower figure.
          </p>
          <p className="mt-1">Data updated {data.generatedOn}.</p>
          <p className="mt-4">
            <Link href="/privacy" className="font-medium underline decoration-white/50 underline-offset-4">
              Privacy and cookies
            </Link>
          </p>
          <div className="[&_button]:text-white [&_button]:decoration-white/50">
            <ChangeCounting />
          </div>
        </div>
      </footer>
    </main>
  );
}
