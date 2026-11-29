"use client";

// Admin edits to cards, saved only on this computer. The Google Sheet is unchanged.
// A rate is confirmed only when it has a source link and a checked date.

import { useMemo, useSyncExternalStore } from "react";
import type { Card, Rule, Source } from "@engine";

const KEY = "cardmaxxer.card-edits.v1";
const HIDDEN_KEY = "cardmaxxer.hidden-cards.v1";
const EVENT = "cardmaxxer-card-edits-change";

export type RuleKind = "everyday" | "bonus" | "welcome";
export type RateUnit = "cashback_percent" | "points_per_pound";

export type RuleDraft = {
  id: string;
  kind: RuleKind;
  rateText: string;
  rateUnit: RateUnit;
  sourceUrl: string;
  sourceTitle: string;
  lastChecked: string;
  /** Fixed welcome amounts stay as they are. The editor does not turn them into a percent. */
  locked?: boolean;
  original?: Rule;
};

export type CardDraft = {
  id: string;
  name: string;
  issuer: string;
  network: string;
  reward_program_id: string;
  image_url: string;
  rules: RuleDraft[];
  added: boolean;
};

type Store = {
  disabled: string[];
  archived: string[];
  drafts: Record<string, CardDraft>;
  migratedHidden: boolean;
};

const EMPTY: Store = { disabled: [], archived: [], drafts: {}, migratedHidden: false };

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

function ids(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function parse(raw: string | null): Store {
  if (!raw) return { ...EMPTY, drafts: {} };
  try {
    const value = JSON.parse(raw) as Partial<Store>;
    const drafts: Record<string, CardDraft> = {};
    if (value.drafts && typeof value.drafts === "object") {
      for (const [id, draft] of Object.entries(value.drafts)) {
        if (draft && typeof draft === "object" && typeof draft.name === "string") drafts[id] = draft;
      }
    }
    return {
      disabled: ids(value.disabled),
      archived: ids(value.archived),
      drafts,
      migratedHidden: value.migratedHidden === true,
    };
  } catch {
    return { ...EMPTY, drafts: {} };
  }
}

function hiddenIds(): string[] {
  try {
    return ids(JSON.parse(window.localStorage.getItem(HIDDEN_KEY) ?? "null"));
  } catch {
    return [];
  }
}

function load(): Store {
  let store: Store;
  try {
    store = parse(window.localStorage.getItem(KEY));
  } catch {
    return { ...EMPTY, drafts: {} };
  }
  if (store.migratedHidden) return store;
  const disabled = [...new Set([...store.disabled, ...hiddenIds()])];
  const next = { ...store, disabled, migratedHidden: true };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    return next;
  }
  return next;
}

function save(store: Store): boolean {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(EVENT));
  return true;
}

function kindOf(type: string | null): RuleKind {
  if (type === "promotion" || type === "event") return "welcome";
  if (type === "category" || type === "merchant") return "bonus";
  return "everyday";
}

function typeOf(kind: RuleKind): Rule["type"] {
  if (kind === "welcome") return "promotion";
  if (kind === "bonus") return "category";
  return "base";
}

function formatRate(rate: number, unit: RateUnit) {
  const shown = unit === "cashback_percent" ? rate * 100 : rate;
  return String(Math.round(shown * 1000) / 1000);
}

export function ruleToDraft(rule: Rule): RuleDraft {
  const source = rule.sources.find((item) => item.url || item.last_checked) ?? rule.sources[0];
  const editable = rule.rate_unit === "cashback_percent" || rule.rate_unit === "points_per_pound" || rule.rate_unit == null;
  const unit: RateUnit = rule.rate_unit === "points_per_pound" ? "points_per_pound" : "cashback_percent";
  return {
    id: rule.id,
    kind: kindOf(rule.type),
    rateText: editable && typeof rule.rate === "number" ? formatRate(rule.rate, unit) : "",
    rateUnit: unit,
    sourceUrl: source?.url ?? "",
    sourceTitle: source?.title ?? "",
    lastChecked: source?.last_checked ?? "",
    locked: !editable,
    original: rule,
  };
}

export function draftFromCard(card: Card, added = false): CardDraft {
  return {
    id: card.id,
    name: card.name ?? "",
    issuer: card.issuer ?? "",
    network: card.network ?? "",
    reward_program_id: card.reward_program_id ?? "",
    image_url: card.image_url ?? "",
    rules: card.rules.map(ruleToDraft),
    added,
  };
}

export function blankDraft(): CardDraft {
  return {
    id: `local-${crypto.randomUUID()}`,
    name: "",
    issuer: "",
    network: "",
    reward_program_id: "",
    image_url: "",
    rules: [],
    added: true,
  };
}

export function blankRule(): RuleDraft {
  return {
    id: `rule-${crypto.randomUUID()}`,
    kind: "everyday",
    rateText: "",
    rateUnit: "cashback_percent",
    sourceUrl: "",
    sourceTitle: "",
    lastChecked: "",
  };
}

export function rateProblem(rule: RuleDraft): string | null {
  const text = rule.rateText.trim().replace("%", "");
  if (!text) return null;
  const n = Number(text);
  if (!Number.isFinite(n) || n < 0) return "Enter the rate as a number, such as 1 or 0.5.";
  if (rule.rateUnit === "cashback_percent" && n > 100) return "Enter cashback as a percent up to 100.";
  if (n > 1000) return "Enter points per £1 up to 1000.";
  return null;
}

