// The recommendation engine: given a purchase, works out what each card is worth.
//
// Principles (see CLAUDE.md "Accuracy rules"):
// - Never guess. Anything missing becomes "unknown" and is listed in `unknowns`.
// - Cards with unknowns never rank above cards whose numbers are all known.
// - When a rate depends on the user (yearly spend, how long they've had the card,
//   intro offers), use the standard, lower figure and say so in a label.
// - Benefits without a clear money value are labels, never part of the score.
import type {
  Card, CardResult, ComparisonTile, Condition, Data, Label, PointValueUsed, PointsEarned, Program, Purchase, Recommendation, ReturnLine, Rule, ShownSource, Tier,
} from "./types.ts";

type Verdict = "yes" | "no" | "unknown";

const EVERYDAY_RULE_TYPES = new Set(["base", "tier", "category", "merchant"]);
const OFFER_RULE_TYPES = new Set(["promotion", "event"]);
const SHAKY_SOURCE = new Set(["conflicting", "needs_review", "expired"]);

// ---------- formatting ----------
export function fmtPercent(n: number): string {
  const r = Math.round(n * 100) / 100;
  return `${Number.isInteger(r) ? r : r.toFixed(2).replace(/0$/, "")}%`;
}
export function fmtPounds(n: number): string {
  const sign = n < 0 ? "−" : "";
  return `${sign}£${Math.abs(n).toFixed(2)}`;
}
const fmtNumber = (n: number) => (Math.round(n * 1000) / 1000).toLocaleString("en-GB", { maximumFractionDigits: 3 });
const fmtMoney = (n: number) => `£${n.toLocaleString("en-GB")}`;

// ---------- conditions ----------
function compare(a: number, op: string, b: number): Verdict {
  switch (op) {
    case "=": return a === b ? "yes" : "no";
    case ">=": return a >= b ? "yes" : "no";
    case "<=": return a <= b ? "yes" : "no";
    case ">": return a > b ? "yes" : "no";
    case "<": return a < b ? "yes" : "no";
    case "<>": case "not=": return a !== b ? "yes" : "no";
    default: return "unknown";
  }
}

function matchSet(has: boolean | null, op: string): Verdict {
  if (has === null) return "unknown";
  if (op === "=") return has ? "yes" : "no";
  if (op === "<>" || op === "not=") return has ? "no" : "yes";
  return "unknown";
}

type ConditionOutcome = {
  verdict: Verdict;
  label?: Label;
  /** Set when this condition fails only because it's a higher spend tier (e.g. "over £10,000 a year"). */
  higherTierAfter?: number;
};

export function evaluateCondition(c: Condition, p: Purchase, data: Pick<Data, "memberships">): ConditionOutcome {
  const op = c.operator;
  if (!op) return { verdict: "unknown" };
  const unit = (c.unit ?? "").toLowerCase();

  switch (c.type) {
    case "spend": {
      const v = Number(c.value_1);
      if (!Number.isFinite(v)) return { verdict: "unknown" };
      const cumulative = /year|month|accumulated|annual/.test(unit);
      if (!cumulative) return { verdict: compare(p.amount, op, v) }; // per-purchase minimum
      // Depends on the user's total spend, which we don't know: use the standard, lower tier.
      if (op === "<=" || op === "<") return { verdict: "yes" };
      if (op === ">") return { verdict: "no", higherTierAfter: v };
      if (op === ">=") {
        if (v <= 0) return { verdict: "yes" };
        return { verdict: "yes", label: { kind: "info", text: `Only if you spend at least ${fmtMoney(v)} a year on this card` } };
      }
      return { verdict: "unknown" };
    }
    case "currency": {
      const cur = (c.value_1 ?? "").toUpperCase();
      if (cur !== "GBP") return { verdict: "unknown" };
      const paysInGbp = !p.foreignCurrency;
      return { verdict: matchSet(paysInGbp, op) };
    }
    case "category": {
      const id = c.category_id ?? c.value_1;
      if (!id) return { verdict: "unknown" };
      const has = p.merchant.categories === null ? null : p.merchant.categories.includes(id);
      const verdict = matchSet(has, op);
      // A bonus that relies on a shop category we haven't checked yet is counted, but labelled.
      if (verdict === "yes" && has && p.merchant.category_status !== "verified") {
        return { verdict, label: { kind: "info", text: "Shop category is our best guess, not yet checked" } };
      }
      return { verdict };
    }
    case "merchant": {
      const id = c.merchant_id ?? c.value_1;
      if (!id) return { verdict: "unknown" };
      let has: boolean | null;
      if (id === p.merchant.id) has = true;
      else if (id in p.merchant.flags) has = p.merchant.flags[id];
      else if (/^M\d+$/.test(id)) has = false; // a different shop
      else has = null; // e.g. a personalised offer we can't see
      return { verdict: matchSet(has, op) };
    }
    case "membership": {
      // Assume the user has the membership the card needs, and say so.
      const id = c.membership_id ?? c.value_1;
      const name = data.memberships.find((m) => m.id === id)?.name ?? id ?? "a membership";
      if (op === "=") return { verdict: "yes", label: { kind: "info", text: `Needs ${name}` } };
      return { verdict: "unknown" };
    }
    case "tenure_months": {
      // Intro-period rates depend on when you got the card: assume the intro period is over.
      if (op === "<=" || op === "<") return { verdict: "no" };
      if (op === ">" || op === ">=") return { verdict: "yes" };
      return { verdict: "unknown" };
    }
    case "date":
    case "event":
      // Time-limited or personal events: not counted.
      return { verdict: "no" };
    default:
      return { verdict: "unknown" };
  }
}

