// Automatic checks for the recommendation engine. Run with: npm test (from the repo root).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { recommend, evaluateCard, pickTiles, balanceWorth, walletPointsValue } from "../src/index.ts";
import type { Card, ComparisonTile, Condition, Data, Merchant, Program, Purchase, Rule } from "../src/index.ts";

// ---------- tiny builders for fake test data ----------
const src = { id: "S1", type: "official_issuer_page", url: "https://bank.example/card", title: "Card page", published: null, last_checked: "2026-11-01", status: "verified" };

function rule(over: Partial<Rule>): Rule {
  return {
    id: "R", name: "Everyday cashback", type: "base", program_id: "cashback_gbp", rate: 0.01, rate_unit: "cashback_percent",
    priority: 1, stacking: "highest_applicable", start_date: null, end_date: null, active: true,
    calculation_method: "conditional", conditions: [], caps: [], sources: [src], ...over,
  };
}
function cond(over: Partial<Condition>): Condition {
  return { id: "C", group: "1", type: null, operator: "=", value_1: null, value_2: null, unit: null, category_id: null, merchant_id: null, membership_id: null, event_id: null, ...over };
}
function card(over: Partial<Card>): Card {
  return {
    id: "card", name: "Test Card", issuer: "Test Bank", network: "Visa", card_type: "credit", reward_program_id: "cashback_gbp",
    annual_fee: 0, fx: { rate_basis: "network_rate", markup_percent: 0, fixed_fee: 0 },
    terms_url: "https://bank.example/terms", rewards_url: null, last_verified: "2026-11-01",
    sources: [], rules: [rule({})], caps: [], benefits: [], ...over,
  };
}
const shop = (over: Partial<Merchant> = {}): Merchant => ({ id: "M1", name: "Shop", group: "Grocery", accepts_amex: true, categories: ["groceries"], flags: {}, ...over });
const programs: Program[] = [
  { id: "cashback_gbp", name: "Cashback", type: "cashback", currency: "GBP", conversions: [] },
  { id: "pts", name: "Test Points", type: "points", currency: "Test points", conversions: [{ id: "X", to_program_id: "cashback_gbp", pence_per_unit: 0.5, type: "voucher_face_value", card_ids: null }] },
  { id: "air", name: "Air Miles", type: "points", currency: "Air miles", conversions: [] },
];
const data = (cards: Card[]): Data => ({ cards, merchants: [], programs, memberships: [{ id: "club", name: "Club membership" }] });
const buy = (over: Partial<Purchase> = {}): Purchase => ({ merchant: shop(), amount: 100, foreignCurrency: false, today: "2026-11-28", ...over });
const one = (c: Card, p: Purchase = buy()) => evaluateCard(c, p, data([c]));
const hasLabel = (r: ReturnType<typeof one>, text: RegExp) => r.labels.some((l) => text.test(l.text));

// ---------- basic maths ----------
test("plain cashback: 1% on £100 is £1, fully known", () => {
  const r = one(card({}));
  assert.equal(r.tier, "known");
  assert.equal(r.netPercent, 1);
  assert.equal(r.netAmount, 1);
  assert.deepEqual(r.unknowns, []);
});

// ---------- point valuations ----------
test("points are turned into pounds using the stated value, and the value is shown", () => {
  const r = one(card({ rules: [rule({ program_id: "pts", rate: 2, rate_unit: "points_per_pound" })] }));
  assert.equal(r.netPercent, 1); // 2 points × 0.5p = 1p per £1
  assert.ok(r.maths.some((m) => m.includes("0.5p each")));
  assert.equal(r.tier, "known");
});

test("points with no £ value: points are counted, but no £ value is guessed", () => {
  const r = one(card({ rules: [rule({ program_id: "air", rate: 1.5, rate_unit: "points_per_pound" })] }));
  assert.equal(r.netPercent, null);
  assert.equal(r.tier, "points_only");
  assert.deepEqual(r.points, { amount: 150, perPound: 1.5, name: "Air miles" });
  assert.ok(r.maths.some((m) => m.includes("150 Air miles") && m.includes("£ value unknown")));
});

test("points with no £ value still show the foreign fee in pounds", () => {
  const r = one(card({ rules: [rule({ program_id: "air", rate: 1, rate_unit: "points_per_pound" })], fx: { rate_basis: null, markup_percent: 2.99, fixed_fee: 0 } }), buy({ foreignCurrency: true }));
  assert.equal(r.tier, "points_only");
  assert.equal(r.feeAmount, 2.99);
  assert.ok(r.maths.some((m) => m.includes("£2.99 in foreign fees")));
});

