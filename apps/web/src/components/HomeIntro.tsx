const points = [
  {
    label: "Maths in pounds",
    icon: <span className="font-serif text-base leading-none">£</span>,
  },
  {
    label: "Source and date",
    icon: (
      <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none">
        <rect x="2" y="3" width="12" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
        <path stroke="currentColor" strokeWidth="1.4" d="M2 6.5h12M5 1.5v2.5M11 1.5v2.5" />
      </svg>
    ),
  },
  {
    label: "No card numbers",
    icon: (
      <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="none">
        <rect x="2.5" y="3.5" width="11" height="9" rx="1.6" stroke="currentColor" strokeWidth="1.4" />
        <path stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" d="M2.5 6.5h11M5 10h3" />
      </svg>
    ),
  },
];

export function HomePoints() {
  return (
    <ul className="grid grid-cols-3 overflow-hidden rounded-xl border border-stone-200 bg-stone-50">
      {points.map((point, index) => (
        <li key={point.label} className={`flex min-w-0 flex-col gap-2 px-2.5 py-3 sm:flex-row sm:items-center sm:gap-2.5 sm:px-3 ${index > 0 ? "border-l border-stone-200" : ""}`}>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white text-clay ring-1 ring-stone-200">
            {point.icon}
          </span>
          <span className="min-w-0 text-sm font-medium leading-snug text-stone-900">{point.label}</span>
        </li>
      ))}
    </ul>
  );
}

export default function HomeIntro() {
  return (
    <div className="max-w-xl md:pt-1">
      <h1 className="text-balance font-serif text-4xl font-semibold leading-[1.05] tracking-tight text-stone-950 sm:text-5xl">
        The best card for every purchase.
      </h1>
      <p className="mt-4 max-w-md text-pretty text-lg leading-relaxed text-stone-700">
        Type a shop and an amount. We show which card pays you the most.
      </p>
      <p className="mt-3 max-w-md text-pretty text-base leading-relaxed text-stone-600">
        We&apos;ll never ask for your card number, your PIN, or a bank login.
      </p>
    </div>
  );
}