type RuleOutcome = { verdict: Verdict; labels: Label[]; higherTierAfter?: number };

/** Conditions in the same group must all pass (AND). Any passing group is enough (OR). */
export function evaluateRule(rule: Rule, p: Purchase, data: Pick<Data, "memberships">): RuleOutcome {
  if (rule.conditions.length === 0) return { verdict: "yes", labels: [] };
  const groups = new Map<string, Condition[]>();
  for (const c of rule.conditions) {
    const g = c.group ?? "1";
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g)!.push(c);
  }
  let sawUnknown = false;
  let higherTierAfter: number | undefined;
  for (const conds of groups.values()) {
    const outcomes = conds.map((c) => evaluateCondition(c, p, data));
    const failed = outcomes.filter((o) => o.verdict === "no");
    if (failed.length === 0 && outcomes.every((o) => o.verdict === "yes")) {
      return { verdict: "yes", labels: outcomes.flatMap((o) => (o.label ? [o.label] : [])) };
    }
    if (failed.length === 0) sawUnknown = true;
    if (failed.length > 0 && failed.every((o) => o.higherTierAfter !== undefined)) {
      higherTierAfter = failed[0].higherTierAfter;
    }
  }
  return { verdict: sawUnknown ? "unknown" : "no", labels: [], higherTierAfter };
}

// ---------- valuing a rule ----------
type RuleValue = {
  percent: number | null;
  text: string;
  unknownReason?: string;
  points?: { perPound: number; name: string };
  pointValue?: PointValueUsed;
};

function ownPence(programId: string, overrides?: Record<string, number>) {
  const n = overrides?.[programId];
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  const rounded = Math.round(n * 100) / 100;
  if (rounded < 0.01 || rounded > 10) return null;
  return rounded;
}

/** The pence-per-point figure a search would use for this card. One lookup, so a wallet balance cannot disagree. */
function pointRate(program: Program, cardId: string, overrides?: Record<string, number>) {
  const yours = ownPence(program.id, overrides);
  const conv = program.conversions.find(
    (c) => c.to_program_id === "cashback_gbp" && c.pence_per_unit !== null && (c.card_ids === null || c.card_ids.includes(cardId)),
  );
  const pence = yours ?? conv?.pence_per_unit ?? null;
  if (pence === null) return { pence: null, source: null as "default" | "yours" | null, how: "" };
  const source = yours === null ? "default" as const : "yours" as const;
  const how = source === "yours" ? " (your value)" : conv?.type === "cardmaxxer_valuation" ? " (Cardmaxxer valuation)" : conv?.type ? `, as ${conv.type.replace(/_/g, " ")}` : "";
  return { pence, source, how };
}

/** What a saved points balance is worth. null when the card does not earn points. A missing rate stays unknown. */
export type BalanceWorth = {
  name: string;
  pence: number | null;
  pounds: number | null;
  source: "default" | "yours" | null;
  /** The same phrase a search prints, such as " (Cardmaxxer valuation)". */
  how: string;
};

