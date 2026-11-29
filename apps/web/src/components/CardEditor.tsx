"use client";

import { useState } from "react";
import type { Program } from "@engine";
import { CardArt } from "@/components/card-art";
import {
  blankRule,
  cardFromDraft,
  rateIsConfirmed,
  rateProblem,
  readCardImage,
  type CardDraft,
  type RuleDraft,
} from "@/lib/card-edits";

const inputClass =
  "mt-2 w-full rounded-2xl border border-line bg-stone-50 px-4 py-3 text-base outline-none placeholder:text-stone-500 focus:border-stone-800 focus:bg-white focus:ring-4 focus:ring-stone-100";

function pictureValue(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^data:image\/(jpeg|png|webp);base64,/i.test(trimmed) && trimmed.length <= 400_000) return trimmed;
  return null;
}

export default function CardEditor({
  initial,
  programs,
  onSave,
  onCancel,
  onDelete,
  onDiscard,
}: {
  initial: CardDraft;
  programs: Program[];
  onSave: (draft: CardDraft) => boolean;
  onCancel: () => void;
  onDelete: (() => void) | null;
  onDiscard: (() => void) | null;
}) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState("");
  const [imageError, setImageError] = useState("");
  const uploaded = draft.image_url.startsWith("data:image/");

  function updateRule(id: string, patch: Partial<RuleDraft>) {
    setDraft((current) => ({
      ...current,
      rules: current.rules.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule)),
    }));
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setImageError("Choose a picture file, such as a JPG or PNG.");
      return;
    }
    try {
      const data = await readCardImage(file);
      setDraft((current) => ({ ...current, image_url: data }));
      setImageError("");
    } catch (caught) {
      setImageError(caught instanceof Error ? caught.message : "That picture could not be saved.");
    }
  }

  function save() {
    if (!draft.name.trim()) {
      setError("Enter a card name.");
      return;
    }
    const picture = pictureValue(draft.image_url);
    if (picture === null) {
      setError("Use a picture file, or a link that starts with https.");
      return;
    }
    for (const rule of draft.rules) {
      const problem = rateProblem(rule);
      if (problem) {
        setError(problem);
        return;
      }
    }
    const next = { ...draft, image_url: picture };
    if (!onSave(next)) {
      setError("This computer could not store that change. Try a smaller picture.");
      return;
    }
  }

  return (
    <form
      className="mt-6 space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onCancel} className="text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4">
          Back to the card list
        </button>
        <button type="submit" className="inline-flex min-h-11 items-center rounded-xl bg-clay px-5 text-sm font-medium text-white hover:bg-clay-deep">
          Save on this computer
        </button>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <p className="text-sm leading-relaxed text-stone-600">
        This stays on this computer. The Google Sheet is unchanged, and other people will not see it.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-stone-700">
          Card name
          <input className={inputClass} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        </label>
        <label className="block text-sm font-medium text-stone-700">
          Bank or issuer
          <input className={inputClass} value={draft.issuer} onChange={(event) => setDraft({ ...draft, issuer: event.target.value })} />
        </label>
        <label className="block text-sm font-medium text-stone-700">
          Network
          <input className={inputClass} value={draft.network} placeholder="Visa, Mastercard, or Amex" onChange={(event) => setDraft({ ...draft, network: event.target.value })} />
        </label>
        <label className="block text-sm font-medium text-stone-700">
          Reward programme
          <select className={inputClass} value={draft.reward_program_id} onChange={(event) => setDraft({ ...draft, reward_program_id: event.target.value })}>
            <option value="">None</option>
            {programs.map((program) => (
              <option key={program.id} value={program.id}>
                {program.name ?? program.id}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div>
        <p className="text-sm font-medium text-stone-700">Picture</p>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <CardArt key={draft.image_url || "none"} card={cardFromDraft({ ...draft, name: draft.name || "Card" })} size="lg" />
          <div className="flex flex-wrap gap-3">
            <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-stone-900 px-4 text-sm font-medium text-white hover:bg-stone-800">
              Upload a picture
              <input
                id="card-image-file"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(event) => {
                  void onFile(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </label>
            {draft.image_url && (
              <button type="button" onClick={() => setDraft({ ...draft, image_url: "" })} className="text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4">
                Remove picture
              </button>
            )}
          </div>
        </div>
        <label className="mt-4 block text-sm font-medium text-stone-700">
          Or paste a picture link
          <input
            className={inputClass}
            value={uploaded ? "" : draft.image_url}
            placeholder="https://"
            onChange={(event) => {
              const next = pictureValue(event.target.value);
              if (next === null) {
                setDraft({ ...draft, image_url: event.target.value });
                setImageError("Use a link that starts with https.");
                return;
              }
              setDraft({ ...draft, image_url: next });
              setImageError("");
            }}
          />
        </label>
        {uploaded && <p className="mt-2 text-sm text-stone-600">A picture is saved on this computer.</p>}
        {imageError && <p className="mt-2 text-sm text-red-700">{imageError}</p>}
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold tracking-tight">Earning rules</h3>
          <button type="button" onClick={() => setDraft({ ...draft, rules: [...draft.rules, blankRule()] })} className="text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4">
            Add a rule
          </button>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          Type 2 for 2% cashback, or 1.5 for 1.5 points per £1. A rate stays unknown until it has a source link and a checked date. Fixed welcome amounts already on file are left as they are.
        </p>
        <ul className="mt-4 space-y-4">
          {draft.rules.length === 0 && <li className="text-sm text-stone-500">No earning rules yet.</li>}
          {draft.rules.map((rule, index) => (
            <li key={rule.id} className="rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium">Rule {index + 1}</p>
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, rules: draft.rules.filter((item) => item.id !== rule.id) })}
                  className="text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4"
                >
                  Remove
                </button>
              </div>
              {rule.locked ? (
                <p className="mt-3 text-sm leading-relaxed text-stone-600">
                  {rule.original?.name ?? "This offer"} is a fixed amount already on file. It is left as it is.
                </p>
              ) : (
                <>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm font-medium text-stone-700">
                      Kind
                      <select className={inputClass} value={rule.kind} onChange={(event) => updateRule(rule.id, { kind: event.target.value as RuleDraft["kind"] })}>
                        <option value="everyday">Everyday rate</option>
                        <option value="bonus">Bonus</option>
                        <option value="welcome">Welcome offer</option>
                      </select>
                    </label>
                    <label className="block text-sm font-medium text-stone-700">
                      Rate
                      <input className={inputClass} inputMode="decimal" value={rule.rateText} placeholder="2" onChange={(event) => updateRule(rule.id, { rateText: event.target.value })} />
                    </label>
                    <label className="block text-sm font-medium text-stone-700">
                      Unit
                      <select className={inputClass} value={rule.rateUnit} onChange={(event) => updateRule(rule.id, { rateUnit: event.target.value as RuleDraft["rateUnit"] })}>
                        <option value="cashback_percent">Percent cashback</option>
                        <option value="points_per_pound">Points per £1</option>
                      </select>
                    </label>
                    <label className="block text-sm font-medium text-stone-700">
                      Checked date
                      <input className={inputClass} type="date" value={rule.lastChecked} onChange={(event) => updateRule(rule.id, { lastChecked: event.target.value })} />
                    </label>
                    <label className="block text-sm font-medium text-stone-700 sm:col-span-2">
                      Source link
                      <input className={inputClass} value={rule.sourceUrl} placeholder="https://" onChange={(event) => updateRule(rule.id, { sourceUrl: event.target.value })} />
                    </label>
                    <label className="block text-sm font-medium text-stone-700 sm:col-span-2">
                      Source name
                      <input className={inputClass} value={rule.sourceTitle} placeholder="The page this rate came from" onChange={(event) => updateRule(rule.id, { sourceTitle: event.target.value })} />
                    </label>
                  </div>
                  {rule.rateText.trim() && !rateIsConfirmed(rule) && rateProblem(rule) === null && (
                    <p className="mt-3 text-sm text-stone-600">This rate will show as unknown until it has a source link and a checked date.</p>
                  )}
                  {rateProblem(rule) && <p className="mt-3 text-sm text-red-700">{rateProblem(rule)}</p>}
                </>
              )}
            </li>
          ))}
        </ul>
      </div>

      {onDelete && (
        <button type="button" onClick={onDelete} className="text-sm font-medium text-red-700 underline underline-offset-4">
          Delete this added card
        </button>
      )}
      {onDiscard && (
        <button type="button" onClick={onDiscard} className="block text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4">
          Use the Sheet copy again
        </button>
      )}
    </form>
  );
}
