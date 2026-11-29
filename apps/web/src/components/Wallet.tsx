"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { Card, Program, Rule, Source } from "@engine";
import { fmtPercent } from "@engine";
import { CardArt, formatChecked } from "@/components/card-art";
import { PointsHeld } from "@/components/PointsHeld";

type Props = {
  cards: Card[];
  programs: Program[];
  ids: string[];
  balances: Record<string, number>;
  hiddenIds: string[];
  toggle: (id: string) => void;
  onSaveBalance: (programId: string, value: number | null) => void;
  editing: boolean;
  onEditingChange: (open: boolean) => void;
};

function pointsUnit(program: Program) {
  return program.currency ?? program.name ?? "points";
}

function joinNames(names: string[]) {
  if (names.length <= 1) return names[0] ?? "your other card";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function otherCardNote(card: Card, programs: Program[]) {
  const program = programs.find((item) => item.id === card.reward_program_id);
  if (!program) return "No points programme on file, so there is no balance to enter.";
  if (program.type === "points" || program.type === "cashback") return null;
  return "This reward is not a points balance.";
}

const PERK_FIRST = ["insurance", "lounge", "travel", "purchase_protection", "partner", "atm", "fx", "other"];

function perkNames(card: Card) {
  return [...(card.benefits ?? [])]
    .sort((a, b) => PERK_FIRST.indexOf(a.type ?? "other") - PERK_FIRST.indexOf(b.type ?? "other"))
    .map((benefit) => benefit.name?.trim() ?? "")
    .filter((name, index, all) => name && all.indexOf(name) === index);
}

function liveRule(rule: Rule) {
  const today = new Date().toISOString().slice(0, 10);
  if (rule.active === false) return false;
  if (rule.start_date && rule.start_date > today) return false;
  if (rule.end_date && rule.end_date < today) return false;
  return true;
}

/** The standard cashback rate on file. Uses the lower figure when more than one rate exists. Never guesses a blank rate. */
function cashbackSummary(card: Card): { text: string; source: Source | null } | null {
  const rules = card.rules.filter(
    (rule) => liveRule(rule) && rule.rate_unit === "cashback_percent" && rule.type !== "promotion" && rule.type !== "event",
  );
  const rated = rules.filter((rule): rule is Rule & { rate: number } => typeof rule.rate === "number");
  const sourceOf = (rule: Rule | undefined) => rule?.sources.find((source) => source.url || source.last_checked) ?? rule?.sources[0] ?? null;
  if (rated.length === 0) {
    return { text: "Cashback rate unknown.", source: sourceOf(rules[0] ?? card.rules.find((rule) => rule.rate_unit === "cashback_percent")) };
  }
  const lower = [...rated].sort((a, b) => a.rate - b.rate)[0];
  const higher = rated.some((rule) => rule.rate > lower.rate);
  const text = higher
    ? `Pays ${fmtPercent(lower.rate * 100)} cashback. A higher rate can apply.`
    : `Pays ${fmtPercent(lower.rate * 100)} cashback.`;
  return { text, source: sourceOf(lower) };
}

function RateSource({ source }: { source: Source | null }) {
  const title = source?.title || "Source";
  return (
    <p className="mt-1 text-xs leading-relaxed text-stone-500">
      Source:{" "}
      {source?.url ? (
        <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-clay-ink underline">
          {title}
        </a>
      ) : (
        <span className="text-amber-800">{title} missing</span>
      )}
      {" · checked "}
      {source?.last_checked ? formatChecked(source.last_checked) : <span className="text-amber-800">date missing</span>}
    </p>
  );
}

function BalanceField({
  cardId,
  program,
  value,
  sharedWith,
  hidden,
  onSave,
}: {
  cardId: string;
  program: Program;
  value: number | undefined;
  sharedWith: string[];
  hidden: boolean;
  onSave: (next: number | null) => void;
}) {
  const [text, setText] = useState(value === undefined ? "" : String(value));
  const [notice, setNotice] = useState("");
  const unit = pointsUnit(program);
  const draft = text === "" ? null : Number(text);
  const unchanged = (value === undefined && draft === null) || draft === value;

  useEffect(() => {
    setText(value === undefined ? "" : String(value));
  }, [value]);

  function save(event: FormEvent) {
    event.preventDefault();
    if (unchanged) return;
    onSave(draft);
    setNotice(
      draft === null
        ? "Cleared. This card no longer shows a balance."
        : `Saved. ${draft.toLocaleString("en-GB")} ${unit} is now on this card.`,
    );
  }

  return (
    <form onSubmit={save} className="mt-3">
      <label htmlFor={`balance-${cardId}`} className="block text-sm font-medium text-stone-700">
        {unit} you have
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input
          id={`balance-${cardId}`}
          inputMode="numeric"
          autoComplete="off"
          value={text}
          onChange={(event) => {
            setNotice("");
            setText(event.target.value.replace(/\D/g, "").slice(0, 9));
          }}
          className="w-full rounded-2xl border border-line bg-stone-50 px-4 py-3 text-base outline-none focus:border-stone-800 focus:bg-white focus:ring-4 focus:ring-stone-100"
        />
        <button
          type="submit"
          disabled={unchanged}
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-clay px-5 text-sm font-medium text-white hover:bg-clay-deep disabled:opacity-50"
        >
          Save
        </button>
      </div>
      {notice && (
        <p role="status" className="mt-2 text-sm text-stone-700">
          {notice}
        </p>
      )}
      {value !== undefined && !notice && <p className="mt-2 text-sm text-stone-600">Saved on this device.</p>}
      {sharedWith.length > 0 && (
        <p className="mt-2 text-sm leading-relaxed text-stone-600">The same number is used by {joinNames(sharedWith)}.</p>
      )}
      {hidden && <p className="mt-2 text-sm text-stone-600">Out of search on this computer.</p>}
    </form>
  );
}

/** The signed-in person's cards, plus a filterable checklist to add or remove them. */
export default function Wallet({ cards, programs, ids, balances, hiddenIds, toggle, onSaveBalance, editing, onEditingChange }: Props) {
  const [filter, setFilter] = useState("");
  const filterRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) filterRef.current?.focus();
  }, [editing]);

  const chosen = ids.map((id) => cards.find((card) => card.id === id)).filter((card): card is Card => !!card);

  const byIssuer = useMemo(() => {
    const query = filter.trim().toLowerCase();
    const shown = cards.filter(
      (card) => !hiddenIds.includes(card.id) && (!query || `${card.name} ${card.issuer} ${card.network}`.toLowerCase().includes(query)),
    );
    const groups = new Map<string, Card[]>();
    for (const card of shown) {
      const issuer = (card.issuer ?? "Other").replace(/\s*\(.*\)$/, "");
      if (!groups.has(issuer)) groups.set(issuer, []);
      groups.get(issuer)!.push(card);
    }
    return [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [cards, filter, hiddenIds]);

  return (
    <section id="your-cards" className="scroll-mt-6" aria-labelledby="wallet-cards-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="wallet-cards-title" className="text-xl font-semibold tracking-tight text-stone-900">
          Your cards {chosen.length > 0 && <span className="font-normal text-stone-500">({chosen.length})</span>}
        </h2>
        <button
          type="button"
          onClick={() => onEditingChange(!editing)}
          className="text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4"
        >
          {editing ? "Done" : chosen.length > 0 ? "Add or remove" : "Add a card"}
        </button>
      </div>

      {chosen.length === 0 && !editing && (
        <p className="mt-3 text-base leading-relaxed text-stone-600">None saved yet. Add the cards you own. They stay on this device.</p>
      )}

      {chosen.length > 0 && (
        <ul className="mt-4 space-y-3">
          {chosen.map((card) => {
            const program = programs.find((item) => item.id === card.reward_program_id);
            const pointsCard = program?.type === "points";
            const sharedWith = pointsCard
              ? chosen
                  .filter((other) => other.id !== card.id && other.reward_program_id === program.id)
                  .map((other) => other.name ?? "Unnamed card")
              : [];
            const note = otherCardNote(card, programs);
            const cashback = program?.type === "cashback" ? cashbackSummary(card) : null;
            const perks = perkNames(card);
            const hidden = hiddenIds.includes(card.id);
            return (
              <li key={card.id} className="rounded-2xl bg-white p-3 ring-1 ring-stone-200">
                <div className="flex items-start gap-3">
                  <CardArt card={card} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug">{card.name ?? "Unnamed card"}</p>
                    <p className="text-sm text-stone-500">{card.issuer ?? "Issuer unknown"}</p>
                    <PointsHeld card={card} programs={programs} balances={balances} />
                    {cashback && (
                      <>
                        <p className="mt-1 text-sm font-medium leading-relaxed text-stone-900">{cashback.text}</p>
                        <RateSource source={cashback.source} />
                      </>
                    )}
                    {note && <p className="mt-1 text-sm leading-relaxed text-stone-600">{note}</p>}
                    {perks.length > 0 && (
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {perks.map((perk) => (
                          <li key={perk} className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200">
                            {perk}
                          </li>
                        ))}
                      </ul>
                    )}
                    {hidden && !pointsCard && <p className="mt-1 text-sm text-stone-600">Out of search on this computer.</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggle(card.id)}
                    aria-label={`Remove ${card.name ?? "card"}`}
                    className="shrink-0 text-sm font-medium text-stone-600 underline decoration-stone-300 underline-offset-4"
                  >
                    Remove
                  </button>
                </div>
                {pointsCard && program && (
                  <BalanceField
                    cardId={card.id}
                    program={program}
                    value={balances[program.id]}
                    sharedWith={sharedWith}
                    hidden={hiddenIds.includes(card.id)}
                    onSave={(next) => onSaveBalance(program.id, next)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}

      {editing && (
        <div className="mt-4 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
          <label htmlFor="card-filter" className="sr-only">
            Filter cards
          </label>
          <input
            ref={filterRef}
            id="card-filter"
            type="search"
            autoComplete="off"
            placeholder="Filter, e.g. amex or Monzo"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            className="w-full rounded-2xl border border-line bg-stone-50 px-4 py-3 text-base outline-none placeholder:text-stone-500 focus:border-stone-800 focus:bg-white focus:ring-4 focus:ring-stone-100"
          />
          <div className="mt-3 max-h-80 overflow-y-auto rounded-2xl border border-line bg-white">
            {byIssuer.length === 0 && <p className="p-3 text-sm text-stone-500">No cards match.</p>}
            {byIssuer.map(([issuer, list]) => (
              <fieldset key={issuer} className="border-b border-stone-100 px-3 py-2 last:border-b-0">
                <legend className="pt-1 text-xs font-semibold tracking-wide text-stone-500 uppercase">{issuer}</legend>
                {list.map((card) => (
                  <label key={card.id} className="flex cursor-pointer items-center gap-3 py-1.5">
                    <input type="checkbox" checked={ids.includes(card.id)} onChange={() => toggle(card.id)} className="h-4 w-4 accent-stone-900" />
                    <span className="text-sm">{card.name}</span>
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
          <button type="button" onClick={() => onEditingChange(false)} className="mt-3 rounded-xl bg-clay px-4 py-2.5 text-sm font-medium text-white hover:bg-clay-deep">
            Done
          </button>
        </div>
      )}
    </section>
  );
}