export function balanceWorth(card: Card, programs: Program[], balance: number, overrides?: Record<string, number>): BalanceWorth | null {
  const program = programs.find((item) => item.id === card.reward_program_id);
  if (!program || program.type !== "points") return null;
  if (!Number.isFinite(balance) || balance < 0) return null;
  const name = program.currency ?? program.name ?? "points";
  const rate = pointRate(program, card.id, overrides);
  if (rate.pence === null || rate.source === null) return { name, pence: null, pounds: null, source: null, how: "" };
  return { name, pence: rate.pence, pounds: Math.round(balance * rate.pence) / 100, source: rate.source, how: rate.how };
}

export type WalletPointsLine = {
  programId: string;
  name: string;
  balance: number;
  pounds: number | null;
  /** unknown: no £ rate. varies: the cards in the wallet do not share one rate. */
  reason: "unknown" | "varies" | null;
};

export type WalletPointsTotal = {
  /** Sum of the balances that have one known £ value. null when none do. */
  pounds: number | null;
  lines: WalletPointsLine[];
};

/** Pound value of the points balances on these cards. A shared balance is counted once. A missing or conflicting rate is left out. */
export function walletPointsValue(cards: Card[], programs: Program[], balances: Record<string, number>, overrides?: Record<string, number>): WalletPointsTotal {
  const groups = new Map<string, Card[]>();
  for (const card of cards) {
    const program = programs.find((item) => item.id === card.reward_program_id);
    if (!program || program.type !== "points") continue;
    const list = groups.get(program.id);
    if (list) list.push(card);
    else groups.set(program.id, [card]);
  }
  const lines: WalletPointsLine[] = [];
  for (const [programId, group] of groups) {
    const balance = balances[programId];
    if (typeof balance !== "number" || !Number.isFinite(balance) || balance < 0) continue;
    const program = programs.find((item) => item.id === programId);
    const name = program?.currency ?? program?.name ?? "points";
    const figures = group.map((card) => balanceWorth(card, programs, balance, overrides)?.pounds ?? null);
    const known = [...new Set(figures.filter((figure): figure is number => figure !== null))];
    if (known.length === 1 && figures.every((figure) => figure === known[0])) {
      lines.push({ programId, name, balance, pounds: known[0], reason: null });
    } else if (known.length === 0) {
      lines.push({ programId, name, balance, pounds: null, reason: "unknown" });
    } else {
      lines.push({ programId, name, balance, pounds: null, reason: "varies" });
    }
  }
  lines.sort((a, b) => a.name.localeCompare(b.name, "en-GB"));
  const valued = lines.filter((line) => line.pounds !== null);
  const pounds = valued.length === 0 ? null : Math.round(valued.reduce((sum, line) => sum + (line.pounds ?? 0), 0) * 100) / 100;
  return { pounds, lines };
}

export function valueRule(rule: Rule, card: Card, programs: Program[], overrides?: Record<string, number>): RuleValue {
  const program = programs.find((x) => x.id === rule.program_id);
  if (rule.rate === null) return { percent: null, text: "rate unknown", unknownReason: `${rule.name ?? rule.id}: rate unknown` };

  if (rule.rate_unit === "cashback_percent") {
    const pct = rule.rate * 100;
    const paidAs = program && program.id !== "cashback_gbp" && program.currency ? ` (paid as ${program.currency})` : "";
    return { percent: pct, text: `${fmtPercent(pct)} cashback${paidAs}` };
  }

  if (rule.rate_unit === "points_per_pound") {
    const name = program?.currency ?? program?.name ?? rule.program_id ?? "points";
    const earn = `${fmtNumber(rule.rate)} ${name} per £1`;
    if (!program) {
      return { percent: null, text: `${earn}`, unknownReason: `We don't have "${rule.program_id}" in our points list, so its value is unknown`, points: { perPound: rule.rate, name } };
    }
    const rate = pointRate(program, card.id, overrides);
    if (rate.pence === null || rate.source === null) {
      return { percent: null, text: `${earn}`, unknownReason: `We don't have a £ value for ${name}`, points: { perPound: rule.rate, name } };
    }
    const pct = rule.rate * rate.pence;
    const pointValue: PointValueUsed = { programId: program.id, name, pence: rate.pence, source: rate.source };
    return { percent: pct, text: `${earn} × ${fmtNumber(rate.pence)}p each${rate.how} = ${fmtPercent(pct)}`, points: { perPound: rule.rate, name }, pointValue };
  }

  return { percent: null, text: "not a per-£ rate", unknownReason: `${rule.name ?? rule.id}: not a per-£ rate` };
}

