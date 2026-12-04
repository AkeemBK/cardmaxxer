"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { Merchant } from "@engine";
import {
  daysLeftLabel,
  formatPromoPercent,
  promoIssueMessage,
  type PersonalPromo,
  type PromoInput,
  type PromoIssue,
} from "@/lib/access-rules";

type Draft = {
  editingId: string | null;
  shopText: string;
  merchantId: string | null;
  percent: string;
  expiresOn: string;
};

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
    setDraft({ editingId: null, shopText: "", merchantId: null, percent: "", expiresOn: "" });
    setListOpen(false);
  }

  function openEdit(promo: PersonalPromo) {
    setError("");
    setNotice("");
    setDraft({
      editingId: promo.id,
      shopText: shopName(promo.merchantId),
      merchantId: promo.merchantId,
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
      setError(promoIssueMessage("percent"));
      return;
    }
    const issue = onSave(
      {
        cardId,
        merchantId: chosen.id,
        percent,
        expiresOn: draft.expiresOn.trim() || null,
      },
      draft.editingId,
    );
    if (issue) {
      setError(promoIssueMessage(issue));
      return;
    }
    setNotice(`Saved ${formatPromoPercent(percent)} at ${chosen.name}.`);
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

  return (
    <div className="mt-4 border-t border-stone-200 pt-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-stone-900">Personalised offers</h3>
        {!draft && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex min-h-11 items-center text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4"
          >
            Add a shop
          </button>
        )}
      </div>

      {sorted.length > 0 && (
        <ul className="mt-1">
          {sorted.map((promo) => (
            <li key={promo.id} className="flex items-start justify-between gap-3 border-b border-stone-100 py-3 last:border-b-0">
              <div className="min-w-0">
                <p className="font-medium leading-snug text-stone-950">{shopName(promo.merchantId)}</p>
                {shopGroup(promo.merchantId) && <p className="mt-0.5 text-sm text-stone-500">{shopGroup(promo.merchantId)}</p>}
                <p className="mt-1 text-sm text-stone-600">{daysLeftLabel(promo.expiresOn, today)}</p>
                <div className="mt-1 flex flex-wrap gap-x-4">
                  <button
                    type="button"
                    onClick={() => openEdit(promo)}
                    className="inline-flex min-h-11 items-center text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4"
                  >
                    Change
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(promo)}
                    className="inline-flex min-h-11 items-center text-sm font-medium text-stone-700 underline decoration-stone-300 underline-offset-4"
                  >
                    Remove
                  </button>
                </div>
              </div>
              <p className="font-serif text-2xl font-semibold tracking-tight text-stone-950">{formatPromoPercent(promo.percent)}</p>
            </li>
          ))}
        </ul>
      )}

      {draft && (
        <form onSubmit={save} className="mt-3 rounded-xl bg-stone-50 p-3">
          <div ref={boxRef} className="relative">
            <label htmlFor={`promo-shop-${cardId}`} className="block text-sm font-medium text-stone-700">
              Shop
            </label>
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
              className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-base outline-none focus:border-clay focus:ring-2 focus:ring-clay/20"
            />
            {listOpen && draft.shopText.trim().length >= 2 && !draft.merchantId && (
              <ul className="absolute z-10 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-stone-200 bg-white shadow-lg">
                {suggestions.length === 0 && <li className="px-3 py-3 text-sm text-stone-500">No shops found.</li>}
                {suggestions.map((merchant, index) => (
                  <li key={merchant.id}>
                    <button
                      type="button"
                      onClick={() => choose(merchant)}
                      className={`w-full px-3 py-3 text-left ${index === active ? "bg-stone-100" : "hover:bg-stone-50"}`}
                    >
                      <span className="font-medium text-stone-900">{merchant.name}</span>
                      {merchant.group && <span className="text-sm text-stone-500"> · {merchant.group}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <label htmlFor={`promo-percent-${cardId}`} className="mt-3 block text-sm font-medium text-stone-700">
            Cashback percent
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
      )}

      {notice && !draft && (
        <p role="status" className="mt-2 text-sm text-stone-700">
          {notice}
        </p>
      )}
      {(sorted.length > 0 || draft) && (
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          You may need to log into your bank to activate the offer. It stays on this device, and it does not change which card wins.
        </p>
      )}
    </div>
  );
}
