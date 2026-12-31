"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { BalanceWorth, Card, Merchant, Program, Rule, Source, WalletPointsTotal } from "@engine";
import { balanceWorth, fmtPercent, fmtPounds, walletPointsValue } from "@engine";
import CardPromos from "@/components/CardPromos";
import { CardArt, formatChecked } from "@/components/card-art";
import type { PersonalPromo, PromoInput, PromoIssue } from "@/lib/access-rules";

type Props = {
  cards: Card[];
  programs: Program[];
  ids: string[];
  balances: Record<string, number>;
  pointValues: Record<string, number>;
  hiddenIds: string[];
  toggle: (id: string) => void;
  onSaveBalance: (programId: string, value: number | null) => void;
  onSavePointValue: (programId: string, pence: number) => void;
  onResetPointValue: (programId: string) => void;
  merchants: Merchant[];
  promos: PersonalPromo[];
  today: string | null;
  onSavePromo: (input: PromoInput, editingId?: string | null) => PromoIssue | null;
  onRemovePromo: (id: string) => PromoIssue | null;
  editing: boolean;
  onEditingChange: (open: boolean) => void;
};

function pointsUnit(program: Program) {
  return program.currency ?? program.name ?? "points";
}

function bankName(card: Card) {
  return (card.issuer ?? "Other").replace(/\s*\(.*\)$/, "") || "Other";
}

function onePoint(name: string) {
  return name.replace(/points$/i, (word) => (word[0] === "P" ? "Point" : "point"));
}

function penceLabel(pence: number) {
  return `${pence.toFixed(2).replace(/0$/, "").replace(/\.0$/, "")}p`;
}

function rateNote(how: string) {
  return how.trim().replace(/^, /, "").replace(/^\(/, "").replace(/\)$/, "");
}