function isLive(rule: Rule, today: string): boolean {
  if (rule.active === false) return false;
  if (rule.start_date && rule.start_date > today) return false;
  if (rule.end_date && rule.end_date < today) return false;
  return true;
}

// ---------- one card ----------
export function evaluateCard(card: Card, p: Purchase, data: Data, overrides?: Record<string, number>): CardResult {
  const shop = p.merchant.name ?? "this shop";
  const labels: Label[] = [];
  const unknowns: string[] = [];
  const maths: string[] = [];
  let tier: Tier | null = null;

  // 1. Will the shop take this card?
  // Founder decision (2026-11-28): Amex acceptance isn't checked for now. Only a shop
  // explicitly marked "doesn't accept Amex" in the Sheet (accepts_amex = FALSE) has an effect.
  if (card.network === "American Express" && p.merchant.accepts_amex === false) {
    tier = "not_accepted";
    labels.push({ kind: "warning", text: `${shop} doesn't accept American Express` });
  }

  // 2. Earning rules.
  const live = card.rules.filter((r) => isLive(r, p.today));
  const everyday = live.filter((r) => EVERYDAY_RULE_TYPES.has(r.type ?? "") && r.calculation_method !== "user_input_required");
  if (live.some((r) => r.calculation_method === "user_input_required" && EVERYDAY_RULE_TYPES.has(r.type ?? ""))) {
    labels.push({ kind: "info", text: `Personalised offers in the ${card.issuer ?? "issuer"} app may pay more (not counted)` });
  }
  if (live.some((r) => OFFER_RULE_TYPES.has(r.type ?? ""))) {
    labels.push({ kind: "info", text: "New-customer or limited-time offers exist (not counted)" });
  }

  type Scored = { rule: Rule; value: RuleValue; outcome: RuleOutcome };
  const scored: Scored[] = everyday.map((rule) => ({ rule, value: valueRule(rule, card, data.programs, overrides), outcome: evaluateRule(rule, p, data) }));
  const confirmed = scored.filter((s) => s.outcome.verdict === "yes");
  const maybe = scored.filter((s) => s.outcome.verdict === "unknown");

  for (const s of scored) {
    if (s.outcome.verdict === "no" && s.outcome.higherTierAfter !== undefined) {
      labels.push({ kind: "info", text: `Rises to ${s.value.text.replace(/ = .*$/, "")} once you spend over ${fmtMoney(s.outcome.higherTierAfter)} a year` });
    }
  }

  let rewardPercent: number | null = null;
  let applied: Scored[] = [];
  let points: PointsEarned | null = null;
  const rawParts: ReturnLine[] = [];
  if (confirmed.length === 0) {
    // Founder decision (2026-11-28): no confirmed earning rate counts as 0 rewards, not unknown.
    rewardPercent = 0;
    rawParts.push({ kind: "cashback", label: "Cashback", amount: 0, detail: "No confirmed rewards" });
    if (maybe.length) {
      maths.push("Earn: 0 confirmed (a bonus may apply)");
      for (const m of maybe) {
        unknowns.push(`${m.value.percent !== null ? `${fmtPercent(m.value.percent)} ` : ""}${m.rule.name ?? "a bonus"} may apply, but we can't confirm ${shop} qualifies`);
      }
    } else if (everyday.length === 0) {
      maths.push("Earn: 0 rewards (none in our data yet)");
    } else {
      maths.push(`Earn: 0 (none of this card's rates apply at ${shop})`);
    }
  } else {
    // If a card earns something we can value (e.g. Avios) plus points we can't (e.g. BA Tier Points,
    // which are for airline status), count the valued part and show the rest as a label.
    let usable = confirmed;
    if (confirmed.some((s) => s.value.percent !== null)) {
      for (const s of confirmed.filter((x) => x.value.percent === null && x.value.points)) {
        const { perPound, name } = s.value.points!;
        labels.push({ kind: "info", text: `Also earns ${fmtNumber(perPound * p.amount)} ${name} (not valued in £)` });
      }
      usable = confirmed.filter((x) => !(x.value.percent === null && x.value.points));
    }
    const valueUnknown = usable.filter((s) => s.value.percent === null);
    if (valueUnknown.length && valueUnknown.every((s) => s.value.points)) {
      // Points we can't turn into £: show how many you'd earn, but never rank them against £.
      const best = [...valueUnknown].sort((a, b) => b.value.points!.perPound - a.value.points!.perPound)[0];
      const { perPound, name } = best.value.points!;
      points = { amount: Math.round(perPound * p.amount * 100) / 100, perPound, name };
      maths.push(`Earn: ${best.value.text} = ${fmtNumber(points.amount)} ${name} on ${fmtPounds(p.amount)} (£ value unknown)`);
      rawParts.push({ kind: "points", label: "Points value", amount: null, detail: `${fmtNumber(points.amount)} ${name} (£ value unknown)` });
      applied = [best];
      for (const l of best.outcome.labels) labels.push(l);
      for (const cap of best.rule.caps) {
        if (cap.amount !== null) labels.push({ kind: "info", text: `Capped at ${fmtNumber(cap.amount)} ${cap.unit ?? ""}`.trim() });
      }
    } else if (valueUnknown.length) {
      for (const s of valueUnknown) unknowns.push(s.value.unknownReason ?? "Value unknown");
      maths.push(`Earn: ${valueUnknown[0].value.text}`);
      rawParts.push({ kind: "cashback", label: "Cashback", amount: null, detail: valueUnknown[0].value.unknownReason ?? "Value unknown" });
      applied = valueUnknown;
    } else {
      const additive = usable.filter((s) => s.rule.stacking === "stack_additive");
      const others = usable.filter((s) => s.rule.stacking !== "stack_additive");
      if (others.length > 1 && others.some((s) => s.rule.stacking === "unknown" || s.rule.stacking === null)) {
        labels.push({ kind: "info", text: "Not sure if this card's rates add together, so we count only the highest" });
      }
      const best = others.sort((a, b) => (b.value.percent ?? 0) - (a.value.percent ?? 0))[0];
      applied = [...(best ? [best] : []), ...additive];
      rewardPercent = 0;
      for (const s of applied) {
        let pct = s.value.percent ?? 0;
        // Caps: assume the user hasn't used up the cap yet, and say so.
        for (const cap of s.rule.caps) {
          if (cap.amount === null) continue;
          const per = cap.reset_frequency ? ` a ${cap.reset_frequency.replace(/ly$/, "").replace(/^annual$/, "year")}` : "";
          if (cap.type === "reward" && cap.unit === "GBP") {
            const reward = (p.amount * pct) / 100;
            if (reward > cap.amount) pct = (cap.amount / p.amount) * 100;
            labels.push({ kind: "info", text: `Cashback capped at ${fmtMoney(cap.amount)}${per} (assumes you haven't reached it)` });
          } else if (cap.type === "spend" && cap.unit === "GBP") {
            if (p.amount > cap.amount) pct = (pct * cap.amount) / p.amount;
            labels.push({ kind: "info", text: `This rate applies to the first ${fmtMoney(cap.amount)} of spend${per} (assumes you haven't reached it)` });
          } else {
            labels.push({ kind: "info", text: `Capped at ${fmtNumber(cap.amount)} ${cap.unit ?? ""}${per}`.trim() });
          }
        }
        rewardPercent += pct;
        maths.push(`Earn: ${s.value.text}${pct !== s.value.percent ? ` (cap applied: ${fmtPercent(pct)})` : ""}`);
        rawParts.push(partFromRule(s.rule, (p.amount * pct) / 100, s.value.text));
      }
      for (const l of applied.flatMap((s) => s.outcome.labels)) labels.push(l);
      // A bonus we can't confirm might beat what we can confirm.
      for (const m of maybe) {
        if (m.value.percent === null || m.value.percent > rewardPercent) {
          unknowns.push(`${m.value.percent !== null ? `${fmtPercent(m.value.percent)} ` : ""}${m.rule.name ?? "a bonus"} may apply, but we can't confirm ${shop} qualifies`);
        }
      }
    }
  }
  for (const cap of card.caps) {
    if (cap.amount !== null) labels.push({ kind: "info", text: `Card limit: ${fmtNumber(cap.amount)} ${cap.unit ?? ""}`.trim() });
  }

  for (const req of card.reward_requirements ?? []) {
    labels.push({ kind: "info", text: `Rewards need a ${req.replace(/\(s\)$/, "")} (see the issuer's conditions)` });
  }

  // 3. Foreign currency fees.
  let feePercent: number | null = 0;
  if (p.foreignCurrency && card.fx.score) {
    const fee = card.fx.markup_percent;
    if (card.fx.score === "good") labels.push({ kind: "benefit", text: "Good for spending abroad" });
    else if (card.fx.score === "medium") labels.push({ kind: "info", text: `Medium for spending abroad${fee ? `: ${fmtPercent(fee)} fee` : ": extra fee at weekends"}` });
    else if (card.fx.score === "poor") labels.push({ kind: "warning", text: `Poor for spending abroad${fee !== null ? `: ${fmtPercent(fee)} fee` : ""}` });
  }
  if (p.foreignCurrency) {
    const { markup_percent: m, fixed_fee: f } = card.fx;
    if (m === null) {
      feePercent = null;
      unknowns.push("Foreign transaction fee unknown");
      maths.push("Foreign fee: unknown");
    } else if (f === null) {
      feePercent = null;
      unknowns.push(`Foreign fee is ${fmtPercent(m)}, but we don't know if there's also a fixed fee per transaction`);
      maths.push(`Foreign fee: ${fmtPercent(m)} + unknown fixed fee`);
    } else {
      feePercent = m + (f / p.amount) * 100;
      maths.push(
        feePercent === 0
          ? "Foreign fee: none"
          : f
            ? `Foreign fee: −${fmtPercent(m)} and ${fmtPounds(f)} per transaction = −${fmtPercent(feePercent)}`
            : `Foreign fee: −${fmtPercent(m)}`,
      );
    }
  }

  const feeAmount = feePercent !== null ? Math.round(p.amount * feePercent) / 100 : null;
  if (p.foreignCurrency) {
    rawParts.push({
      kind: "fee",
      label: "Foreign fee",
      amount: feeAmount === null ? null : -feeAmount,
      detail: feeAmount === null ? "Foreign fee unknown" : feeAmount === 0 ? "No foreign fee" : null,
    });
  }

  // 4. Net result.
  const netPercent = !points && rewardPercent !== null && feePercent !== null ? rewardPercent - feePercent : null;
  const netAmount = netPercent !== null ? Math.round(p.amount * netPercent) / 100 : null;
  const parts = reconcileParts(aggregateParts(rawParts), netAmount);
  if (netPercent !== null) maths.push(`Net: ${fmtPercent(netPercent)} = ${fmtPounds(netAmount!)} on ${fmtPounds(p.amount)}`);
  else if (points && feeAmount) maths.push(`You also pay ${fmtPounds(feeAmount)} in foreign fees`);
  else if (maths.length === 0) maths.push("Earn: unknown");

  // 5. Benefits (labels only, never part of the score).
  // Lounge access and travel cover are separate labels on every shop. We never turn them into pounds.
  for (const b of card.benefits) {
    const name = b.name ?? b.type ?? "Benefit";
    const travelCover = (b.type === "insurance" || b.type === "travel") && /insur|cover/i.test(name) && /travel|trip/i.test(name);
    if (b.type === "lounge") labels.push({ kind: "benefit", text: name, perk: "lounge" });
    else if (travelCover) labels.push({ kind: "benefit", text: name, perk: "cover" });
    else if (b.type === "purchase_protection" || b.type === "insurance" || b.type === "travel") labels.push({ kind: "benefit", text: name });
    else if (b.type === "fx" && p.foreignCurrency) labels.push({ kind: "benefit", text: name });
  }
  if (p.amount > 100 && p.amount <= 30000) {
    if (card.card_type === "credit") labels.push({ kind: "benefit", text: "Section 75 protection (credit card, £100 to £30,000)" });
    else if (card.card_type === null) labels.push({ kind: "info", text: "Credit or debit: unknown, so Section 75 protection is unknown" });
  }

  // 6. Sources.
  const sources = pickSources(card, applied.map((s) => s.rule));
  if (sources.length === 0) labels.push({ kind: "warning", text: "Source link missing" });
  if (sources.some((s) => !s.last_checked)) labels.push({ kind: "warning", text: "Last-checked date missing for a source" });
  const shaky = [...card.sources, ...applied.flatMap((s) => s.rule.sources)].find((s) => s.status && SHAKY_SOURCE.has(s.status));
  if (shaky) labels.push({ kind: "warning", text: `One of our sources for this card is marked "${shaky.status!.replace("_", " ")}"` });

  if (tier === null) tier = points ? "points_only" : netPercent === null ? "unknown" : unknowns.length ? "partly_known" : "known";

  let headline = points ? `${fmtNumber(points.amount)} ${points.name}` : netPercent !== null ? `${fmtPercent(netPercent)} back` : "an unknown amount back";
  if (p.foreignCurrency && feePercent !== null) headline += feePercent === 0 ? " with no foreign fee" : ` after a ${fmtPercent(feePercent)} foreign fee`;

  const pointValue = applied.map((s) => s.value.pointValue).find((value) => value !== undefined) ?? null;

  return {
    card, tier, netPercent, netAmount, rewardPercent, feePercent, points, feeAmount,
    parts, maths, unknowns, labels: dedupeLabels(labels), sources, headline, pointValue,
  };
}

