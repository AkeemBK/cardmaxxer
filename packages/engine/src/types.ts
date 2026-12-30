// Shapes of the data in /data (made by scripts/import-sheet.mjs).
// null always means "unknown".

export type Source = {
  id: string;
  type: string | null;
  url: string | null;
  title: string | null;
  published: string | null;
  last_checked: string | null;
  status: string | null;
};

export type Condition = {
  id: string;
  group: string | null;
  type: string | null;
  operator: string | null;
  value_1: string | null;
  value_2: string | null;
  unit: string | null;
  category_id: string | null;
  merchant_id: string | null;
  membership_id: string | null;
  event_id: string | null;
};

export type Cap = {
  id: string;
  type: string | null; // "spend" | "reward"
  amount: number | null;
  unit: string | null;
  reset_frequency: string | null;
};

export type Rule = {
  id: string;
  name: string | null;
  type: string | null; // base | tier | category | merchant | promotion | threshold | membership | event
  program_id: string | null;
  rate: number | null;
  rate_unit: string | null; // points_per_pound | cashback_percent (as a fraction: 0.01 = 1%) | fixed_points | fixed_cashback
  priority: number | null;
  stacking: string | null; // highest_applicable | override | stack_additive | conditional | unknown
  start_date: string | null;
  end_date: string | null;
  active: boolean | null;
  calculation_method: string | null; // conditional | user_input_required
  conditions: Condition[];
  caps: Cap[];
  sources: Source[];
};

export type Benefit = {
  id: string;
  type: string | null;
  name: string | null;
  value: number | null;
  unit: string | null;
};

export type Card = {
  id: string;
  name: string | null;
  issuer: string | null;
  network: string | null;
  card_type: string | null; // credit | debit | charge
  reward_program_id: string | null;
  annual_fee: number | null;
  /**
   * Monthly fee in £ for a required linked account (for example a paid membership).
   * null = unknown. Leave it out when the card has no monthly fee on record.
   */
  monthly_fee?: number | null;
  fx: {
    rate_basis: string | null;
    markup_percent: number | null; // 2.99 means 2.99%
    fixed_fee: number | null; // £ per foreign transaction
    /** "good" | "medium" | "poor" for spending abroad, from the Sheet. null = unknown. */
    score?: string | null;
  };
  terms_url: string | null;
  rewards_url: string | null;
  /** Accounts the rewards depend on, e.g. "Chase Saver Account(s)". Shown as a label. */
  reward_requirements?: string[];
  /** Optional picture of the card: a web link, or a file name in apps/web/public/cards/. */
  image_url?: string | null;
  last_verified: string | null;
  sources: Source[];
  rules: Rule[];
  caps: Cap[];
  benefits: Benefit[];
};

export type Merchant = {
  id: string;
  name: string | null;
  group: string | null;
  accepts_amex: boolean | null;
  categories: string[] | null; // null = the Sheet doesn't list categories yet
  /** "verified" once a founder has checked this shop's categories; anything else is a best guess. */
  category_status?: string | null;
  flags: Record<string, boolean | null>;
};

export type Conversion = {
  id: string;
  to_program_id: string;
  pence_per_unit: number | null;
  type: string | null;
  card_ids: string[] | null; // null = applies to every card
};

export type Program = {
  id: string;
  name: string | null;
  type: string | null; // points | cashback | voucher
  currency: string | null;
  conversions: Conversion[];
};

export type Membership = { id: string; name: string | null };

export type Data = {
  cards: Card[];
  merchants: Merchant[];
  programs: Program[];
  memberships: Membership[];
};

export type Purchase = {
  merchant: Merchant;
  amount: number; // £
  foreignCurrency: boolean;
  today: string; // YYYY-MM-DD
};

export type Label = {
  kind: "benefit" | "info" | "warning";
  text: string;
  /** Lounge access and travel cover stay separate. Absent for every other label. */
  perk?: "lounge" | "cover";
};

export type ShownSource = {
  title: string;
  url: string | null;
  last_checked: string | null;
  status: string | null;
};

/**
 * known: every number known. partly_known: £ value known, something else unconfirmed.
 * points_only: earns points we can't value in £ (shown separately, never ranked against £).
 * unknown: can't calculate. not_accepted: the shop doesn't take this card.
 */
export type Tier = "known" | "partly_known" | "points_only" | "unknown" | "not_accepted";

export type PointsEarned = {
  /** Points for this purchase, before any rounding by the issuer. */
  amount: number;
  perPound: number;
  name: string;
};

export type CardResult = {
  card: Card;
  tier: Tier;
  /** Net return as a percent of the purchase (rewards minus fees). null = unknown. */
  netPercent: number | null;
  /** Net return in £ for this purchase. null = unknown. */
  netAmount: number | null;
  rewardPercent: number | null;
  feePercent: number | null;
  /** Set when the card earns points with no known £ value. */
  points: PointsEarned | null;
  /** Foreign fee in £ for this purchase (0 when paying in pounds). null = unknown. */
  feeAmount: number | null;
  /**
   * Short breakdown for this purchase: cashback, points value, category or shop bonus, foreign fee.
   * Yearly fees and perks (insurance, protection) are not included. A null amount means unknown.
   */
  parts: ReturnLine[];
  /** One line per step of the maths, in plain English. */
  maths: string[];
  /** Short reasons why something is unknown. Empty = fully known. */
  unknowns: string[];
  labels: Label[];
  sources: ShownSource[];
  /** Short phrase used in the "why it's top" sentence. */
  headline: string;
  /** The pence-per-point figure used for this card, when it earns points. */
  pointValue: PointValueUsed | null;
};

export type Recommendation = {
  results: CardResult[];
  /** One plain sentence on why the top card is top (or why we can't say). */
  why: string;
};

/** One line of the short breakdown on a result tile. */
export type ReturnLine = {
  kind: "cashback" | "points" | "bonus" | "fee";
  label: string;
  /** Pounds for this purchase. Negative for a fee. null = unknown. */
  amount: number | null;
  detail: string | null;
};

export type TileBadge = "overall" | "free" | "wallet";

export type PointValueUsed = {
  programId: string;
  name: string;
  /** Pence per point used in the maths. */
  pence: number;
  source: "default" | "yours";
};

/**
 * The three comparison tiles, in order: best card in the wallet, best overall, best free card.
 * The same card can appear in more than one tile.
 */
export type ComparisonTile =
  | {
      kind: "card";
      slot: "overall" | "free" | "wallet";
      result: CardResult;
      badges: TileBadge[];
      gainVsOverall: number | null;
      /** True when this card is already in the signed-in person's wallet. */
      inWallet: boolean;
    }
  | {
      kind: "empty";
      slot: "overall" | "free" | "wallet";
      reason: "none" | "no_wallet";
      cardId: string | null;
      gainVsOverall: number | null;
    };
