"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { Merchant } from "@engine";
import ShopLogo from "@/components/ShopLogo";
import {
  daysLeftLabel,
  formatPromoOffer,
  promoIssueMessage,
  promoKind,
  type PersonalPromo,
  type PromoInput,
  type PromoIssue,
  type PromoKind,
} from "@/lib/access-rules";

type Draft = {
  editingId: string | null;
  shopText: string;
  merchantId: string | null;
  kind: PromoKind;
  percent: string;
  expiresOn: string;
};

/** Five or more offers fold to the three ending soonest, so a full wallet stays scannable. */
const OFFERS_FOLDED = 3;

export default function CardPromos({
  cardId,
  merchants,
  promos,
  today,
  onSave,
  onRemove,
}: {
  cardId: string;
  merchants: Merchant[];
  promos: PersonalPromo[];
  today: string | null;
  onSave: (input: PromoInput, editingId?: string | null) => PromoIssue | null;
  onRemove: (id: string) => PromoIssue | null;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [listOpen, setListOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [offersOpen, setOffersOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  const named = useMemo(() => merchants.filter((merchant) => merchant.name), [merchants]);
  const sorted = useMemo(() => {
    if (!today) return promos;
    return [...promos].sort((a, b) => {
      const left = a.expiresOn ?? "9999-99-99";
      const right = b.expiresOn ?? "9999-99-99";
      if (left !== right) return left.localeCompare(right);
      const aName = named.find((merchant) => merchant.id === a.merchantId)?.name ?? "";
      const bName = named.find((merchant) => merchant.id === b.merchantId)?.name ?? "";
      return aName.localeCompare(bName, "en-GB");
    });
  }, [named, promos, today]);

  const suggestions = useMemo(() => {
    const query = draft?.shopText.trim().toLowerCase() ?? "";
    if (query.length < 2 || draft?.merchantId) return [];
    const starts = named.filter((merchant) => merchant.name?.toLowerCase().startsWith(query));
    const contains = named.filter((merchant) => !merchant.name?.toLowerCase().startsWith(query) && merchant.name?.toLowerCase().includes(query));
    return [...starts, ...contains].slice(0, 8);
  }, [draft?.merchantId, draft?.shopText, named]);

  useEffect(() => {
    if (!listOpen) return;
    function onPointer(event: MouseEvent) {
      if (!boxRef.current?.contains(event.target as Node)) setListOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, [listOpen]);

  if (!today) return null;

  function shopName(merchantId: string) {
    return named.find((merchant) => merchant.id === merchantId)?.name ?? "Shop no longer on the list";
  }

  function shopGroup(merchantId: string) {
    return named.find((merchant) => merchant.id === merchantId)?.group ?? null;
  }

  function openAdd() {
    setError("");
    setNotice("");
    setOffersOpen(true);
    setDraft({ editingId: null, shopText: "", merchantId: null, kind: "cashback", percent: "", expiresOn: "" });
    setListOpen(false);
  }

  function openEdit(promo: PersonalPromo) {
    setError("");
    setNotice("");
    setDraft({
      editingId: promo.id,
      shopText: shopName(promo.merchantId),
      merchantId: promo.merchantId,
      kind: promoKind(promo),
      percent: String(promo.percent),
      expiresOn: promo.expiresOn ?? "",
    });
    setListOpen(false);
  }

  function choose(merchant: Merchant) {
    setDraft((current) => (current ? { ...current, shopText: merchant.name ?? "", merchantId: merchant.id } : current));
    setListOpen(false);
    setError("");
  }

  function exactShop(text: string) {
    const query = text.trim().toLowerCase();
    const matches = named.filter((merchant) => merchant.name?.toLowerCase() === query);
    return matches.length === 1 ? matches[0] : null;
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (!draft) return;
    const chosen = draft.merchantId ? named.find((merchant) => merchant.id === draft.merchantId) : exactShop(draft.shopText);
    if (!chosen) {
      setError(draft.shopText.trim() ? promoIssueMessage("unknown_shop") : promoIssueMessage("shop_required"));
      return;
    }
    const match = draft.percent.trim().match(/^\d+(\.\d{1,2})?$/);
    const percent = match ? Number(match[0]) : NaN;
    if (!match || !Number.isFinite(percent)) {
      setError(promoIssueMessage(draft.kind === "points" ? "multiplier" : "percent"));
      return;
    }
    const issue = onSave(
      {
        cardId,
        merchantId: chosen.id,
        kind: draft.kind,
        percent,
        expiresOn: draft.expiresOn.trim() || null,
      },
      draft.editingId,
    );
    if (issue) {
      setError(promoIssueMessage(issue));
      return;
    }
    setNotice(`Saved ${formatPromoOffer({ kind: draft.kind, percent })} at ${chosen.name}.`);
    setDraft(null);
    setListOpen(false);
  }

  function remove(promo: PersonalPromo) {
    const issue = onRemove(promo.id);
    setError(issue ? promoIssueMessage(issue) : "");
    if (!issue) {
      setNotice(`Removed ${shopName(promo.merchantId)}.`);
      if (draft?.editingId === promo.id) setDraft(null);
    }
  }

  const folded = sorted.length > OFFERS_FOLDED + 1;
  const visible = folded && !showAll ? sorted.slice(0, OFFERS_FOLDED) : sorted;
  const form = draft ? (
        <form onSubmit={save} className="mt-3 rounded-xl bg-stone-50 p-3">
          <div ref={boxRef} className="relative">
            <label htmlFor={`promo-shop-${cardId}`} className="block text-sm font-medium text-stone-700">
              Shop
            </label>
            <div className="mt-2 flex items-center gap-2">
              {draft.merchantId && <ShopLogo id={draft.merchantId} name={draft.shopText} />}
            <input
              id={`promo-shop-${cardId}`}
              type="text"
              autoComplete="off"
              placeholder="Start typing, for example Tesco"
              value={draft.shopText}
              onChange={(event) => {
                setError("");
                setListOpen(true);
                setActive(0);
                setDraft({ ...draft, shopText: event.target.value, merchantId: null });
              }}
              onFocus={() => setListOpen(true)}
              onKeyDown={(event) => {
                if (!listOpen || suggestions.length === 0) return;
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setActive((item) => (item + 1) % suggestions.length);
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();
                  setActive((item) => (item - 1 + suggestions.length) % suggestions.length);
                } else if (event.key === "Enter" && suggestions[active]) {
                  event.preventDefault();
                  choose(suggestions[active]);
                } else if (event.key === "Escape") {
                  setListOpen(false);
                }
              }}
              className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-base outline-none focus:border-clay focus:ring-2 focus:ring-clay/20"
            />
            </div>
            {listOpen && draft.shopText.trim().length >= 2 && !draft.merchantId && (
              <ul className="absolute z-10 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-stone-200 bg-white shadow-lg">
                {suggestions.length === 0 && <li className="px-3 py-3 text-sm text-stone-500">No shops found.</li>}
                {suggestions.map((merchant, index) => (
                  <li key={merchant.id}>
                    <button
                      type="button"
                      onClick={() => choose(merchant)}
                      className={`flex w-full items-center gap-3 px-3 py-2.5 text-left ${index === active ? "bg-stone-100" : "hover:bg-stone-50"}`}
                    >
                      <ShopLogo id={merchant.id} name={merchant.name} />
                      <span className="min-w-0">
                        <span className="font-medium text-stone-900">{merchant.name}</span>
                        {merchant.group && <span className="text-sm text-stone-500"> · {merchant.group}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-white p-1 ring-1 ring-stone-200" role="group" aria-label="Offer type">
            {(
              [
                ["cashback", "Cashback"],
                ["points", "Points multiplier"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={draft.kind === value}
                onClick={() => {
                  setError("");
                  setDraft({ ...draft, kind: value });
                }}
                className={`min-h-11 rounded-lg px-2 text-sm font-medium ${draft.kind === value ? "bg-clay text-white" : "text-stone-700"}`}
              >
                {label}
              </button>
            ))}
          </div>

          <label htmlFor={`promo-percent-${cardId}`} className="mt-3 block text-sm font-medium text-stone-700">
            {draft.kind === "points" ? "Points multiplier" : "Cashback percent"}
          </label>
          <input
            id={`promo-percent-${cardId}`}
            inputMode="decimal"
            autoComplete="off"
            value={draft.percent}
            onChange={(event) => {
              setError("");
              setDraft({ ...draft, percent: event.target.value.replace(/[^0-9.]/g, "").slice(0, 6) });
            }}
            className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-base outline-none focus:border-clay focus:ring-2 focus:ring-clay/20"
          />
          {draft.kind === "points" && (
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              5 means five times the points at this shop. We do not turn this into pounds, and it does not change which card wins.
            </p>
          )}

          <label htmlFor={`promo-date-${cardId}`} className="mt-3 block text-sm font-medium text-stone-700">
            End date, if you know it
          </label>
          <input
            id={`promo-date-${cardId}`}
            type="date"
            min={today}
            value={draft.expiresOn}
            onChange={(event) => {
              setError("");
              setDraft({ ...draft, expiresOn: event.target.value });
            }}
            className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-base outline-none focus:border-clay focus:ring-2 focus:ring-clay/20"
          />
          <p className="mt-2 text-sm leading-relaxed text-stone-600">Leave the date blank if you do not know it. The promo is removed the day after the end date.</p>

          {error && <p className="mt-2 text-sm text-red-700">{error}</p>}

          <div className="mt-3 flex flex-wrap gap-2">
            <button type="submit" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-clay px-4 text-sm font-medium text-white hover:bg-clay-deep">
              Save
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                setError("");
                setListOpen(false);
              }}
              className="inline-flex min-h-11 items-center justify-center px-2 text-sm font-medium text-stone-700 underline decoration-stone-300 underline-offset-4"
            >
              Cancel
            </button>
          </div>
        </form>
  ) : null;

  return (
    <div className="@container mt-4 border-t border-stone-200 pt-3">
      <div className="flex items-start justify-between gap-3">
        {sorted.length > 0 ? (
          <h3 className="min-w-0 flex-1">
            <button
              type="button"
              aria-expanded={offersOpen}
              aria-controls={`promo-list-${cardId}`}
              onClick={() => setOffersOpen((value) => !value)}
              className="w-full min-w-0 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay/20"
            >
              <span className="flex min-h-11 w-full items-center gap-1.5">
                <svg
                  viewBox="0 0 16 16"
                  aria-hidden
                  className={`size-4 shrink-0 text-stone-500 transition-transform duration-150 motion-reduce:transition-none ${offersOpen ? "rotate-90" : ""}`}
                >
                  <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="text-sm font-semibold text-stone-900">Personalised offers</span>
                {sorted.length > 1 && <span className="text-sm font-normal text-stone-500">({sorted.length})</span>}
              </span>
              {!offersOpen && (
                <span className="flex min-h-11 items-center justify-between gap-3 pl-5">
                  <span className="min-w-0 truncate text-sm font-normal text-stone-600">
                    {sorted[0] ? `${shopName(sorted[0].merchantId)} · ${formatPromoOffer(sorted[0])}` : ""}
                  </span>
                  <span className="shrink-0 text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4">Show</span>
                </span>
              )}
            </button>
          </h3>
        ) : (
          <h3 className="flex min-h-11 items-center text-sm font-semibold text-stone-900">Personalised offers</h3>
        )}
        {!draft && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex min-h-11 shrink-0 items-center rounded-md text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay/20"
          >
            Add a shop
          </button>
        )}
      </div>

      {notice && !draft && (
        <p role="status" className="mt-1 text-sm text-stone-700">
          {notice}
        </p>
      )}

      {(sorted.length > 0 ? offersOpen : !!draft) && (
        <div id={`promo-list-${cardId}`}>
      {draft && !draft.editingId && form}

      {sorted.length > 0 && (
        <ul className="mt-1">
          {visible.map((promo) => {
            const name = shopName(promo.merchantId);
            const group = shopGroup(promo.merchantId);
            const when = daysLeftLabel(promo.expiresOn, today);
            const meta = group ? `${when} · ${group}` : when;
            const editing = draft?.editingId === promo.id;
            return (
              <li key={promo.id} className={`border-b border-stone-100 ${folded && !showAll ? "" : "last:border-b-0"}`}>
                <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 py-0.5 @min-[32rem]:grid-cols-[auto_fit-content(12rem)_minmax(0,1fr)_auto_auto]">
                  <div className="col-start-1 row-span-2 self-start pt-0.5 @min-[32rem]:row-span-1 @min-[32rem]:self-center">
                    <ShopLogo id={promo.merchantId} name={name} />
                  </div>
                  <p className="col-start-2 truncate text-sm font-medium leading-5 text-stone-950">{name}</p>
                  <p className="col-start-3 row-start-1 justify-self-end font-serif text-base font-semibold tabular-nums leading-5 tracking-tight text-stone-950 @min-[32rem]:col-start-4">
                    {formatPromoOffer(promo)}
                  </p>
                  <p className="col-start-2 row-start-2 truncate text-xs leading-5 text-stone-600 @min-[32rem]:col-start-3 @min-[32rem]:row-start-1 @min-[32rem]:text-sm">
                    {meta}
                  </p>
                  <div className="col-start-3 row-start-2 flex items-center justify-self-end @min-[32rem]:col-start-5 @min-[32rem]:row-start-1">
                    <button
                      type="button"
                      onClick={() => openEdit(promo)}
                      aria-expanded={editing}
                      aria-label={`Edit ${name}`}
                      className="inline-flex min-h-11 items-center rounded-md px-1.5 text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay/20"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(promo)}
                      aria-label={`Remove ${name}`}
                      className="inline-flex min-h-11 items-center rounded-md px-1.5 text-sm font-medium text-stone-700 underline decoration-stone-300 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay/20"
                    >
                      Remove
                    </button>
                  </div>
                </div>
                {editing && form}
              </li>
            );
          })}
        </ul>
      )}

      {folded && (
        <button
          type="button"
          aria-expanded={showAll}
          onClick={() => setShowAll((open) => !open)}
          className="inline-flex min-h-11 items-center rounded-md text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay/20"
        >
          {showAll ? "Show fewer" : `Show all ${sorted.length}`}
        </button>
      )}

      {(sorted.length > 0 || draft) && (
        <p className="mt-1 text-sm leading-snug text-stone-600">
          You may need to log into your bank to activate the offer. It does not change which card wins.
        </p>
      )}
        </div>
      )}
    </div>
  );
}