function dedupeLabels(labels: Label[]): Label[] {
  const seen = new Set<string>();
  return labels.filter((l) => (seen.has(l.text) ? false : (seen.add(l.text), true)));
}

function pickSources(card: Card, appliedRules: Rule[]): ShownSource[] {
  const out: ShownSource[] = [];
  const add = (title: string, url: string | null, last: string | null, status: string | null) => {
    if (url && out.some((s) => s.url === url)) return;
    out.push({ title, url, last_checked: last, status });
  };
  for (const r of appliedRules) for (const s of r.sources) add(s.title ?? "Issuer page", s.url, s.last_checked, s.status);
  if (out.length === 0) {
    const official = card.sources.find((s) => s.url && s.type?.startsWith("official"));
    if (official) add(official.title ?? "Issuer page", official.url, official.last_checked, official.status);
  }
  if (out.length === 0 && (card.rewards_url || card.terms_url)) {
    add(card.rewards_url ? "Rewards page" : "Terms", card.rewards_url ?? card.terms_url, card.last_verified, null);
  }
  return out.slice(0, 3);
}

// ---------- breakdown lines ----------
function partFromRule(rule: Rule, amount: number, detail: string): ReturnLine {
  const kind: ReturnLine["kind"] = rule.type === "category" || rule.type === "merchant" ? "bonus" : rule.rate_unit === "points_per_pound" ? "points" : "cashback";
  const label = kind === "bonus" ? "Bonus" : kind === "points" ? "Points value" : "Cashback";
  return { kind, label, amount, detail };
}

