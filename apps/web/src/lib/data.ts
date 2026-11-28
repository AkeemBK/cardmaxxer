// Loads the card data (made from the founders' Google Sheet) and trims it down
// to what the search page needs, so the page loads faster.
import cardsFile from "@data/cards.json";
import merchantsFile from "@data/merchants.json";
import programsFile from "@data/programs.json";
import type { Card, Data, Merchant, Membership, Program } from "@engine";

export type SiteData = Data & { generatedOn: string };

export function loadData(): SiteData {
  const cards = (cardsFile.cards as unknown as (Card & Record<string, unknown>)[]).map((c) => {
    const copy = { ...c };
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