test("points cards rank below £ cards, and by points per £1 among themselves", () => {
  const cash = card({ id: "cash", name: "Cash", rules: [rule({ rate: 0.001 })] });
  const few = card({ id: "few", name: "Few", rules: [rule({ program_id: "air", rate: 1, rate_unit: "points_per_pound" })] });
  const many = card({ id: "many", name: "Many", rules: [rule({ program_id: "air", rate: 3, rate_unit: "points_per_pound" })] });
  const rec = recommend([few, many, cash], buy(), data([few, many, cash]));
  assert.deepEqual(rec.results.map((r) => r.card.id), ["cash", "many", "few"]);
  assert.match(rec.why, /shown separately/);
});

test("Cardmaxxer's own points valuation is used and labelled as ours", () => {
  const own: Program = { id: "own", name: "Own", type: "points", currency: "Own points", conversions: [{ id: "O", to_program_id: "cashback_gbp", pence_per_unit: 1, type: "cardmaxxer_valuation", card_ids: null }] };
  const c = card({ rules: [rule({ program_id: "own", rate: 1.5, rate_unit: "points_per_pound" })] });
  const r = evaluateCard(c, buy(), { ...data([c]), programs: [...programs, own] });
  assert.equal(r.netPercent, 1.5);
  assert.equal(r.tier, "known");
  assert.ok(r.maths.some((m) => m.includes("1p each (Cardmaxxer valuation)")));
});

test("valued points count; extra unvalued points (like Tier Points) become a label", () => {
  const c = card({ rules: [
    rule({ id: "pts", program_id: "pts", rate: 2, rate_unit: "points_per_pound" }),
    rule({ id: "tier", program_id: "air", rate: 0.1, rate_unit: "points_per_pound", stacking: "conditional" }),
  ] });
  const r = one(c);
  assert.equal(r.netPercent, 1);
  assert.equal(r.tier, "known");
  assert.ok(hasLabel(r, /Also earns 10 Air miles \(not valued in £\)/));
});

test("a points value limited to other cards is not used for this card", () => {
  const limited: Program = { ...programs[1], id: "lim", conversions: [{ ...programs[1].conversions[0], card_ids: ["someone_else"] }] };
  const c = card({ rules: [rule({ program_id: "lim", rate: 1, rate_unit: "points_per_pound" })] });
  const r = evaluateCard(c, buy(), { ...data([c]), programs: [...programs, limited] });
  assert.equal(r.netPercent, null);
});

// ---------- caps ----------
test("reward cap: 2% capped at £20 a month on a £2,000 purchase pays £20 (1%)", () => {
  const c = card({ rules: [rule({ rate: 0.02, caps: [{ id: "cap", type: "reward", amount: 20, unit: "GBP", reset_frequency: "monthly" }] })] });
  const r = one(c, buy({ amount: 2000 }));
  assert.equal(r.netAmount, 20);
  assert.equal(r.netPercent, 1);
  assert.ok(hasLabel(r, /capped at £20 a month/i));
});

test("spend cap: rate only applies to the first £1,000", () => {
  const c = card({ rules: [rule({ rate: 0.01, caps: [{ id: "cap", type: "spend", amount: 1000, unit: "GBP", reset_frequency: "monthly" }] })] });
  const r = one(c, buy({ amount: 2000 }));
  assert.equal(r.netAmount, 10);
  assert.ok(hasLabel(r, /first £1,000/));
});

test("cap below the purchase isn't applied when not reached", () => {
  const c = card({ rules: [rule({ rate: 0.02, caps: [{ id: "cap", type: "reward", amount: 20, unit: "GBP", reset_frequency: "monthly" }] })] });
  assert.equal(one(c, buy({ amount: 100 })).netAmount, 2);
});

// ---------- Amex acceptance ----------
test("shop that doesn't take Amex: Amex card is marked not accepted and ranked last", () => {
  const amex = card({ id: "amex", name: "Amex", network: "American Express", rules: [rule({ rate: 0.05 })] });
  const visa = card({ id: "visa", name: "Visa" });
  const rec = recommend([amex, visa], buy({ merchant: shop({ accepts_amex: false }) }), data([amex, visa]));
  assert.equal(rec.results[0].card.id, "visa");
  assert.equal(rec.results[1].tier, "not_accepted");
});

test("Amex acceptance not in the data: not checked (founder decision), Amex ranks on its maths", () => {
  const amex = card({ id: "amex", name: "Amex", network: "American Express", rules: [rule({ rate: 0.05 })] });
  const visa = card({ id: "visa", name: "Visa", rules: [rule({ rate: 0.005 })] });
  const rec = recommend([amex, visa], buy({ merchant: shop({ accepts_amex: null }) }), data([amex, visa]));
  assert.equal(rec.results[0].card.id, "amex");
  assert.equal(rec.results[0].tier, "known");
});