function aggregateParts(lines: ReturnLine[]): ReturnLine[] {
  const order: ReturnLine["kind"][] = ["cashback", "points", "bonus", "fee"];
  const labels: Record<ReturnLine["kind"], string> = {
    cashback: "Cashback",
    points: "Points value",
    bonus: "Bonus",
    fee: "Foreign fee",
  };
  const out: ReturnLine[] = [];
  for (const kind of order) {
    const group = lines.filter((l) => l.kind === kind);
    if (group.length === 0) continue;
    const unknown = group.some((l) => l.amount === null);
    const amount = unknown ? null : Math.round(group.reduce((sum, l) => sum + (l.amount ?? 0), 0) * 100) / 100;
    const detail = group.map((l) => l.detail).filter((d): d is string => Boolean(d)).join("; ") || null;
    out.push({ kind, label: labels[kind], amount, detail });
  }
  return out;
}

/** Nudge a rounded line by a penny so the visible lines add up to the net. */
function reconcileParts(parts: ReturnLine[], netAmount: number | null): ReturnLine[] {
  if (netAmount === null || parts.some((p) => p.amount === null)) return parts;
  const sum = Math.round(parts.reduce((s, p) => s + (p.amount ?? 0), 0) * 100) / 100;
  const drift = Math.round((netAmount - sum) * 100) / 100;
  if (drift === 0 || Math.abs(drift) > 0.02) return parts;
  let index = -1;
  for (let i = parts.length - 1; i >= 0; i--) {
    if (parts[i].kind !== "fee") {
      index = i;
      break;
    }
  }
  if (index < 0) return parts;
  return parts.map((p, i) => (i === index ? { ...p, amount: Math.round(((p.amount ?? 0) + drift) * 100) / 100 } : p));
}

