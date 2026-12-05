# STATUS.md: Cardmaxxer

Last updated: 2026-12-05

## Snapshot

- **Phase:** 1, MVP build. All 4 stages done (live site, data, shop search, my wallet). Next: data quality and analytics before sharing with real users.
- **WAU:** 0 (pre-launch)
- **Users spoken to this week:** 0
- **This week's one goal:** Own every account jointly and get the card/merchant data into one clean Google Sheet.
- **Founder hours available per week:** [Founder 1: ? hrs] [Founder 2: ? hrs]

## Current state

- Rebuilding from scratch. The old prototype (cardmaxxer.vercel.app) belongs to the former tech partner; we don't control its code, hosting or domain.
- **Live site:** https://cardmaxxer-chi.vercel.app (shop search: pick a shop, amount and currency; every card ranked with maths, labels and sources; "Your cards" wallet saved in the browser, with a My cards / All cards switch). Hosted on Akeem's personal Vercel account, free Hobby plan.
- **Repo:** github.com/AkeemBK/cardmaxxer, public. Cofounder invited as a collaborator.
- Website code is in `apps/web` (Next.js). Vercel Root Directory is set to `apps/web`.
- Card data: converted from the private Google Sheet into `data/cards.json` (68 cards), `data/merchants.json` (462 shops), `data/programs.json` (16 programmes). Problems report lists 91 blocking issues for the founders to fix in the Sheet.

## Shipped

