/**
 * Platform access rules.
 *
 * This file decides who may read or change a person's data, and what a
 * shop promo is allowed to contain. The device store calls these functions.
 * A later cloud store must call them too, before it reads or writes.
 *
 * Supabase is the planned host. It is not connected. The founders will
 * sign up later. Until they say the account exists, keep platformStore.mode
 * as "device" and remind them when work touches accounts, the wallet, or promos.
 *
 * When Supabase is connected, use it only as ordinary Postgres plus sign-in.
 * That is what makes a later move small:
 * - These checks stay in this file. Do not move them into Supabase row
 *   policies. Those policies call auth.uid(), which exists only inside Supabase.
 * - Wallet, points, and promo rows point at our own users table. They do
 *   not point only at Supabase's auth.users table. The sign-in id can sit
 *   on our user row as an ordinary column, so it can be rewritten later.
 * - Passwords stay in the host's normal sign-in table as bcrypt. Do not
 *   invent a second password format.
 * - Do not use Supabase Storage or Realtime.
 * - Keep the tables ordinary Postgres, so pg_dump and pg_restore can move them.
 *
 * A shop promo never changes which card wins. The recommendation engine
 * must not read this file.
 */

export const platformStore = {
  mode: "device",
  plannedHost: "Supabase",
  /** Ordinary database plus sign-in. Not a place that owns the access rules. */
  cloudRole: "postgres_and_sign_in",
  /** Who may read or write is decided in this file, not in database policies. */
  accessLivesIn: "app_code",
  /** Personal rows will point at our users table, not only the host sign-in table. */
  userRecord: "ours",
  /** Host sign-in stores bcrypt. Do not add a second password format. */
  passwordHash: "host_standard_bcrypt",
  storage: false,
  realtime: false,
} as const;

export type Actor = { email: string } | null;

/** Data that belongs to one signed-in person. */
export type PersonalResource = "wallet" | "points" | "pointValue" | "promo";

export type AccessAction = "read" | "write";

const OWNER_ONLY: Record<PersonalResource, Record<AccessAction, "owner">> = {
  wallet: { read: "owner", write: "owner" },
  points: { read: "owner", write: "owner" },
  pointValue: { read: "owner", write: "owner" },
  promo: { read: "owner", write: "owner" },
};

export function normaliseEmail(email: string) {
  return email.trim().toLowerCase();
}

/** The card catalogue is public to read. Rates still come from the Google Sheet. */
export function canReadCatalogue() {
  return true;
}

/**
 * Personal rows are readable and writable only by their owner.
 * A guest, or a different account, is refused.
 */
export function canAccess(actor: Actor, ownerEmail: string, action: AccessAction, resource: PersonalResource) {
  const rule = OWNER_ONLY[resource][action];
  if (rule !== "owner") return false;
  if (!actor?.email || !ownerEmail.trim()) return false;
  return normaliseEmail(actor.email) === normaliseEmail(ownerEmail);
}

/** cashback: a percent of the shop bill. points: a multiplier at that shop, such as 5 for 5x points. */
export type PromoKind = "cashback" | "points";

export type PersonalPromo = {
  id: string;
  cardId: string;
  merchantId: string;
  /**
   * For cashback, 8 means 8%. For points, 5 means 5x points at that shop.
   * Never a rate from the card catalogue. Older saved offers have no kind and are cashback.
   */
  percent: number;
  kind?: PromoKind;
  /** Inclusive end date, YYYY-MM-DD. null means they did not set one. */
  expiresOn: string | null;
  updatedAt: string;
};

export type PromoInput = {
  cardId: string;
  merchantId: string;
  percent: number;
  expiresOn: string | null;
  kind?: PromoKind;
};

export function promoKind(promo: { kind?: PromoKind | null }): PromoKind {
  return promo.kind === "points" ? "points" : "cashback";
}