// ---------- all cards ----------
const TIER_ORDER: Record<Tier, number> = { known: 0, partly_known: 1, points_only: 2, unknown: 3, not_accepted: 4 };

function compareResults(a: CardResult, b: CardResult): number {
  return (
    TIER_ORDER[a.tier] - TIER_ORDER[b.tier] ||
    (b.netPercent ?? -Infinity) - (a.netPercent ?? -Infinity) ||
    (b.points?.perPound ?? -Infinity) - (a.points?.perPound ?? -Infinity) ||
    (a.card.name ?? "").localeCompare(b.card.name ?? "")
  );
}

export function recommend(cards: Card[], p: Purchase, data: Data, overrides?: Record<string, number>): Recommendation {
  const results = cards.map((c) => evaluateCard(c, p, data, overrides));
  results.sort(compareResults);
  return { results, why: explain(results) };
}

/** A free card has a confirmed £0 annual fee and no monthly fee. Unknown fees do not count as free. */
export function isFreeCard(card: Card): boolean {
  if (card.annual_fee !== 0) return false;
  if (card.monthly_fee === undefined) return true;
  return card.monthly_fee === 0;
}

function hasPoundReturn(r: CardResult): boolean {
  return r.netAmount !== null && r.tier !== "points_only" && r.tier !== "unknown" && r.tier !== "not_accepted";
}

