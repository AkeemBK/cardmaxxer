"use client";

import { useMemo, useState } from "react";
import type { Card, Program } from "@engine";
import CardEditor from "@/components/CardEditor";
import { CardArt } from "@/components/card-art";
import { blankDraft, draftFromCard, mergeCards, useCardEdits, type CardDraft } from "@/lib/card-edits";

export default function AdminCards({ cards, programs }: { cards: Card[]; programs: Program[] }) {
  const edits = useCardEdits();
  const [filter, setFilter] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<CardDraft | null>(null);
  const [notice, setNotice] = useState("");

  const merged = useMemo(() => mergeCards(cards, edits.drafts), [cards, edits.drafts]);
  const shown = useMemo(() => {
    const query = filter.trim().toLowerCase();
    return merged.filter((card) => {
      const archived = edits.archived.includes(card.id);
      if (showArchived ? !archived : archived) return false;
      return !query || `${card.name ?? ""} ${card.issuer ?? ""}`.toLowerCase().includes(query);
    });
  }, [merged, filter, showArchived, edits.archived]);

  if (!edits.ready) {
    return <div className="mt-8 h-40 animate-pulse rounded-3xl bg-white motion-reduce:animate-none" aria-hidden />;
  }

  function openExisting(card: Card) {
    setNotice("");
    setEditing(edits.drafts[card.id] ?? draftFromCard(card, edits.drafts[card.id]?.added === true || card.id.startsWith("local-")));
  }

  return (
    <section className="mt-8 rounded-3xl bg-white p-5 ring-1 ring-stone-200 sm:p-6" aria-labelledby="cards-title">
      <h2 id="cards-title" className="text-xl font-semibold tracking-tight">
        Card list
      </h2>
      <div className="mt-4 h-1 w-12 rounded-full bg-clay" aria-hidden />
      {editing ? (
        <CardEditor
          key={editing.id}
          initial={editing}
          programs={programs}
          onCancel={() => setEditing(null)}
          onDelete={
            editing.added
              ? () => {
                  edits.deleteAdded(editing.id);
                  setEditing(null);
                  setNotice("Deleted on this computer.");
                }
              : null
          }
          onDiscard={
            editing.added
              ? null
              : () => {
                  edits.discardDraft(editing.id);
                  setEditing(null);
                  setNotice("This card is using the Sheet copy again.");
                }
          }
          onSave={(draft) => {
            const saved = edits.saveDraft(draft);
            if (!saved) return false;
            setEditing(null);
            setNotice("Saved on this computer.");
            return true;
          }}
        />
      ) : (
        <>
          <p className="mt-4 text-base leading-relaxed text-stone-600">
            Disable a card to take it out of search on this computer. Archive tucks it out of this list and out of search. You can restore either one. Edits and added cards stay on this computer. The Google Sheet is unchanged.
          </p>
          {notice && <p className="mt-3 text-sm font-medium text-stone-800">{notice}</p>}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-stone-600">
              {merged.length} cards. {edits.disabled.length} disabled. {edits.archived.length} archived.
            </p>
            <button
              type="button"
              onClick={() => {
                setNotice("");
                setEditing(blankDraft());
              }}
              className="inline-flex min-h-11 items-center rounded-xl bg-clay px-4 text-sm font-medium text-white hover:bg-clay-deep"
            >
              Add card
            </button>
          </div>
          <label htmlFor="admin-card-filter" className="mt-4 block text-sm font-medium text-stone-700">
            Find a card
          </label>
          <input
            id="admin-card-filter"
            type="search"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="Type a card or a bank"
            className="mt-2 w-full rounded-2xl border border-line bg-stone-50 px-4 py-3 text-base outline-none placeholder:text-stone-500 focus:border-stone-800 focus:bg-white focus:ring-4 focus:ring-stone-100"
          />
          <button
            type="button"
            onClick={() => setShowArchived((current) => !current)}
            className="mt-3 text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4"
          >
            {showArchived ? "Show the normal list" : `Show archived (${edits.archived.length})`}
          </button>
          <ul className="mt-4 divide-y divide-stone-200">
            {shown.length === 0 && <li className="py-3 text-sm text-stone-500">No cards match.</li>}
            {shown.map((card) => {
              const program = programs.find((item) => item.id === card.reward_program_id);
              const disabled = edits.disabled.includes(card.id);
              const archived = edits.archived.includes(card.id);
              const added = edits.drafts[card.id]?.added === true || card.id.startsWith("local-");
              const status = [disabled ? "Disabled" : "", archived ? "Archived" : "", added ? "Added on this computer" : ""].filter(Boolean).join(" · ");
              return (
                <li key={card.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <CardArt card={card} size="sm" />
                    <div className="min-w-0">
                      <p className="font-medium leading-snug">{card.name ?? "Unnamed card"}</p>
                      <p className="text-sm text-stone-500">
                        {card.issuer ?? "Issuer unknown"}
                        {program?.name ? ` · ${program.name}` : ""}
                        {status ? ` · ${status}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-x-4 gap-y-2">
                    <button type="button" onClick={() => openExisting(card)} className="text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4">
                      Edit
                    </button>
                    {archived ? (
                      <button type="button" onClick={() => edits.restore(card.id)} className="text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4">
                        Restore
                      </button>
                    ) : (
                      <button type="button" onClick={() => edits.archive(card.id)} className="text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4">
                        Archive
                      </button>
                    )}
                    {disabled ? (
                      <button type="button" onClick={() => edits.enable(card.id)} className="text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4">
                        Enable
                      </button>
                    ) : (
                      <button type="button" onClick={() => edits.disable(card.id)} className="text-sm font-medium text-clay-ink underline decoration-clay/40 underline-offset-4">
                        Disable
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