export type PromoContext = {
  merchantIds: ReadonlySet<string>;
  cardIds: ReadonlySet<string>;
};

export type PromoIssue =
  | "sign_in"
  | "forbidden"
  | "shop_required"
  | "unknown_shop"
  | "unknown_card"
  | "percent"
  | "multiplier"
  | "date"
  | "date_passed"
  | "too_many"
  | "missing";

export const MAX_PROMOS_PER_CARD = 40;

export function promoIssueMessage(issue: PromoIssue) {
  switch (issue) {
    case "sign_in":
      return "Sign in to save a promo on this device.";
    case "forbidden":
      return "You can only change your own promos.";
    case "shop_required":
      return "Choose a shop. A promo has to name one.";
    case "unknown_shop":
      return "Choose a shop from the list.";
    case "unknown_card":
      return "That card is not on the list.";
    case "percent":
      return "Enter a percent from 0.01 to 100, with up to two decimal places.";
    case "multiplier":
      return "Enter a points multiplier from 0.1x to 50x, with up to two decimal places.";
    case "date":
      return "Enter a real end date, or leave it blank.";
    case "date_passed":
      return "That end date has already passed. Pick today or a later day, or leave it blank.";
    case "too_many":
      return "This card already has 40 personalised offers. Remove one to add another.";
    case "missing":
      return "That promo is no longer on this card.";
  }
}

export function localDateISO(now = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function promoIsLive(expiresOn: string | null, today: string) {
  if (!expiresOn) return true;
  return expiresOn >= today;
}

export function daysLeft(expiresOn: string | null, today: string) {
  if (!expiresOn) return null;
  const start = Date.parse(`${today}T00:00:00`);
  const end = Date.parse(`${expiresOn}T00:00:00`);
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return Math.round((end - start) / 86_400_000);
}

export function daysLeftLabel(expiresOn: string | null, today: string) {
  const days = daysLeft(expiresOn, today);
  if (days === null) return "No end date";
  if (days <= 0) return "Last day";
  if (days === 1) return "1 day left";
  return `${days} days left`;
}

export function formatPromoPercent(percent: number) {
  const text = percent.toFixed(2).replace(/\.?0+$/, "");
  return `${text}%`;
}

function formatMultiplier(amount: number) {
  const text = amount.toFixed(2).replace(/\.?0+$/, "");
  return `${text}x`;
}

/** How a saved offer is written on the card. Points stay as a multiplier and are not turned into pounds. */
export function formatPromoOffer(promo: { kind?: PromoKind | null; percent: number }) {
  if (promoKind(promo) === "points") return `${formatMultiplier(promo.percent)} points`;
  return formatPromoPercent(promo.percent);
}

/** Pounds from a typed percent and the purchase amount. Rounded to the nearest penny. */
export function promoValuePounds(amount: number, percent: number) {
  if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(percent)) return null;
  return Math.round(amount * percent) / 100;
}

export function promoReminderSentence(input: { kind?: PromoKind | null; percent: number; expiresOn: string | null; today: string }) {
  const when = input.expiresOn ? `${daysLeftLabel(input.expiresOn, input.today)}.` : "No end date.";
  const offer =
    promoKind(input) === "points"
      ? `${formatMultiplier(input.percent)} points at this shop.`
      : `${formatPromoPercent(input.percent)} of this purchase.`;
  return `${offer} ${when} You may need to log into your bank to activate the offer.`;
}

function amountAllowed(kind: PromoKind, amount: number) {
  if (!Number.isFinite(amount)) return false;
  const scaled = amount * 100;
  const rounded = Math.round(scaled);
  if (Math.abs(scaled - rounded) >= 1e-6) return false;
  if (kind === "points") return rounded >= 10 && rounded <= 5_000;
  return rounded >= 1 && rounded <= 10_000;
}