function PointValueField({
  cardId,
  programId,
  name,
  pence,
  canReset,
  onSave,
  onReset,
  onDone,
}: {
  cardId: string;
  programId: string;
  name: string;
  pence: number | null;
  canReset: boolean;
  onSave: (programId: string, pence: number) => void;
  onReset: (programId: string) => void;
  onDone: () => void;
}) {
  const [text, setText] = useState(pence === null ? "" : pence.toFixed(2));
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  function save(event: FormEvent) {
    event.preventDefault();
    const match = text.trim().match(/^\d+(\.\d{1,2})?$/);
    const n = match ? Number(match[0]) : NaN;
    if (!Number.isFinite(n) || n < 0.01 || n > 10) {
      setError("Enter a value from 0.01p to 10.00p, with up to two decimal places.");
      return;
    }
    onSave(programId, Math.round(n * 100) / 100);
    onDone();
  }

  return (
    <form onSubmit={save} className="mt-3">
      <label htmlFor={`value-${cardId}`} className="block text-sm font-medium text-stone-700">
        Pence for 1 {onePoint(name)}
      </label>
      <input
        ref={inputRef}
        id={`value-${cardId}`}
        inputMode="decimal"
        autoComplete="off"
        value={text}
        onChange={(event) => {
          setError("");
          setText(event.target.value.replace(/[^0-9.]/g, "").slice(0, 5));
        }}
        className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-base outline-none focus:border-clay focus:ring-2 focus:ring-clay/20"
      />
      {error ? (
        <p className="mt-2 text-sm text-red-700">{error}</p>
      ) : (
        <p className="mt-2 text-sm leading-relaxed text-stone-600">From 0.01p to 10.00p. Search uses this for you only.</p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="submit" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-clay px-4 text-sm font-medium text-white hover:bg-clay-deep">
          Save
        </button>
        <button
          type="button"
          onClick={onDone}
          className="inline-flex min-h-11 items-center justify-center px-2 text-sm font-medium text-stone-700 underline decoration-stone-300 underline-offset-4"
        >
          Cancel
        </button>
        {canReset && (
          <button
            type="button"
            onClick={() => {
              onReset(programId);
              onDone();
            }}
            className="inline-flex min-h-11 items-center justify-center px-2 text-sm font-medium text-stone-700 underline decoration-stone-300 underline-offset-4"
          >
            Use the standard value
          </button>
        )}
      </div>
    </form>
  );
}

function PointsFigure({
  worth,
  balance,
  cardId,
  programId,
  sharedWith,
  editingValue,
  editingBalance,
  onEditValue,
  onEditBalance,
  onSaveValue,
  onResetValue,
  onDoneValue,
}: {
  worth: BalanceWorth;
  balance: number;
  cardId: string;
  programId: string;
  sharedWith: string[];
  editingValue: boolean;
  editingBalance: boolean;
  onEditValue: () => void;
  onEditBalance: () => void;
  onSaveValue: (programId: string, pence: number) => void;
  onResetValue: (programId: string) => void;
  onDoneValue: () => void;
}) {
  const unknown = worth.pounds === null || worth.pence === null;
  const note = rateNote(worth.how);
  const link = "inline-flex min-h-11 items-center text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4";
  return (
    <div className="ph-mask mt-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-stone-50 px-3 py-3 sm:px-4">
          <p className="font-serif text-3xl font-semibold tabular-nums leading-none tracking-tight text-stone-950 sm:text-4xl">
            {balance.toLocaleString("en-GB")}
          </p>
          <p className="mt-2 text-sm leading-snug text-stone-600">{worth.name}</p>
        </div>
        <div className="rounded-xl bg-stone-50 px-3 py-3 sm:px-4">
          {unknown ? (
            <>
              <p className="font-serif text-3xl font-semibold leading-none tracking-tight text-amber-800 sm:text-4xl">Unknown</p>
              <p className="mt-2 text-sm leading-snug text-amber-800">No £ value on file, so this is not turned into pounds.</p>
            </>
          ) : (
            <>
              <p className="font-serif text-3xl font-semibold tabular-nums leading-none tracking-tight text-clay sm:text-4xl">{fmtPounds(worth.pounds!)}</p>
              <p className="mt-2 text-sm leading-snug text-stone-600">
                1 {onePoint(worth.name)} = {penceLabel(worth.pence!)}
              </p>
              {note ? <p className="mt-0.5 text-sm leading-snug text-stone-500">{note}</p> : null}
            </>
          )}
        </div>
      </div>
      {sharedWith.length > 0 && (
        <p className="mt-3 text-sm leading-relaxed text-stone-600">The same number is used by {joinNames(sharedWith)}.</p>
      )}
      {editingValue ? (
        <PointValueField
          cardId={cardId}
          programId={programId}
          name={worth.name}
          pence={worth.pence}
          canReset={worth.source === "yours"}
          onSave={onSaveValue}
          onReset={onResetValue}
          onDone={onDoneValue}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {editingBalance ? (
            <span />
          ) : (
            <button type="button" onClick={onEditBalance} className={link}>
              Change balance
            </button>
          )}
          <button type="button" onClick={onEditValue} className={link}>
            {unknown ? "Set a value" : "Change value"}
          </button>
        </div>
      )}
    </div>
  );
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
  editing,
  hideButton,
  onEdit,
  onDone,
  onSave,
}: {
  cardId: string;
  program: Program;
  value: number | undefined;
  sharedWith: string[];
  hidden: boolean;
  editing: boolean;
  hideButton: boolean;
  onEdit: () => void;
  onDone: () => void;
  onSave: (next: number | null) => void;
}) {
  const [text, setText] = useState(value === undefined ? "" : String(value));
  const [notice, setNotice] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const unit = pointsUnit(program);
  const draft = text === "" ? null : Number(text);
  const unchanged = (value === undefined && draft === null) || draft === value;
  const open = value === undefined || editing;

  useEffect(() => {
    setText(value === undefined ? "" : String(value));
  }, [value]);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  function save(event: FormEvent) {
    event.preventDefault();
    if (unchanged) return;
    onSave(draft);
    setNotice(
      draft === null
        ? "Cleared. This card no longer shows a balance."
        : `Saved. ${draft.toLocaleString("en-GB")} ${unit} is now on this card.`,
    );
    onDone();
  }

  function cancel() {
    setText(value === undefined ? "" : String(value));
    setNotice("");
    onDone();
  }

  const notes = (
    <>
      {sharedWith.length > 0 && (
        <p className="text-sm leading-relaxed text-stone-600">The same number is used by {joinNames(sharedWith)}.</p>
      )}
      {hidden && <p className="text-sm text-stone-600">Out of search on this computer.</p>}
    </>
  );

  if (!open) {
    if (hideButton && !notice && sharedWith.length === 0 && !hidden) return null;
    return (
      <div className={`mt-3 ${hideButton ? "" : "flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-stone-200 pt-3"}`}>
        <div className="min-w-0">
          {notice && (
            <p role="status" className="text-sm text-stone-700">
              {notice}
            </p>
          )}
          {notes}
        </div>
        {!hideButton && (
          <button
            type="button"
            onClick={() => {
              setNotice("");
              onEdit();
            }}
            className="inline-flex min-h-11 shrink-0 items-center text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4"
          >
            Change balance
          </button>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={save} className="mt-3 border-t border-stone-200 pt-3">
      <label htmlFor={`balance-${cardId}`} className="block text-sm font-medium text-stone-700">
        {unit} you have
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input
          ref={inputRef}
          id={`balance-${cardId}`}
          inputMode="numeric"
          autoComplete="off"
          value={text}
          onChange={(event) => {
            setNotice("");
            setText(event.target.value.replace(/\D/g, "").slice(0, 9));
          }}
          className="w-full rounded-xl border border-stone-200 bg-white px-4 py-3 text-base outline-none focus:border-clay focus:ring-2 focus:ring-clay/20"
        />
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={unchanged}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-clay px-5 text-sm font-medium text-white hover:bg-clay-deep disabled:opacity-50"
          >
            Save
          </button>
          {value !== undefined && (
            <button
              type="button"
              onClick={cancel}
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl px-4 text-sm font-medium text-stone-700 underline decoration-stone-300 underline-offset-4"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
      {notice && (
        <p role="status" className="mt-2 text-sm text-stone-700">
          {notice}
        </p>
      )}
      {(sharedWith.length > 0 || hidden) && <div className="mt-2 space-y-1">{notes}</div>}
    </form>
  );
}

function WalletTotal({ total }: { total: WalletPointsTotal }) {
  const band = "-mx-5 -mt-8 mb-8 border-b border-stone-200 bg-stone-50 px-5 pt-8 pb-7 sm:-mx-8 sm:px-8";
  if (total.lines.length === 0) {
    return (
    <div className={`${band} ph-mask`}>
      <p className="font-serif text-3xl font-semibold tracking-tight text-stone-950">What your points are worth</p>
        <p className="mt-3 max-w-xl text-base leading-relaxed text-stone-600">Enter a points balance to see the total.</p>
      </div>
    );
  }
  return (
    <div className={`${band} ph-mask`}>
      <p className={`font-serif text-5xl font-semibold tabular-nums leading-none tracking-tight sm:text-6xl ${total.pounds === null ? "text-amber-800" : "text-stone-950"}`}>
        {total.pounds === null ? "Unknown" : fmtPounds(total.pounds)}
      </p>
      <p className="mt-3 text-lg leading-snug text-stone-800">What your points are worth</p>
      <ul className={`mt-6 grid gap-3 ${total.lines.length > 1 ? "min-[480px]:grid-cols-2" : "sm:max-w-sm"}`}>
        {total.lines.map((line) => (
          <li key={line.programId} className="rounded-2xl border border-stone-200 bg-white px-4 py-4">
            <p className={`font-serif text-2xl font-semibold tabular-nums leading-none tracking-tight sm:text-3xl ${line.pounds === null ? "text-amber-800" : "text-clay"}`}>
              {line.pounds === null ? "Unknown" : fmtPounds(line.pounds)}
            </p>
            <p className="mt-3 text-sm leading-snug text-stone-700">
              <span className="font-semibold tabular-nums text-stone-950">{line.balance.toLocaleString("en-GB")}</span> {line.name}
            </p>
            {line.pounds === null && (
              <p className="mt-1 text-sm leading-snug text-amber-800">
                {line.reason === "varies" ? "Worth a different amount on each card, so this is not in the total." : "No £ value on file, so this is not in the total."}
              </p>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-4 max-w-xl text-sm leading-relaxed text-stone-600">A balance shared by more than one card is counted once.</p>
    </div>
  );
}

/** The signed-in person's cards, plus a filterable checklist to add or remove them. */
export default function Wallet({
  cards,
  programs,
  ids,
  balances,
  pointValues,
  hiddenIds,
  toggle,
  onSaveBalance,
  onSavePointValue,
  onResetPointValue,
  merchants,
  promos,
  today,
  onSavePromo,
  onRemovePromo,
  editing,
  onEditingChange,
}: Props) {
  const [filter, setFilter] = useState("");
  const [removed, setRemoved] = useState<{ id: string; name: string } | null>(null);
  const [balanceCardId, setBalanceCardId] = useState<string | null>(null);
  const [valueCardId, setValueCardId] = useState<string | null>(null);
  const filterRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) filterRef.current?.focus();
  }, [editing]);

  const chosen = useMemo(
    () => ids.map((id) => cards.find((card) => card.id === id)).filter((card): card is Card => !!card),
    [ids, cards],
  );

  const pointsTotal = useMemo(
    () => walletPointsValue(chosen, programs, balances, pointValues),
    [chosen, programs, balances, pointValues],
  );

  const ownedByBank = useMemo(() => {
    const groups = new Map<string, Card[]>();
    for (const card of chosen) {
      const bank = bankName(card);
      const list = groups.get(bank);
      if (list) list.push(card);
      else groups.set(bank, [card]);
    }
    return [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0], "en-GB"));
  }, [chosen]);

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
      {chosen.some((card) => programs.some((program) => program.id === card.reward_program_id && program.type === "points")) && (
        <WalletTotal total={pointsTotal} />
      )}
      <div className="flex items-center justify-between gap-3">
        <h1 id="wallet-cards-title" className="font-serif text-3xl font-semibold tracking-tight text-stone-950 sm:text-4xl">
          Your cards {chosen.length > 0 && <span className="font-normal text-stone-500">({chosen.length})</span>}
        </h1>
        {(editing || chosen.length > 0) && (
          <button
            type="button"
            onClick={() => onEditingChange(!editing)}
            className="inline-flex min-h-11 items-center rounded-xl bg-clay px-4 text-sm font-medium text-white hover:bg-clay-deep"
          >
            {editing ? "Done" : "Add or remove"}
          </button>
        )}
      </div>
      <p className="mt-3 max-w-xl text-pretty text-base leading-relaxed text-stone-600">
        A points balance uses the same value as a search, and it does not change which card wins. A personalised offer is a reminder only. We never ask for the number on the card.
      </p>

      {removed && (
        <p role="status" className="mt-4 flex flex-wrap items-center gap-3 text-sm text-stone-700">
          Removed {removed.name}.
          <button
            type="button"
            className="inline-flex min-h-11 items-center font-medium text-clay-ink underline decoration-clay/40 underline-offset-4"
            onClick={() => {
              toggle(removed.id);
              setRemoved(null);
            }}
          >
            Undo
          </button>
        </p>
      )}

      {chosen.length === 0 && !editing && (
        <div className="mt-6 rounded-xl border border-stone-200 bg-stone-50 px-5 py-8">
          <p className="text-base leading-relaxed text-stone-700">None saved yet. Add the cards you own. We only keep the name of the card.</p>
          <button
            type="button"
            onClick={() => onEditingChange(true)}
            className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-clay px-5 text-sm font-medium text-white hover:bg-clay-deep"
          >
            Add a card
          </button>
        </div>
      )}

      {chosen.length > 0 && (
        <div className="mt-8 space-y-8">
          {ownedByBank.map(([bank, list]) => (
            <section key={bank} aria-labelledby={`bank-${bank.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
              <h2 id={`bank-${bank.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`} className="font-serif text-xl font-semibold tracking-tight text-stone-950">
                {bank}
              </h2>
              <ul className="mt-3 space-y-4">
                {list.map((card) => {
                  const program = programs.find((item) => item.id === card.reward_program_id);
                  const pointsCard = program?.type === "points";
                  const saved = pointsCard && program ? balances[program.id] : undefined;
                  const worth = pointsCard ? balanceWorth(card, programs, typeof saved === "number" ? saved : 0, pointValues) : null;
                  const showingBalance = worth !== null && typeof saved === "number";
                  const sharedWith = pointsCard
                    ? chosen
                        .filter((other) => other.id !== card.id && other.reward_program_id === program.id)
                        .map((other) => other.name ?? "Unnamed card")
                    : [];
                  const note = otherCardNote(card, programs);
                  const cashback = program?.type === "cashback" ? cashbackSummary(card) : null;
                  const perks = perkNames(card);
                  const hidden = hiddenIds.includes(card.id);
                  const network = card.network && card.network !== bank ? card.network : null;
                  return (
                    <li key={card.id} className="rounded-2xl border border-stone-200 px-4 py-4 sm:px-5">
                      <div className="flex items-start gap-4">
                        <CardArt card={card} size="md" />
                        <div className="min-w-0 flex-1 pt-0.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="font-semibold leading-snug text-stone-950">{card.name ?? "Unnamed card"}</p>
                              {network && <p className="mt-0.5 text-sm text-stone-500">{network}</p>}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                toggle(card.id);
                                setRemoved({ id: card.id, name: card.name ?? "Card" });
                              }}
                              aria-label={`Remove ${card.name ?? "card"}`}
                              className="inline-flex min-h-11 shrink-0 items-center px-1 text-sm font-medium text-stone-700 underline decoration-stone-300 underline-offset-4"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                      {showingBalance && worth && typeof saved === "number" && program && (
                        <PointsFigure
                          worth={worth}
                          balance={saved}
                          cardId={card.id}
                          programId={program.id}
                          sharedWith={sharedWith}
                          editingValue={valueCardId === card.id}
                          editingBalance={balanceCardId === card.id}
                          onEditValue={() => {
                            setBalanceCardId(null);
                            setValueCardId(card.id);
                          }}
                          onEditBalance={() => {
                            setValueCardId(null);
                            setBalanceCardId(card.id);
                          }}
                          onSaveValue={onSavePointValue}
                          onResetValue={onResetPointValue}
                          onDoneValue={() => setValueCardId(null)}
                        />
                      )}
                      {pointsCard && program && worth && !showingBalance && (
                        <div className="mt-3">
                          {valueCardId === card.id ? (
                            <PointValueField
                              cardId={card.id}
                              programId={program.id}
                              name={worth.name}
                              pence={worth.pence}
                              canReset={worth.source === "yours"}
                              onSave={onSavePointValue}
                              onReset={onResetPointValue}
                              onDone={() => setValueCardId(null)}
                            />
                          ) : (
                            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                              {worth.pence === null ? (
                                <p className="text-sm leading-relaxed text-amber-800">No £ value on file.</p>
                              ) : (
                                <p className="text-sm leading-relaxed text-stone-600">
                                  1 {onePoint(worth.name)} = {penceLabel(worth.pence)}
                                  {rateNote(worth.how) ? <span className="text-stone-500"> · {rateNote(worth.how)}</span> : null}
                                </p>
                              )}
                              <button
                                type="button"
                                onClick={() => setValueCardId(card.id)}
                                className="inline-flex min-h-11 items-center text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4"
                              >
                                {worth.pence === null ? "Set a value" : "Change value"}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                      {cashback && (
                        <div className="mt-3">
                          <p className="text-sm font-medium leading-relaxed text-stone-900">{cashback.text}</p>
                          <RateSource source={cashback.source} />
                        </div>
                      )}
                      {note && <p className="mt-3 text-sm leading-relaxed text-stone-600">{note}</p>}
                      {perks.length > 0 && (
                        <ul className="mt-3 flex flex-wrap gap-1.5">
                          {perks.map((perk) => (
                            <li key={perk} className="rounded-full bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-700 ring-1 ring-stone-200">
                              {perk}
                            </li>
                          ))}
                        </ul>
                      )}
                      {hidden && !pointsCard && <p className="mt-3 text-sm text-stone-600">Out of search on this computer.</p>}
                      <CardPromos
                        cardId={card.id}
                        merchants={merchants}
                        promos={promos.filter((promo) => promo.cardId === card.id)}
                        today={today}
                        onSave={onSavePromo}
                        onRemove={onRemovePromo}
                      />
                      {pointsCard && program && (
                        <BalanceField
                          cardId={card.id}
                          program={program}
                          value={balances[program.id]}
                          sharedWith={showingBalance ? [] : sharedWith}
                          hidden={hiddenIds.includes(card.id)}
                          editing={balanceCardId === card.id}
                          hideButton={showingBalance}
                          onEdit={() => setBalanceCardId(card.id)}
                          onDone={() => setBalanceCardId(null)}
                          onSave={(next) => onSaveBalance(program.id, next)}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {editing && (
        <div className="mt-6 rounded-2xl border border-stone-200 bg-stone-50 p-4">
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
            className="w-full rounded-xl border border-stone-200 bg-white px-4 py-3 text-base outline-none placeholder:text-stone-500 focus:border-clay focus:ring-2 focus:ring-clay/20"
          />
          <div className="mt-3 overflow-hidden rounded-xl border border-stone-200 bg-white">
            <div className="max-h-80 overflow-y-auto">
              {byIssuer.length === 0 && <p className="p-3 text-sm text-stone-500">No cards match.</p>}
              {byIssuer.map(([issuer, list]) => (
                <details key={`${issuer}-${filter.trim() ? "open" : "shut"}`} {...(filter.trim() ? { open: true } : {})} className="border-b border-stone-100 last:border-b-0">
                  <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium text-stone-800">
                    {issuer} ({list.length})
                  </summary>
                  {list.map((card) => (
                    <label key={card.id} className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2">
                      <input type="checkbox" checked={ids.includes(card.id)} onChange={() => toggle(card.id)} className="size-5 accent-clay" />
                      <CardArt card={card} size="sm" />
                      <span className="text-sm">{card.name}</span>
                    </label>
                  ))}
                </details>
              ))}
            </div>
            <div className="border-t border-stone-200 p-3">
              <button
                type="button"
                onClick={() => onEditingChange(false)}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-clay px-5 text-sm font-medium text-white hover:bg-clay-deep"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
