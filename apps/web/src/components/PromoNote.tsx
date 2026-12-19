import { fmtPounds } from "@engine";
import { formatPromoOffer, promoKind, promoReminderSentence, promoValuePounds, type PersonalPromo } from "@/lib/access-rules";

export default function PromoNote({
  promos,
  cardNames,
  today,
  amount,
}: {
  promos: PersonalPromo[];
  cardNames: Map<string, string>;
  today: string;
  amount: number;
}) {
  if (promos.length === 0) return null;
  return (
    <section className="mt-8 border-t border-stone-200 pt-6" aria-label="Personalised offers on other cards">
      <h2 className="text-base font-semibold text-stone-950">Also on your other cards</h2>
      <ul className="mt-2">
        {promos.map((promo) => {
          const points = promoKind(promo) === "points";
          const value = points ? null : promoValuePounds(amount, promo.percent);
          return (
            <li key={promo.id} className="flex items-start justify-between gap-4 border-b border-stone-200 py-4 last:border-b-0">
              <div className="min-w-0">
                <p className="font-medium leading-snug text-stone-950">{cardNames.get(promo.cardId) ?? "This card"}</p>
                <p className="mt-1 text-sm leading-relaxed text-stone-700">
                  {promoReminderSentence({ kind: promoKind(promo), percent: promo.percent, expiresOn: promo.expiresOn, today })}
                </p>
              </div>
              <p className="font-serif text-2xl font-semibold tracking-tight text-stone-950 tabular-nums">
                {points ? formatPromoOffer(promo) : value === null ? "Unknown" : fmtPounds(value)}
              </p>
            </li>
          );
        })}
      </ul>
      <p className="text-sm leading-relaxed text-stone-600">Not included in which card wins.</p>
    </section>
  );
}
