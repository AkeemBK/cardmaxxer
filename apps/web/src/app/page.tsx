import { loadData } from "@/lib/data";
import ShopSearch from "@/components/ShopSearch";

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

const steps = [
  {
    title: "Add your cards once",
    body: "Tick the cards you own. They stay on this device, so you do not pick them again.",
  },
  {
    title: "Enter the shop",
    body: "Type the shop and the amount. Say yes if you are paying in a foreign currency.",
  },
  {
    title: "See your best card",
    body: "We show the best overall card, the best card with no fee, and the best one you already saved.",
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
    body: "Your list of cards stays on this device. We never ask for a card number.",
  },
];

function Divider({ light = false }: { light?: boolean }) {
  return <div className={`mt-5 h-1 w-12 rounded-full ${light ? "bg-white" : "bg-clay"}`} aria-hidden />;
}

const heroPoints = ["Maths in pounds", "Source and date", "Saved on this device"];

function HeroFan() {
  return (
    <svg
      aria-hidden
      viewBox="30 24 240 165"
      className="pointer-events-none absolute top-16 hidden lg:block"
      style={{ left: "calc(50% + 22rem)", width: "min(17rem, calc(50vw - 24rem))" }}
    >
      <g transform="translate(36 78) rotate(-16)">
        <rect width="168" height="106" rx="16" fill="#fff" fillOpacity="0.16" />
      </g>
      <g transform="translate(58 58) rotate(-4)">
        <rect width="168" height="106" rx="16" fill="#fff" fillOpacity="0.34" />
      </g>
      <g transform="translate(78 36) rotate(10)">
        <rect width="168" height="106" rx="16" fill="#fff" />
        <rect width="32" height="22" x="18" y="22" rx="4" fill="#155eef" />
        <rect width="78" height="8" x="18" y="74" rx="4" fill="#155eef" fillOpacity="0.22" />
        <rect width="48" height="8" x="104" y="74" rx="4" fill="#155eef" fillOpacity="0.12" />
      </g>
    </svg>
  );
}

export default function Home() {
  const data = loadData();
  return (
    <main className="flex-1">
      <a
        href="#shop-search"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-20 focus:rounded-xl focus:bg-white focus:px-4 focus:py-3 focus:text-sm focus:font-medium focus:text-clay"
      >
        Skip to the shop search
      </a>

      <section className="relative overflow-hidden bg-clay px-4 text-white">
        <div className="pointer-events-none absolute -top-32 -left-24 size-80 rounded-full bg-white/10" aria-hidden />
        <div className="pointer-events-none absolute -right-16 -bottom-24 size-80 rounded-full bg-[#0c3ec4]" aria-hidden />
        <HeroFan />
        <div className="relative mx-auto max-w-2xl pt-8 pb-24 sm:pt-12 sm:pb-28">
          <header className="flex items-center gap-3">
            <span className="rounded-2xl bg-white p-1 shadow-[0_8px_24px_rgba(12,22,34,0.18)]">
              <Logo />
            </span>
            <p className="text-lg font-semibold tracking-tight">Cardmaxxer</p>
          </header>
          <Divider light />
          <p className="mt-6 text-sm font-medium">For any UK shop</p>
          <h1 className="mt-4 max-w-xl text-5xl font-semibold tracking-tight sm:text-6xl sm:leading-none">
            The best card for every purchase.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed">
            Type a shop and an amount. We show which card pays you the most.
          </p>
          <ul className="mt-6 flex max-w-xl flex-wrap gap-2">
            {heroPoints.map((point) => (
              <li key={point} className="rounded-full bg-white px-3 py-1.5 text-sm font-medium text-clay">
                {point}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div id="shop-search" className="scroll-mt-6 px-4">
        <ShopSearch data={data} />
      </div>

      <section className="mt-16 border-t-4 border-clay bg-white" aria-labelledby="how-heading">
        <div className="mx-auto max-w-5xl px-4 py-12 sm:py-16">
          <h2 id="how-heading" className="text-2xl font-semibold tracking-tight">
            How it works
          </h2>
          <Divider />
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="rounded-3xl bg-paper p-5 ring-1 ring-stone-200">
                <span className="flex size-8 items-center justify-center rounded-full bg-clay text-sm font-medium text-white" aria-hidden>
                  {index + 1}
                </span>
                <h3 className="mt-4 text-base font-semibold">{step.title}</h3>
                <p className="mt-2 text-base leading-relaxed text-stone-600">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-t-4 border-clay" aria-labelledby="promise-heading">
        <div className="mx-auto max-w-5xl px-4 py-12 sm:py-16">
          <h2 id="promise-heading" className="text-2xl font-semibold tracking-tight">
            What we promise
          </h2>
          <Divider />
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {promises.map((item) => (
              <li key={item.title} className="rounded-3xl bg-white p-5 ring-1 ring-stone-200">
                <h3 className="text-base font-semibold">{item.title}</h3>
                <p className="mt-2 text-base leading-relaxed text-stone-600">{item.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <footer className="border-t-4 border-clay">
        <div className="mx-auto max-w-5xl px-4 py-8 text-xs leading-relaxed text-stone-500">
          <p>We show the maths and the source. No bank login, no card numbers, ever.</p>
          <p className="mt-1">
            Rates come from issuers&apos; public pages; check the source before you rely on them. Where something depends on
            you (like yearly spend or intro offers), we use the standard, lower figure. This isn&apos;t financial advice.
          </p>
          <p className="mt-1">Data updated {data.generatedOn}.</p>
        </div>
      </footer>
    </main>
  );
}