test("unknown card network doesn't make the result unknown", () => {
  assert.equal(one(card({ network: null })).tier, "known");
});

test("partly known card never ranks above a fully known card, even if it pays more", () => {
  const maybeCard = card({ id: "maybe", name: "Maybe", rules: [rule({ rate: 0.05 }), rule({ id: "b", type: "category", rate: 0.09, conditions: [cond({ type: "category", category_id: "groceries" })] })] });
  const sure = card({ id: "sure", name: "Sure", rules: [rule({ rate: 0.005 })] });
  const rec = recommend([maybeCard, sure], buy({ merchant: shop({ categories: null }) }), data([maybeCard, sure]));
  assert.equal(rec.results[0].card.id, "sure");
  assert.equal(rec.results[1].tier, "partly_known");
  assert.match(rec.why, /Some cards might pay more/);
});

// ---------- debit vs credit ----------
test("credit card over £100 shows Section 75; debit card doesn't", () => {
  assert.ok(hasLabel(one(card({ card_type: "credit" }), buy({ amount: 250 })), /Section 75/));
  assert.ok(!hasLabel(one(card({ card_type: "debit" }), buy({ amount: 250 })), /Section 75/));
});

test("unknown card type says Section 75 is unknown; nothing shown under £100", () => {
  assert.ok(hasLabel(one(card({ card_type: null }), buy({ amount: 250 })), /Section 75 protection is unknown/));
  assert.ok(!hasLabel(one(card({ card_type: null }), buy({ amount: 50 })), /Section 75/));
});

// ---------- foreign currency ----------
test("foreign fee cancels cashback: 1% − 2.99% = −1.99%", () => {
  const r = one(card({ fx: { rate_basis: "issuer_rate", markup_percent: 2.99, fixed_fee: 0 } }), buy({ foreignCurrency: true }));
  assert.equal(Math.round(r.netPercent! * 100) / 100, -1.99);
  assert.equal(r.tier, "known");
});

test("foreign-fee score shows as a label only when paying in a foreign currency", () => {
  const good = card({ fx: { rate_basis: null, markup_percent: 0, fixed_fee: 0, score: "good" } });
  const poor = card({ fx: { rate_basis: null, markup_percent: 2.99, fixed_fee: 0, score: "poor" } });
  assert.ok(hasLabel(one(good, buy({ foreignCurrency: true })), /Good for spending abroad/));
  assert.ok(hasLabel(one(poor, buy({ foreignCurrency: true })), /Poor for spending abroad: 2.99% fee/));
  assert.ok(!hasLabel(one(poor), /spending abroad/));
});

