// Loads the card data (made from the founders' Google Sheet) and trims it down
// to what the search page needs, so the page loads faster.
import cardsFile from "@data/cards.json";
import merchantsFile from "@data/merchants.json";
import programsFile from "@data/programs.json";
import type { Card, Data, Merchant, Membership, Program } from "@engine";

export type SiteData = Data & { generatedOn: string };

type FeeAccount = { monthly_fee?: number | null; required?: boolean | null };

/** £ monthly fee for required linked accounts. null if any of those fees is unknown. */
function monthlyFee(accounts: unknown): number | null {
  if (!Array.isArray(accounts)) return 0;
  const list = accounts.filter((a): a is FeeAccount => !!a && typeof a === "object" && (a as FeeAccount).required !== false);
  if (list.length === 0) return 0;
  if (list.some((a) => typeof a.monthly_fee !== "number")) return null;
  return Math.round(list.reduce((sum, a) => sum + (a.monthly_fee as number), 0) * 100) / 100;
}

export function loadData(): SiteData {
  const cards = (cardsFile.cards as unknown as (Card & { accounts?: unknown; eligibility?: unknown })[]).map((c) => {
    const copy = { ...c, monthly_fee: monthlyFee(c.accounts) };
    delete copy.eligibility;
    delete copy.accounts;
    return copy as Card;
  });
  const merchants = (merchantsFile.merchants as unknown as (Merchant & Record<string, unknown>)[]).map(
    ({ id, name, group, accepts_amex, categories, category_status, flags }) => ({
      id, name, group, accepts_amex, categories: categories ?? null, category_status: category_status ?? null, flags,
    }),
  );
  return {
    cards,
    merchants,
    programs: programsFile.programs as unknown as Program[],
    memberships: programsFile.memberships as unknown as Membership[],
    generatedOn: cardsFile.generated_on,
  };
}