function realCalendarDate(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function checkFields(input: PromoInput, ctx: PromoContext, today: string): { ok: true; value: PromoInput } | { ok: false; issue: PromoIssue } {
  const merchantId = input.merchantId.trim();
  const cardId = input.cardId.trim();
  if (!merchantId) return { ok: false, issue: "shop_required" };
  if (!ctx.merchantIds.has(merchantId)) return { ok: false, issue: "unknown_shop" };
  if (!cardId || !ctx.cardIds.has(cardId)) return { ok: false, issue: "unknown_card" };
  const kind: PromoKind = input.kind === "points" ? "points" : "cashback";
  if (!amountAllowed(kind, input.percent)) return { ok: false, issue: kind === "points" ? "multiplier" : "percent" };
  if (input.expiresOn !== null) {
    if (!realCalendarDate(input.expiresOn)) return { ok: false, issue: "date" };
    if (input.expiresOn < today) return { ok: false, issue: "date_passed" };
  }
  return {
    ok: true,
    value: {
      cardId,
      merchantId,
      percent: Math.round(input.percent * 100) / 100,
      expiresOn: input.expiresOn,
      kind,
    },
  };
}

function refused(actor: Actor): PromoIssue {
  return actor?.email ? "forbidden" : "sign_in";
}

/** Promos the owner is allowed to see. Expired ones are left out. */
export function visiblePromos(actor: Actor, ownerEmail: string, promos: PersonalPromo[], today: string) {
  if (!canAccess(actor, ownerEmail, "read", "promo")) return [];
  return promos.filter((promo) => promoIsLive(promo.expiresOn, today));
}

/** Expired promos are removed. The caller saves the list that comes back. */
export function dropExpired(promos: PersonalPromo[], today: string) {
  const live = promos.filter((promo) => promoIsLive(promo.expiresOn, today));
  return { promos: live, removed: promos.length - live.length };
}

export function upsertPromo(
  actor: Actor,
  ownerEmail: string,
  promos: PersonalPromo[],
  input: PromoInput,
  ctx: PromoContext,
  today: string,
  stamp: { id: string; updatedAt: string; editingId?: string | null },
): { ok: true; promos: PersonalPromo[] } | { ok: false; issue: PromoIssue } {
  if (!canAccess(actor, ownerEmail, "write", "promo")) return { ok: false, issue: refused(actor) };
  const checked = checkFields(input, ctx, today);
  if (!checked.ok) return checked;

  let current = promos.slice();
  if (stamp.editingId) {
    const editing = current.find((promo) => promo.id === stamp.editingId);
    if (!editing) return { ok: false, issue: "missing" };
    if (editing.cardId !== checked.value.cardId) return { ok: false, issue: "forbidden" };
    current = current.filter((promo) => promo.id !== stamp.editingId);
  }

  const existing = current.find(
    (promo) =>
      promo.cardId === checked.value.cardId &&
      promo.merchantId === checked.value.merchantId &&
      promoKind(promo) === promoKind(checked.value),
  );
  const onCard = current.filter((promo) => promo.cardId === checked.value.cardId).length;
  if (!existing && onCard >= MAX_PROMOS_PER_CARD) return { ok: false, issue: "too_many" };

  const next: PersonalPromo = {
    id: existing?.id ?? stamp.editingId ?? stamp.id,
    ...checked.value,
    updatedAt: stamp.updatedAt,
  };
  const without = current.filter((promo) => promo.id !== next.id);
  return { ok: true, promos: [...without, next] };
}

export function deletePromo(
  actor: Actor,
  ownerEmail: string,
  promos: PersonalPromo[],
  id: string,
): { ok: true; promos: PersonalPromo[] } | { ok: false; issue: PromoIssue } {
  if (!canAccess(actor, ownerEmail, "write", "promo")) return { ok: false, issue: refused(actor) };
  if (!promos.some((promo) => promo.id === id)) return { ok: false, issue: "missing" };
  return { ok: true, promos: promos.filter((promo) => promo.id !== id) };
}
