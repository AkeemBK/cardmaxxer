import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canAccess,
  canReadCatalogue,
  deletePromo,
  dropExpired,
  platformStore,
  promoIsLive,
  promoReminderSentence,
  promoValuePounds,
  upsertPromo,
  visiblePromos,
  type PersonalPromo,
  type PersonalResource,
  type PromoContext,
} from "./access-rules.ts";

const owner = { email: "owner@example.com" };
const ctx: PromoContext = { merchantIds: new Set(["M1", "M2"]), cardIds: new Set(["card"]) };
const today = "2026-12-03";

function promo(over: Partial<PersonalPromo> = {}): PersonalPromo {
  return {
    id: "p1",
    cardId: "card",
    merchantId: "M1",
    percent: 8,
    expiresOn: "2026-12-20",
    updatedAt: "2026-12-03T12:00:00.000Z",
    ...over,
  };
}

const resources: PersonalResource[] = ["wallet", "points", "pointValue", "promo"];

test("personal data is readable and writable only by the owner", () => {
  for (const resource of resources) {
    assert.equal(canAccess(null, owner.email, "read", resource), false);
    assert.equal(canAccess(null, owner.email, "write", resource), false);
    assert.equal(canAccess({ email: "other@example.com" }, owner.email, "read", resource), false);
    assert.equal(canAccess({ email: "other@example.com" }, owner.email, "write", resource), false);
    assert.equal(canAccess({ email: "Owner@Example.com" }, owner.email, "write", resource), true);
  }
});

test("the card catalogue is public to read", () => {
  assert.equal(canReadCatalogue(), true);
});

test("Supabase, when connected, is Postgres plus sign-in, and the rules stay in this file", () => {
  assert.equal(platformStore.mode, "device");
  assert.equal(platformStore.plannedHost, "Supabase");
  assert.equal(platformStore.cloudRole, "postgres_and_sign_in");
  assert.equal(platformStore.accessLivesIn, "app_code");
  assert.equal(platformStore.userRecord, "ours");
  assert.equal(platformStore.passwordHash, "host_standard_bcrypt");
  assert.equal(platformStore.storage, false);
  assert.equal(platformStore.realtime, false);
});

test("a promo must name a known shop and a known card", () => {
  const blank = upsertPromo(owner, owner.email, [], { cardId: "card", merchantId: "  ", percent: 8, expiresOn: null }, ctx, today, { id: "new", updatedAt: today });
  assert.equal(blank.ok, false);
  if (!blank.ok) assert.equal(blank.issue, "shop_required");

  const unknown = upsertPromo(owner, owner.email, [], { cardId: "card", merchantId: "nope", percent: 8, expiresOn: null }, ctx, today, { id: "new", updatedAt: today });
  assert.equal(unknown.ok, false);
  if (!unknown.ok) assert.equal(unknown.issue, "unknown_shop");

  const card = upsertPromo(owner, owner.email, [], { cardId: "missing", merchantId: "M1", percent: 8, expiresOn: null }, ctx, today, { id: "new", updatedAt: today });
  assert.equal(card.ok, false);
  if (!card.ok) assert.equal(card.issue, "unknown_card");
});

test("the percent and the end date are checked, and a past date is refused", () => {
  const badPercent = upsertPromo(owner, owner.email, [], { cardId: "card", merchantId: "M1", percent: 8.555, expiresOn: null }, ctx, today, { id: "new", updatedAt: today });
  assert.equal(badPercent.ok, false);
  if (!badPercent.ok) assert.equal(badPercent.issue, "percent");

  const badDate = upsertPromo(owner, owner.email, [], { cardId: "card", merchantId: "M1", percent: 8, expiresOn: "2026-02-31" }, ctx, today, { id: "new", updatedAt: today });
  assert.equal(badDate.ok, false);
  if (!badDate.ok) assert.equal(badDate.issue, "date");

  const passed = upsertPromo(owner, owner.email, [], { cardId: "card", merchantId: "M1", percent: 8, expiresOn: "2026-12-02" }, ctx, today, { id: "new", updatedAt: today });
  assert.equal(passed.ok, false);
  if (!passed.ok) assert.equal(passed.issue, "date_passed");

  const todayOk = upsertPromo(owner, owner.email, [], { cardId: "card", merchantId: "M1", percent: 8, expiresOn: today }, ctx, today, { id: "new", updatedAt: today });
  assert.equal(todayOk.ok, true);
});