- 2026-11-28: Stage 0, setup check. No installs needed; founders work via Claude Code in the cloud.
- 2026-11-28: Stage 1, live site. Home page, product brief in CLAUDE.md, README, public repo, Vercel connected, cofounder invited.
- 2026-11-28: Stage 2, data. Converter script, 3 public data files, private problems report.
- 2026-11-28: Stage 3, shop search. Shared engine in `packages/engine` with automatic tests (41 now); search page on the home page.
- 2026-11-28: Founder tweaks: Amex check off, points group side by side with £ results, 0 rewards instead of unknown, card picture space.
- 2026-12-05: Foreign fees added from official summary boxes/fee documents (Amazon Barclaycard, Barclaycard Avios, Avios Plus and Forward 2.99%; Forward annual fee 0; Tesco All Round 2.75% needs_review, Virgin Atlantic Reward/Reward+ 2.99%, NatWest Reward credit 2.75%, NatWest Select debit 2.75%; NatWest Reward/Silver/Platinum/Premier Select debit fixed fee 0), each with a Sources row. Chase: issuer name unified, £20 shared cap added to the credit card, "Rewards need a Chase Saver Account" label. Sources.card_id can list several cards (comma-separated); Yonder, Amex FX and Monzo plan pages attached. Network: environment now allows the bank sites used for research.
- 2026-12-05: Foreign-fee score: Cards column P (fx_score) is a formula giving good / medium / poor / unknown (good = 0% and no weekend markup; medium = under 2.5% or a weekend markup; poor = 2.5% or more). The site shows "Good/Medium/Poor for spending abroad" on each card when paying in a foreign currency.
- 2026-12-05: Monzo Extra, Perks and Max added as cards (same debit card, linked to their monthly plans, with plan benefits). Monzo Aura marked credit. Yonder's 0.1p value now applies to Premium cards only (Conversions.card_ids). User-supplied evidence (e.g. screenshots) in Sources is private and never shown on the site.
- 2026-12-05: Data clean-up with Claude: Amex cashback rates fixed (0.5%/1%, 0.75%/1.25%), expired welcome offers switched off, a stray Sources row removed, "base rate 0" added for 13 cards that earn nothing on ordinary spend (from the Sheet's own notes), card_type column added (51 from the card name, 16 assumed and marked "check", Monzo Aura blank). Blocking data problems down from 47 to 18 (4 rows on the Import_Problems tab).
- 2026-11-29: Cofounder (via Cursor): new home page design and three comparison tiles (best overall, best free, best from your wallet). Reviewed: tests pass, follows the rules. (PR #8)
- 2026-11-29: A login/admin/analytics change (PR #9) was merged and then reverted (PR #10); main is back to the PR #8 state. Logins remain outside the MVP until the founders log a decision.
- 2026-11-29: Card pictures: 32 cards now have a picture (renamed to card IDs, shrunk to 216 KB total). Tiles now show the source and checked date, the "best guess" category note, and "(Cardmaxxer valuation)" without opening the maths. AGENTS.md added so Cursor and other AI tools follow CLAUDE.md.
- 2026-11-28: Stage 4, my wallet. Tick your cards (saved only in the browser); results default to My cards with a switch to All cards. 43 automatic tests.
- 2026-11-29: On-device sign-up and log-in, plus a wallet page that shows Your cards only. A points balance is typed on the card that earns it and then shows on that card. Saved only in the browser. Not on the live site until this branch is merged. The number does not change the ranking.
- 2026-11-29: On a cashback card in the wallet, the line shows the cashback percent from the card data, with its source and last-checked date. If that percent is blank in the data, the card says the rate is unknown. Perks already on file for a card, such as Section 75 or travel insurance, show as labels on that card.
- 2026-11-29: Home link in the top bar. Admin page at `/admin` for an admin account: usage counts from this browser, bar charts of wallet size (0, 1, 2, 3, 4, 5, and 6 or more cards) and saved points types. Whole-site analytics are still not connected. Counts are only accounts saved on this browser.
- 2026-11-29: An admin can disable, archive, restore, edit, and add cards on this computer, including a picture upload and earning rules. A rate with no source link or no checked date stays unknown. The Google Sheet is unchanged. Not on the live site until this branch is merged.
- 2026-11-29: Shop suggestions start at the second letter. A blank amount is treated as £100 and the page says so. Amounts must be from £0.01 to £100,000 with up to two decimal places. Results include the "not financial advice" notice. A guest's wallet tile asks them to sign in or create an account and brings them back to the same shop.
- 2026-11-29: Search always shows three tiles (best overall, best free, best in your wallet), even when one card wins more than one. The full card list under the tiles is hidden. A signed-in person can change what one point is worth, from 0.01p to 10.00p, and that changes the ranking for them only. Guests see the same field locked, with a prompt to sign in. The points balance itself still does not change the ranking. Not on the live site until this branch is merged.

## Next 3 tasks

1. Founders: work through the problems report (start with "Blocks correct recommendations"), especially the category_ids column on Merchants, then ask Claude to re-import.
2. Analytics: set up PostHog (EU, free tier) with a cookie consent banner, and add the events listed in CLAUDE.md (including wallet_card_added).
3. Show the site to 5 people and note what confuses them (Learnings section).

## Founder data to-do (from the problems report)

- Add a Categories tab saying which MCCs or shops belong to each of the 22 category IDs.
- Add card_type (credit/debit/charge) to Cards and accepts_amex to Merchants.
- Fill blank network and foreign transaction fee values in Cards.
- Conversions: Yonder's 0.1p a point is Premium-only, but the app currently applies it to the free Yonder cards too (they show 0.1%). Add a card_ids column to Conversions to fix.
- Optional: add an image_url column to Cards for card pictures.
- Review Claude's draft categories (Categories tab and Merchants.category_ids) and set category_status to "verified" as you go.

## Open questions for the founders

- Founder to look up 6 foreign fees not available online to Claude (John Lewis Partnership, M&S Rewards, M&S Purchase Plus, Virgin Money All Round, Lloyds Everyday Spending, Lloyds Visa Debit): the only remaining "blocks" item.

- Logins / accounts: wanted? They're outside the MVP (need a database, personal data, privacy policy). Decide on your call and log the decision.

## Blockers

- None. Note: Claude's cloud computer can't open vercel.app links, so founders check the live and preview links themselves.

## Decision log

- 2026-11-28: Rebuild from scratch; old code is not ours.
- 2026-11-28: Bootstrapped. YC methods, no fundraising planned.
- 2026-11-28: North-star metric is WAU (unique users receiving a card recommendation in 7 days).
- 2026-11-28: MVP order: web (search + on-device wallet) first, then extension checkout nudge. No accounts, no affiliate links in MVP.
- 2026-11-28: Revenue model undecided until 50+ WAU.
- 2026-11-28: Host on Akeem's personal Vercel account (free Hobby plan) instead of a Vercel team, to stay free. GitHub repo stays under AkeemBK and is made public (needed on the free plan so the cofounder's changes deploy). Cofounder joins as a GitHub collaborator.
- 2026-11-28: Founders work through Claude Code in the cloud (claude.ai/code), so no local installs are needed.
- 2026-11-28: Data is read from the private Google Sheet through Claude's Google Sheets connection (read-only), not uploaded as CSV or .xlsx. The raw copy and the problems report stay private (`data/raw/`, git-ignored). Public data files leave out free-text notes. (Replaces "CSV export" in CLAUDE.md's Stack section.)
- 2026-11-28: "Use the lower figure": where a rate depends on the user (yearly spend, card age, intro offers, caps used), the engine uses the standard, lower figure and says so in a label. Required memberships (e.g. Nectar) are assumed held, with a label.
- 2026-11-28: Amex acceptance is not checked for now (founder decision). Only a shop explicitly marked accepts_amex = FALSE in the Sheet would exclude Amex cards. Trade-off accepted: the site may suggest Amex where it isn't taken.
- 2026-11-28: Points with no £ value are shown as points earned (e.g. "150 Avios") in their own group beside the £ results, never ranked against £.
- 2026-11-28: Cards with no confirmed earning rate show "0 rewards" (counted as 0) instead of "unknown", until rewards are added to the Sheet.
- 2026-11-28: Card pictures: optional image_url column on the Cards tab (web link or file in apps/web/public/cards/). Placeholder in network colours until then.
- 2026-11-28: Points are valued using Cardmaxxer valuations in the Conversions tab (conversion_type = cardmaxxer_valuation), shown as "(Cardmaxxer valuation)": Avios 1p, Membership Rewards 1p, Nectar 0.5p, Marriott Bonvoy 0.5p, HSBC Premier 0.5p, Virgin Points 1p. RevPoints 0.5p (founder decision: placeholder, revisit). BA Tier Points are never valued (status only) and show as a label. Results are one ranked list again.
- 2026-11-28: Merchants category_ids: blank = not categorised yet (unknown, bonuses show "may apply"); "none" = checked, in no category.
- 2026-11-28: Claude may write to the Sheet only for: the Import_Problems tab (rewritten each import) and rows/values the founders explicitly ask for.
- 2026-11-28: Categories: Claude filled Merchants.category_ids (165 shops tagged, rest "none") and added category_status = "assumed" on every row, plus a Categories tab (draft). Bonuses relying on an unchecked category show "Shop category is our best guess, not yet checked". Founders change category_status to "verified" once checked. Amazon/Virgin columns filled (TRUE for Amazon UK, Amazon Fresh, Virgin Atlantic, Virgin Holidays).
- 2026-11-28: Card pictures live in apps/web/public/cards/, named by card_id (e.g. chase_uk_credit.png); picked up automatically on import.
- 2026-12-05: Claude may edit the Google Sheet directly (any tab), but only after describing exactly what it will change AND getting the founder's explicit OK. Never write first. After writing, it reads the change back to check it. Assumed values are marked as such (e.g. category_status, card_type_status) for founders to verify. Replaces the 2026-11-28 "Import_Problems tab only" rule.
- 2026-11-29: Both founders' AI tools (Claude Code and Cursor) follow CLAUDE.md via AGENTS.md. One pull request at a time; every new branch starts from the latest main.
- 2026-11-28: Analytics (PostHog) deferred until after Stage 4; needs an account and cookie consent banner.
- 2026-11-28: Ranking rules for the MVP: (1) welcome offers and promotions don't count towards the ranking and show as labels; (2) points with no £ value in the Conversions tab count as "value unknown" and rank below cards with known values; (3) annual and monthly fees are shown but not included in per-purchase maths.
- 2026-11-29: Founders asked for a sign-up gate before adding cards, a sign-up button at the top, and a wallet page with points balances. Built as an account that stays on this device. No database and no server. Email and password are not sent anywhere. The password is stored only as a scrambled hash in the browser. A real account that works on another phone is still in the Backlog ("Accounts and wallet sync") until a free store is chosen. Points the person types are saved with a Save button and shown on the card. They are not used in the ranking.
- 2026-11-29: Admin page added. An admin can see usage counts from this browser, bar charts of wallet size and saved points types, and manage the card list on this computer. Counts of other people's visits are not invented. A wallet of exactly 5 cards is in the 5 bar, and 6 or more is its own bar, so nobody is counted twice. A points type is counted only when that account saved a balance above zero. Whole-site analytics stay on the PostHog task. On the live site, admin emails come from the Vercel setting `NEXT_PUBLIC_ADMIN_EMAILS`. Locally, a signed-in person can make that account an admin on this computer.
- 2026-11-29: Disable takes a card out of search on this computer. Archive tucks it out of the normal admin list and out of search, and it can be restored. Added cards, edited rules, and uploaded pictures stay in this browser only. A typed rate is used only when it has a source link and a checked date. Otherwise it shows as unknown. None of this writes to the Google Sheet.
- 2026-11-29: Compared with the CardMatch PRD. Founders chose: (1) real accounts that work on any phone, but the working on-device login stays until a free database is connected; (2) the Google Sheet stays the master, so admin edits stay on this computer; (3) always three tiles, even if a card repeats, and hide the full list; (4) welcome offers and promotions stay out of the ranking; (5) a saved points balance does not change the ranking, and only a signed-in person can change the pence value of one point.

## Learnings

- (Add user insights here, dated.)

## Backlog (not in current phase)

- Check permission/trademark position before showing banks' card artwork (most comparison sites do; confirm before launch)
- Amex acceptance per shop (accepts_amex column on Merchants; the site already supports it)

- Offer stacking in the extension (cashback portals, card-linked offers)
- Real accounts on any phone (chosen 2026-11-29). Needs a free database and email service before the on-device login is switched off. Walk through setup and wait for "done".
- Mobile / in-store use
- Crowd-contributed data
- Monetisation tests