/**
 * Three tiles: best card in the wallet, then best overall, then best free card.
 * The same card is shown again when it wins more than one tile.
 * gainVsOverall is how many pounds more the best overall card returns on this purchase.
 */
export function pickTiles(results: CardResult[], walletIds: readonly string[]): ComparisonTile[] {
  const ranked = [...results].sort(compareResults);
  const money = ranked.filter(hasPoundReturn);
  const overall = money[0] ?? null;
  const bestFree = money.find((r) => isFreeCard(r.card)) ?? null;
  const owned = new Set(walletIds);
  const bestWallet = ranked.find((r) => owned.has(r.card.id) && r.tier !== "not_accepted") ?? null;

  const gain = (wallet: CardResult | null): number | null => {
    if (!overall || !wallet || overall.netAmount === null || wallet.netAmount === null) return null;
    if (overall.card.id === wallet.card.id) return 0;
    if (wallet.netAmount > overall.netAmount) return null;
    return Math.round((overall.netAmount - wallet.netAmount) * 100) / 100;
  };

  const overallTile: ComparisonTile = !overall
    ? { kind: "empty", slot: "overall", reason: "none", cardId: null, gainVsOverall: null }
    : {
        kind: "card",
        slot: "overall",
        result: overall,
        badges: ["overall"],
        gainVsOverall: null,
        inWallet: owned.has(overall.card.id),
      };

  const freeTile: ComparisonTile = !bestFree
    ? { kind: "empty", slot: "free", reason: "none", cardId: null, gainVsOverall: null }
    : {
        kind: "card",
        slot: "free",
        result: bestFree,
        badges: ["free"],
        gainVsOverall: null,
        inWallet: owned.has(bestFree.card.id),
      };

  const walletTile: ComparisonTile =
    walletIds.length === 0
      ? { kind: "empty", slot: "wallet", reason: "no_wallet", cardId: null, gainVsOverall: null }
      : !bestWallet
        ? { kind: "empty", slot: "wallet", reason: "none", cardId: null, gainVsOverall: null }
        : {
            kind: "card",
            slot: "wallet",
            result: bestWallet,
            badges: ["wallet"],
            gainVsOverall: gain(bestWallet),
            inWallet: true,
          };

  return [walletTile, overallTile, freeTile];
}

function explain(results: CardResult[]): string {
  const top = results[0];
  if (!top) return "Add some cards to see a recommendation.";
  const name = top.card.name ?? "This card";
  if (top.tier === "known") {
    const known = results.filter((r) => r.tier === "known").length;
    const others = known > 1 ? `, the most of the ${known} cards where every number is known` : ", and it's the only card where every number is known";
    const beatenMaybe = results.some((r) => r.tier === "partly_known" && (r.netPercent ?? -Infinity) > (top.netPercent ?? 0));
    const pointsNote = results.some((r) => r.tier === "points_only") ? " Cards earning points we can't value in £ are shown separately." : "";
    return `${name} comes top: ${top.headline}${others}.${beatenMaybe ? " Some cards might pay more, but part of their maths is unknown." : ""}${pointsNote}`;
  }
  if (top.tier === "partly_known") {
    return `We can't name a best card with confidence: every card has at least one unknown. ${name} has the highest confirmed return (${top.headline}).`;
  }
  if (top.tier === "points_only") {
    return "We can't confirm a £ value for any card here. The cards below earn points we can't value in £, so we can't say which is best.";
  }
  return "We don't have enough data to rank cards for this purchase yet.";
}