test("someone else cannot add or see a promo", () => {
  const saved = upsertPromo({ email: "other@example.com" }, owner.email, [], { cardId: "card", merchantId: "M1", percent: 8, expiresOn: null }, ctx, today, { id: "new", updatedAt: today });
  assert.equal(saved.ok, false);
  if (!saved.ok) assert.equal(saved.issue, "forbidden");
  assert.deepEqual(visiblePromos({ email: "other@example.com" }, owner.email, [promo()], today), []);
  assert.deepEqual(visiblePromos(null, owner.email, [promo()], today), []);
});

test("saving the same shop again replaces the percent, and a second shop is kept", () => {
  const first = upsertPromo(owner, owner.email, [], { cardId: "card", merchantId: "M1", percent: 8, expiresOn: null }, ctx, today, { id: "a", updatedAt: today });
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const replaced = upsertPromo(owner, owner.email, first.promos, { cardId: "card", merchantId: "M1", percent: 10, expiresOn: "2026-12-10" }, ctx, today, { id: "b", updatedAt: today, editingId: "a" });
  assert.equal(replaced.ok, true);
  if (!replaced.ok) return;
  assert.equal(replaced.promos.length, 1);
  assert.equal(replaced.promos[0].id, "a");
  assert.equal(replaced.promos[0].percent, 10);

  const second = upsertPromo(owner, owner.email, replaced.promos, { cardId: "card", merchantId: "M2", percent: 5, expiresOn: null }, ctx, today, { id: "c", updatedAt: today });
  assert.equal(second.ok, true);
  if (!second.ok) return;
  assert.equal(second.promos.length, 2);
});

test("a points multiplier sits beside cashback at the same shop and is not a percent", () => {
  const cash = upsertPromo(owner, owner.email, [], { cardId: "card", merchantId: "M1", percent: 8, kind: "cashback", expiresOn: null }, ctx, today, { id: "cash", updatedAt: today });
  assert.equal(cash.ok, true);
  if (!cash.ok) return;
  const points = upsertPromo(owner, owner.email, cash.promos, { cardId: "card", merchantId: "M1", percent: 5, kind: "points", expiresOn: null }, ctx, today, { id: "pts", updatedAt: today });
  assert.equal(points.ok, true);
  if (!points.ok) return;
  assert.equal(points.promos.length, 2);
  assert.equal(points.promos.find((item) => item.kind === "points")?.percent, 5);

  const low = upsertPromo(owner, owner.email, points.promos, { cardId: "card", merchantId: "M1", percent: 0.05, kind: "points", expiresOn: null }, ctx, today, { id: "bad", updatedAt: today });
  assert.equal(low.ok, false);
  if (!low.ok) assert.equal(low.issue, "multiplier");

  const sentence = promoReminderSentence({ kind: "points", percent: 5, expiresOn: null, today });
  assert.match(sentence, /5x points at this shop/);
  assert.doesNotMatch(sentence, /%|£/);
});

test("an expired promo disappears", () => {
  const list = [promo({ expiresOn: "2026-12-02" }), promo({ id: "p2", merchantId: "M2", expiresOn: null })];
  assert.equal(promoIsLive("2026-12-02", today), false);
  assert.equal(promoIsLive(today, today), true);
  const dropped = dropExpired(list, today);
  assert.equal(dropped.removed, 1);
  assert.deepEqual(visiblePromos(owner, owner.email, list, today).map((item) => item.id), ["p2"]);
  const removed = deletePromo(owner, owner.email, dropped.promos, "p2");
  assert.equal(removed.ok, true);
  if (removed.ok) assert.equal(removed.promos.length, 0);
});

test("the offer value is the typed percent of the purchase, to the penny", () => {
  assert.equal(promoValuePounds(100, 3), 3);
  assert.equal(promoValuePounds(33.33, 8), 2.67);
  assert.equal(promoValuePounds(0, 10), 0);
  assert.equal(promoValuePounds(Number.NaN, 3), null);
  const sentence = promoReminderSentence({ percent: 8, expiresOn: "2026-12-16", today });
  assert.match(sentence, /8% of this purchase/);
  assert.match(sentence, /13 days left/);
  assert.match(sentence, /log into your bank to activate the offer/);
  assert.doesNotMatch(sentence, /wins|best card/i);
});