test("reward requirements (e.g. a linked savings account) show as a label", () => {
  const r = one(card({ reward_requirements: ["Chase Saver Account(s)"] }));
  assert.ok(hasLabel(r, /Rewards need a Chase Saver Account \(see the issuer's conditions\)/));
});

test("no foreign fee is counted when paying in pounds", () => {
  assert.equal(one(card({ fx: { rate_basis: null, markup_percent: 2.99, fixed_fee: 0 } })).netPercent, 1);
});

test("sterling-only rate doesn't apply to a foreign purchase; foreign rate does", () => {
  const c = card({ rules: [
    rule({ id: "gbp", rate: 0.01, conditions: [cond({ type: "currency", operator: "=", value_1: "GBP" })] }),
    rule({ id: "fx", type: "category", rate: 0.02, conditions: [cond({ type: "currency", operator: "<>", value_1: "GBP" })] }),
  ] });
  assert.equal(one(c).netPercent, 1);
  assert.equal(one(c, buy({ foreignCurrency: true })).netPercent, 2);
});

// ---------- missing data ----------
test("missing foreign fee when paying abroad: result is unknown", () => {
  const r = one(card({ fx: { rate_basis: null, markup_percent: null, fixed_fee: null } }), buy({ foreignCurrency: true }));
  assert.equal(r.netPercent, null);
  assert.equal(r.tier, "unknown");
});

test("missing fixed foreign fee is unknown too", () => {
  const r = one(card({ fx: { rate_basis: null, markup_percent: 0, fixed_fee: null } }), buy({ foreignCurrency: true }));
  assert.equal(r.tier, "unknown");
});

test("card picture link is passed through when present", () => {
  assert.equal(one(card({ image_url: "https://bank.example/card.png" })).card.image_url, "https://bank.example/card.png");
});

test("missing rate is unknown", () => {
  assert.equal(one(card({ rules: [rule({ rate: null })] })).tier, "unknown");
});

test("card with no earning rules shows 0 rewards (founder decision), clearly labelled", () => {
  const r = one(card({ rules: [], reward_program_id: null }));
  assert.equal(r.netPercent, 0);
  assert.equal(r.tier, "known");
  assert.ok(r.maths.some((m) => m.includes("none in our data yet")));
});

test("0-rewards card abroad shows the loss from foreign fees", () => {
  const r = one(card({ rules: [], fx: { rate_basis: null, markup_percent: 2.99, fixed_fee: 0 } }), buy({ foreignCurrency: true }));
  assert.equal(Math.round(r.netPercent! * 100) / 100, -2.99);
});

test("missing source is flagged", () => {
  const r = one(card({ rules: [rule({ sources: [] })], terms_url: null, rewards_url: null }));
  assert.ok(hasLabel(r, /Source link missing/));
});

test("shaky source is flagged", () => {
  const r = one(card({ rules: [rule({ sources: [{ ...src, status: "conflicting" }] })] }));
  assert.ok(hasLabel(r, /conflicting/));
});

// ---------- categories ----------
test("category bonus applies when the shop is in the category", () => {
  const c = card({ rules: [rule({}), rule({ id: "bonus", type: "category", rate: 0.03, conditions: [cond({ type: "category", category_id: "groceries" })] })] });
  const r = one(c);
  assert.equal(r.netPercent, 3);
  assert.equal(r.tier, "known");
});

test("category bonus on an unchecked shop category is counted but labelled", () => {
  const c = card({ rules: [rule({}), rule({ id: "bonus", type: "category", rate: 0.03, conditions: [cond({ type: "category", category_id: "groceries" })] })] });
  const guessed = one(c, buy({ merchant: shop({ category_status: "assumed" }) }));
  assert.equal(guessed.netPercent, 3);
  assert.ok(hasLabel(guessed, /best guess/));
  assert.ok(!hasLabel(one(c, buy({ merchant: shop({ category_status: "verified" }) })), /best guess/));
});

test("category bonus doesn't apply to a shop outside the category", () => {
  const c = card({ rules: [rule({}), rule({ id: "bonus", type: "category", rate: 0.03, conditions: [cond({ type: "category", category_id: "travel" })] })] });
  assert.equal(one(c).netPercent, 1);
});

test("unknown shop categories: base rate counts, bonus 'may apply', card is partly known", () => {
  const c = card({ rules: [rule({}), rule({ id: "bonus", type: "category", rate: 0.03, conditions: [cond({ type: "category", category_id: "groceries" })] })] });
  const r = one(c, buy({ merchant: shop({ categories: null }) }));
  assert.equal(r.netPercent, 1);
  assert.equal(r.tier, "partly_known");
  assert.ok(r.unknowns.some((u) => /may apply/.test(u)));
});

test("Amazon-style shop flag: rule applies only where the flag is TRUE", () => {
  const c = card({ rules: [rule({ rate: 0.01, conditions: [cond({ type: "merchant", merchant_id: "amazon_supported_channels" })] })] });
  assert.equal(one(c, buy({ merchant: shop({ flags: { amazon_supported_channels: true } }) })).netPercent, 1);
  assert.equal(one(c, buy({ merchant: shop({ flags: { amazon_supported_channels: false } }) })).netPercent, 0);
  const unsure = one(c, buy({ merchant: shop({ flags: { amazon_supported_channels: null } }) }));
  assert.equal(unsure.netPercent, 0);
  assert.equal(unsure.tier, "partly_known");
});

// ---------- "use the lower figure" ----------
test("spend tiers: uses the lower tier and says when it rises", () => {
  const c = card({ rules: [
    rule({ id: "t1", type: "tier", rate: 0.005, stacking: "conditional", conditions: [cond({ type: "spend", operator: "<=", value_1: "10000", unit: "GBP/Cardmembership_year" })] }),
    rule({ id: "t2", type: "tier", rate: 0.01, stacking: "conditional", conditions: [cond({ type: "spend", operator: ">", value_1: "10000", unit: "GBP/Cardmembership_year" })] }),
  ] });
  const r = one(c);
  assert.equal(r.netPercent, 0.5);
  assert.ok(hasLabel(r, /Rises to 1% cashback once you spend over £10,000 a year/));
});

test("minimum yearly spend is counted but labelled", () => {
  const c = card({ rules: [rule({ conditions: [cond({ type: "spend", operator: ">=", value_1: "3000", unit: "GBP per Cardmembership year" })] })] });
  const r = one(c);
  assert.equal(r.netPercent, 1);
  assert.ok(hasLabel(r, /at least £3,000 a year/));
});

test("intro-period rate (first 12 months) is not counted", () => {
  const c = card({ rules: [
    rule({ id: "intro", rate: 0.03, conditions: [cond({ type: "tenure_months", operator: "<=", value_1: "12" })] }),
    rule({ id: "std", rate: 0.0025, conditions: [cond({ type: "tenure_months", operator: ">", value_1: "12" })] }),
  ] });
  assert.equal(one(c).netPercent, 0.25);
});

test("per-purchase minimum spend is checked against the purchase", () => {
  const c = card({ rules: [rule({ conditions: [cond({ type: "spend", operator: ">=", value_1: "0.5", unit: "GBP" })] })] });
  assert.equal(one(c, buy({ amount: 0.4 })).netPercent, 0);
  assert.equal(one(c, buy({ amount: 10 })).netPercent, 1);
});

test("membership needed: counted, with a label", () => {
  const c = card({ rules: [rule({ conditions: [cond({ type: "membership", membership_id: "club" })] })] });
  const r = one(c);
  assert.equal(r.netPercent, 1);
  assert.ok(hasLabel(r, /Needs Club membership/));
});

test("welcome offers are not counted, only labelled", () => {
  const c = card({ rules: [rule({}), rule({ id: "promo", type: "promotion", rate: 0.05 })] });
  const r = one(c);
  assert.equal(r.netPercent, 1);
  assert.ok(hasLabel(r, /offers exist \(not counted\)/));
});

test("expired and future rules are ignored", () => {
  const c = card({ rules: [rule({}), rule({ id: "old", type: "category", rate: 0.05, end_date: "2026-01-01" }), rule({ id: "new", type: "category", rate: 0.05, start_date: "2027-01-01" })] });
  assert.equal(one(c).netPercent, 1);
});

test("rates that explicitly stack are added together", () => {
  const c = card({ rules: [rule({}), rule({ id: "extra", type: "category", rate: 0.005, stacking: "stack_additive" })] });
  assert.equal(one(c).netPercent, 1.5);
});

// ---------- ranking ----------
test("ranking: known cards by return, then partly known, then unknown, then not accepted", () => {
  const a = card({ id: "a", name: "A", rules: [rule({ rate: 0.01 })] });
  const b = card({ id: "b", name: "B", rules: [rule({ rate: 0.02 })] });
  const u = card({ id: "u", name: "U", rules: [rule({ rate: null })] });
  const p = card({ id: "p", name: "P", rules: [rule({ rate: 0.09, conditions: [cond({ type: "category", category_id: "x" })] })] });
  const pts = card({ id: "pts", name: "Pts", rules: [rule({ program_id: "air", rate: 2, rate_unit: "points_per_pound" })] });
  const no = card({ id: "no", name: "No", network: "American Express" });
  const rec = recommend([a, u, p, b, pts, no], buy({ merchant: shop({ categories: null, accepts_amex: false }) }), data([a, b, u, p, pts, no]));
  assert.deepEqual(rec.results.map((r) => r.card.id), ["b", "a", "p", "pts", "u", "no"]);
  assert.match(rec.why, /^B comes top/);
});

test("when nothing is fully known, the sentence says so", () => {
  const p = card({ id: "p", name: "P", rules: [rule({ rate: 0.02, conditions: [cond({ type: "category", category_id: "x" })] })] });
  assert.match(recommend([p], buy({ merchant: shop({ categories: null }) }), data([p])).why, /can't name a best card with confidence/);
});

// ---------- wallet ----------
test("wallet: ranking only your cards gives the same order as the full list, minus other cards", () => {
  const a = card({ id: "a", name: "A", rules: [rule({ rate: 0.01 })] });
  const b = card({ id: "b", name: "B", rules: [rule({ rate: 0.02 })] });
  const c = card({ id: "c", name: "C", rules: [rule({ rate: 0.03 })] });
  const all = recommend([a, b, c], buy(), data([a, b, c])).results.map((r) => r.card.id);
  const mine = recommend([a, c], buy(), data([a, b, c])).results.map((r) => r.card.id);
  assert.deepEqual(mine, ["c", "a"]);
  assert.deepEqual(all.filter((id) => mine.includes(id)), mine);
});

test("wallet with no cards gives no results and a clear sentence", () => {
  const rec = recommend([], buy(), data([]));
  assert.equal(rec.results.length, 0);
  assert.match(rec.why, /Add some cards/);
});

function cardTile(tiles: ComparisonTile[], badge: "overall" | "free" | "wallet") {
  const tile = tiles.find((t) => t.kind === "card" && t.badges.includes(badge));
  assert.ok(tile && tile.kind === "card");
  return tile;
}

test("breakdown separates cashback and a category bonus, and a foreign fee comes off", () => {
  const r = one(card({
    rules: [
      rule({ id: "base", rate: 0.01, type: "base" }),
      rule({
        id: "bonus", name: "Groceries", type: "category", rate: 0.02, stacking: "stack_additive",
        conditions: [cond({ type: "category", operator: "=", category_id: "groceries" })],
      }),
    ],
    fx: { rate_basis: "issuer_rate", markup_percent: 2.99, fixed_fee: 0 },
  }), buy({ foreignCurrency: true }));
  assert.equal(r.parts.find((p) => p.kind === "cashback")?.amount, 1);
  assert.equal(r.parts.find((p) => p.kind === "bonus")?.amount, 2);
  assert.equal(r.parts.find((p) => p.kind === "fee")?.amount, -2.99);
  assert.equal(Math.round(r.netAmount! * 100) / 100, 0.01);
});

test("perks are not added into the pound return", () => {
  const r = one(card({ benefits: [{ id: "B", type: "insurance", name: "Travel insurance", value: 275, unit: "GBP/year (advertised value)" }] }));
  assert.equal(r.netAmount, 1);
  assert.ok(r.parts.every((p) => p.amount !== 275));
  assert.ok(hasLabel(r, /^Travel insurance$/));
  assert.equal(hasLabel(r, /for trips, not this shop/), false);
  const both = one(card({
    benefits: [
      { id: "L", type: "lounge", name: "Airport lounge passes", value: 4, unit: "passes/year" },
      { id: "I", type: "insurance", name: "Travel insurance", value: 275, unit: "GBP/year (advertised value)" },
    ],
  }));
  assert.equal(both.labels.find((label) => label.text === "Airport lounge passes")?.perk, "lounge");
  assert.equal(both.labels.find((label) => label.text === "Travel insurance")?.perk, "cover");
  assert.equal(hasLabel(both, /for trips, not this shop/), false);
});

test("a saved points balance uses the same pence as a search", () => {
  const own: Program = {
    id: "own", name: "Own", type: "points", currency: "Own points",
    conversions: [{ id: "O", to_program_id: "cashback_gbp", pence_per_unit: 1, type: "cardmaxxer_valuation", card_ids: null }],
  };
  const valued = card({ id: "gold", reward_program_id: "own", rules: [rule({ program_id: "own", rate: 1, rate_unit: "points_per_pound" })] });
  const bundle = (cards: Card[]): Data => ({ cards, merchants: [], programs: [...programs, own], memberships: [] });
  const search = evaluateCard(valued, buy(), bundle([valued]));
  const held = balanceWorth(valued, bundle([valued]).programs, 2568);
  assert.equal(held?.pence, search.pointValue?.pence);
  assert.equal(held?.pounds, 25.68);
  assert.equal(held?.how, " (Cardmaxxer valuation)");
  assert.ok(search.maths.some((m) => m.includes("1p each") && m.includes("Cardmaxxer valuation")));

  const yours = evaluateCard(valued, buy(), bundle([valued]), { own: 2 });
  const heldYours = balanceWorth(valued, bundle([valued]).programs, 2568, { own: 2 });
  assert.equal(heldYours?.pence, yours.pointValue?.pence);
  assert.equal(heldYours?.source, "yours");
  assert.equal(heldYours?.pounds, 51.36);

  const premiumOnly: Program = {
    id: "yon", name: "Yon", type: "points", currency: "Yon points",
    conversions: [{ id: "Y", to_program_id: "cashback_gbp", pence_per_unit: 0.1, type: "cardmaxxer_valuation", card_ids: ["premium"] }],
  };
  const freeYon = card({ id: "free-yon", reward_program_id: "yon", rules: [rule({ program_id: "yon", rate: 1, rate_unit: "points_per_pound" })] });
  const premium = card({ id: "premium", reward_program_id: "yon", rules: [rule({ program_id: "yon", rate: 1, rate_unit: "points_per_pound" })] });
  const yonData = (cards: Card[]): Data => ({ cards, merchants: [], programs: [premiumOnly], memberships: [] });
  assert.equal(evaluateCard(freeYon, buy(), yonData([freeYon])).pointValue, null);
  assert.equal(balanceWorth(freeYon, yonData([freeYon]).programs, 1000)?.pounds, null);
  const premiumSearch = evaluateCard(premium, buy(), yonData([premium]));
  const premiumHeld = balanceWorth(premium, yonData([premium]).programs, 1000);
  assert.equal(premiumHeld?.pence, premiumSearch.pointValue?.pence);
  assert.equal(premiumHeld?.pounds, 1);

  const airCard = card({ id: "aircard", reward_program_id: "air", rules: [rule({ program_id: "air", rate: 1, rate_unit: "points_per_pound" })] });
  assert.equal(evaluateCard(airCard, buy(), data([airCard])).pointValue, null);
  assert.equal(balanceWorth(airCard, programs, 150)?.pounds, null);
  assert.equal(balanceWorth(card({}), programs, 10), null);
});

test("a wallet total counts a shared points balance once and leaves out an unknown rate", () => {
  const own: Program = {
    id: "own", name: "Own", type: "points", currency: "Own points",
    conversions: [{ id: "O", to_program_id: "cashback_gbp", pence_per_unit: 1, type: "cardmaxxer_valuation", card_ids: null }],
  };
  const gold = card({ id: "gold", reward_program_id: "own", rules: [rule({ program_id: "own", rate: 1, rate_unit: "points_per_pound" })] });
  const platinum = card({ id: "plat", name: "Platinum", reward_program_id: "own", rules: [rule({ program_id: "own", rate: 1, rate_unit: "points_per_pound" })] });
  const airCard = card({ id: "aircard", reward_program_id: "air", rules: [rule({ program_id: "air", rate: 1, rate_unit: "points_per_pound" })] });
  const list = [...programs, own];
  const total = walletPointsValue([gold, platinum, airCard, card({})], list, { own: 2568, air: 100 });
  assert.equal(total.pounds, 25.68);
  assert.equal(total.lines.length, 2);
  assert.equal(total.lines.find((line) => line.programId === "own")?.pounds, balanceWorth(gold, list, 2568)?.pounds);
  assert.equal(total.lines.find((line) => line.programId === "air")?.reason, "unknown");
  assert.equal(walletPointsValue([gold], list, {}, ).pounds, null);

  const yours = walletPointsValue([gold, platinum], list, { own: 2568 }, { own: 2 });
  assert.equal(yours.pounds, balanceWorth(gold, list, 2568, { own: 2 })?.pounds);

  const premiumOnly: Program = {
    id: "yon", name: "Yon", type: "points", currency: "Yon points",
    conversions: [{ id: "Y", to_program_id: "cashback_gbp", pence_per_unit: 0.1, type: "cardmaxxer_valuation", card_ids: ["premium"] }],
  };
  const freeYon = card({ id: "free-yon", reward_program_id: "yon", rules: [rule({ program_id: "yon", rate: 1, rate_unit: "points_per_pound" })] });
  const premium = card({ id: "premium", reward_program_id: "yon", rules: [rule({ program_id: "yon", rate: 1, rate_unit: "points_per_pound" })] });
  const mixed = walletPointsValue([freeYon, premium], [premiumOnly], { yon: 1000 });
  assert.equal(mixed.pounds, null);
  assert.equal(mixed.lines[0]?.reason, "varies");
  assert.equal(walletPointsValue([premium], [premiumOnly], { yon: 1000 }).pounds, 1);
});

test("a signed-in value replaces the default pence per point", () => {
  const c = card({ rules: [rule({ program_id: "pts", rate: 2, rate_unit: "points_per_pound" })] });
  const r = evaluateCard(c, buy(), data([c]), { pts: 1 });
  assert.equal(r.netPercent, 2);
  assert.equal(r.pointValue?.source, "yours");
  assert.equal(r.pointValue?.pence, 1);
  assert.ok(r.maths.some((m) => m.includes("your value")));
});

test("tiles: a paid card can win overall while a free card wins the free tile", () => {
  const paid = card({ id: "paid", name: "Paid", annual_fee: 95, rules: [rule({ rate: 0.03 })] });
  const free = card({ id: "free", name: "Free", annual_fee: 0, monthly_fee: 0, rules: [rule({ rate: 0.01 })] });
  const weak = card({ id: "weak", name: "Weak", annual_fee: 0, monthly_fee: 0, rules: [rule({ rate: 0.005 })] });
  const tiles = pickTiles(recommend([free, paid, weak], buy(), data([free, paid, weak])).results, []);
  assert.equal(tiles[0].slot, "wallet");
  assert.equal(tiles[0].kind, "empty");
  if (tiles[0].kind === "empty") assert.equal(tiles[0].reason, "no_wallet");
  assert.equal(cardTile(tiles, "overall").result.card.id, "paid");
  assert.deepEqual(cardTile(tiles, "overall").badges, ["overall"]);
  assert.equal(cardTile(tiles, "free").result.card.id, "free");
  assert.equal(tiles[1].slot, "overall");
  assert.equal(tiles[2].slot, "free");
});

test("tiles: the same card is shown again when it wins more than one tile", () => {
  const best = card({ id: "best", name: "Best", annual_fee: 0, monthly_fee: 0, rules: [rule({ rate: 0.02 })] });
  const next = card({ id: "next", name: "Next", annual_fee: 0, monthly_fee: 0, rules: [rule({ rate: 0.01 })] });
  const paid = card({ id: "paid", name: "Paid", annual_fee: 50, rules: [rule({ rate: 0.005 })] });
  const tiles = pickTiles(recommend([next, paid, best], buy(), data([next, paid, best])).results, ["best"]);
  assert.equal(tiles.length, 3);
  assert.equal(tiles[0].kind, "card");
  assert.equal(tiles[1].kind, "card");
  assert.equal(tiles[2].kind, "card");
  if (tiles[0].kind === "card" && tiles[1].kind === "card" && tiles[2].kind === "card") {
    assert.equal(tiles[0].slot, "wallet");
    assert.equal(tiles[0].result.card.id, "best");
    assert.equal(tiles[0].gainVsOverall, 0);
    assert.equal(tiles[1].slot, "overall");
    assert.equal(tiles[1].result.card.id, "best");
    assert.equal(tiles[1].inWallet, true);
    assert.equal(tiles[2].slot, "free");
    assert.equal(tiles[2].result.card.id, "best");
    assert.equal(tiles[2].inWallet, true);
  }
});

test("tiles: a monthly fee keeps a card out of the free slot", () => {
  const sub = card({ id: "sub", name: "Sub", annual_fee: 0, monthly_fee: 17.99, rules: [rule({ rate: 0.05 })] });
  const free = card({ id: "free", name: "Free", annual_fee: 0, monthly_fee: 0, rules: [rule({ rate: 0.01 })] });
  const tiles = pickTiles(recommend([sub, free], buy(), data([sub, free])).results, []);
  assert.equal(cardTile(tiles, "overall").result.card.id, "sub");
  assert.equal(cardTile(tiles, "free").result.card.id, "free");
});

test("tiles: an unknown monthly fee is not treated as free", () => {
  const mystery = card({ id: "m", name: "Mystery", annual_fee: 0, monthly_fee: null, rules: [rule({ rate: 0.04 })] });
  const free = card({ id: "free", name: "Free", annual_fee: 0, monthly_fee: 0, rules: [rule({ rate: 0.01 })] });
  const tiles = pickTiles(recommend([mystery, free], buy(), data([mystery, free])).results, []);
  assert.equal(cardTile(tiles, "free").result.card.id, "free");
});

test("tiles: wallet gain is the pound gap versus the best overall card", () => {
  const best = card({ id: "best", name: "Best", annual_fee: 95, rules: [rule({ rate: 0.03 })] });
  const mine = card({ id: "mine", name: "Mine", annual_fee: 0, monthly_fee: 0, rules: [rule({ rate: 0.01 })] });
  const tiles = pickTiles(recommend([best, mine], buy(), data([best, mine])).results, ["mine"]);
  assert.equal(cardTile(tiles, "wallet").gainVsOverall, 2);
});

// ---------- real data smoke test ----------
test("real data: every card at every shop gives a sensible result", () => {
  const read = (f: string) => JSON.parse(fs.readFileSync(new URL(`../../../data/${f}`, import.meta.url), "utf8"));
  const cards = read("cards.json").cards as Card[];
  const merchants = read("merchants.json").merchants as Merchant[];
  const prog = read("programs.json");
  const real: Data = { cards, merchants, programs: prog.programs, memberships: prog.memberships };
  for (const merchant of merchants) {
    for (const foreignCurrency of [false, true]) {
      const rec = recommend(cards, { merchant, amount: 100, foreignCurrency, today: "2026-11-28" }, real);
      assert.equal(rec.results.length, cards.length);
      for (const r of rec.results) {
        if (r.netPercent !== null) assert.ok(Number.isFinite(r.netPercent) && r.netPercent > -10 && r.netPercent < 20, `${r.card.id} at ${merchant.name}: ${r.netPercent}`);
        if (r.tier === "known") assert.equal(r.unknowns.length, 0);
        if (r.netAmount !== null) {
          assert.ok(r.parts.every((p) => p.amount !== null), `${r.card.id} at ${merchant.name}: £ return with a blank breakdown line`);
          const sum = Math.round(r.parts.reduce((s, p) => s + (p.amount ?? 0), 0) * 100) / 100;
          const drift = Math.abs(Math.round((sum - r.netAmount) * 100) / 100);
          assert.ok(drift <= 0.02, `${r.card.id} at ${merchant.name}: breakdown ${sum} vs net ${r.netAmount}`);
        }
      }
      // Rule: nothing with unknowns ranks above something fully known.
      const firstNotKnown = rec.results.findIndex((r) => r.tier !== "known");
      if (firstNotKnown >= 0) assert.ok(rec.results.slice(firstNotKnown).every((r) => r.tier !== "known"));
    }
  }
});