export function rateIsConfirmed(rule: RuleDraft) {
  return rateProblem(rule) === null && rule.rateText.trim() !== "" && rule.sourceUrl.trim().startsWith("http") && /^\d{4}-\d{2}-\d{2}$/.test(rule.lastChecked);
}

function parsedRate(rule: RuleDraft): number | null {
  if (rateProblem(rule) || !rule.rateText.trim()) return null;
  const n = Number(rule.rateText.trim().replace("%", ""));
  return rule.rateUnit === "cashback_percent" ? n / 100 : n;
}

function ruleFromDraft(draft: RuleDraft, programId: string | null): Rule {
  if (draft.locked && draft.original) return draft.original;
  const original = draft.original;
  const sameKind = original ? kindOf(original.type) === draft.kind : false;
  const url = draft.sourceUrl.trim();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(draft.lastChecked) ? draft.lastChecked : null;
  const source: Source | null =
    url || date
      ? {
          id: `${draft.id}-src`,
          type: "official_issuer_page",
          url: url.startsWith("http") ? url : null,
          title: draft.sourceTitle.trim() || "Source",
          published: null,
          last_checked: date,
          status: url.startsWith("http") && date ? "verified" : "needs_review",
        }
      : null;
  const base: Rule = original ?? {
    id: draft.id,
    name: draft.kind === "welcome" ? "Welcome offer" : draft.kind === "bonus" ? "Bonus" : "Everyday rate",
    type: typeOf(draft.kind),
    program_id: programId,
    rate: null,
    rate_unit: draft.rateUnit,
    priority: null,
    stacking: null,
    start_date: null,
    end_date: null,
    active: true,
    calculation_method: null,
    conditions: [],
    caps: [],
    sources: [],
  };
  return {
    ...base,
    type: sameKind ? original?.type ?? typeOf(draft.kind) : typeOf(draft.kind),
    program_id: original?.program_id ?? programId,
    rate_unit: draft.rateUnit,
    rate: rateIsConfirmed(draft) ? parsedRate(draft) : null,
    sources: source ? [source] : [],
  };
}

function applyDraft(card: Card, draft: CardDraft | undefined): Card {
  if (!draft) return card;
  return {
    ...card,
    name: draft.name.trim() || card.name,
    issuer: draft.issuer.trim() || card.issuer,
    network: draft.network.trim() || null,
    reward_program_id: draft.reward_program_id || null,
    image_url: draft.image_url.trim() || null,
    rules: draft.rules.map((rule) => ruleFromDraft(rule, draft.reward_program_id || card.reward_program_id)),
  };
}

export function cardFromDraft(draft: CardDraft): Card {
  return {
    id: draft.id,
    name: draft.name.trim() || "Unnamed card",
    issuer: draft.issuer.trim() || null,
    network: draft.network.trim() || null,
    card_type: null,
    reward_program_id: draft.reward_program_id || null,
    annual_fee: null,
    fx: { rate_basis: null, markup_percent: null, fixed_fee: null },
    terms_url: null,
    rewards_url: null,
    image_url: draft.image_url.trim() || null,
    last_verified: null,
    sources: [],
    rules: draft.rules.map((rule) => ruleFromDraft(rule, draft.reward_program_id || null)),
    caps: [],
    benefits: [],
  };
}

export function mergeCards(cards: Card[], drafts: Record<string, CardDraft>) {
  const merged = cards.map((card) => applyDraft(card, drafts[card.id]));
  const known = new Set(cards.map((card) => card.id));
  for (const draft of Object.values(drafts)) {
    if (draft.added && !known.has(draft.id)) merged.push(cardFromDraft(draft));
  }
  return merged;
}

export function readCardImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 480;
      const scale = Math.min(1, max / Math.max(img.width, 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("This browser could not read that picture."));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const data = canvas.toDataURL("image/jpeg", 0.82);
      if (data.length > 400_000) reject(new Error("That picture is too large. Try a smaller one."));
      else resolve(data);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file is not a picture this browser can use."));
    };
    img.src = url;
  });
}

let snapshotCache = "";

function getSnapshot() {
  const json = JSON.stringify(load());
  if (json === snapshotCache) return snapshotCache;
  snapshotCache = json;
  return snapshotCache;
}

export function useCardEdits() {
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => null);
  const store = useMemo(() => parse(raw), [raw]);
  const outOfSearch = (id: string) => store.disabled.includes(id) || store.archived.includes(id);

  return {
    ready: raw !== null,
    disabled: store.disabled,
    archived: store.archived,
    drafts: store.drafts,
    outOfSearch,
    disable: (id: string) => {
      const current = load();
      save({ ...current, disabled: [...new Set([...current.disabled, id])] });
    },
    enable: (id: string) => {
      const current = load();
      save({ ...current, disabled: current.disabled.filter((item) => item !== id) });
    },
    archive: (id: string) => {
      const current = load();
      save({ ...current, archived: [...new Set([...current.archived, id])] });
    },
    restore: (id: string) => {
      const current = load();
      save({ ...current, archived: current.archived.filter((item) => item !== id) });
    },
    saveDraft: (draft: CardDraft) => {
      const current = load();
      return save({ ...current, drafts: { ...current.drafts, [draft.id]: draft } });
    },
    discardDraft: (id: string) => {
      const current = load();
      const drafts = { ...current.drafts };
      delete drafts[id];
      return save({ ...current, drafts });
    },
    deleteAdded: (id: string) => {
      const current = load();
      const drafts = { ...current.drafts };
      delete drafts[id];
      return save({
        ...current,
        drafts,
        disabled: current.disabled.filter((item) => item !== id),
        archived: current.archived.filter((item) => item !== id),
      });
    },
  };
}
