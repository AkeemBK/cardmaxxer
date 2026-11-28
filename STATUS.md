# STATUS.md: Cardmaxxer

Last updated: 2026-11-28

## Snapshot

- **Phase:** 1, MVP build (Stages 1 to 3 of 4 done: live site, data, shop search)
- **WAU:** 0 (pre-launch)
- **Users spoken to this week:** 0
- **This week's one goal:** Own every account jointly and get the card/merchant data into one clean Google Sheet.
- **Founder hours available per week:** [Founder 1: ? hrs] [Founder 2: ? hrs]

## Current state

- Rebuilding from scratch. The old prototype (cardmaxxer.vercel.app) belongs to the former tech partner; we don't control its code, hosting or domain.
- **Live site:** https://cardmaxxer-chi.vercel.app (shop search: pick a shop, amount and currency; every card ranked with maths, labels and sources). Hosted on Akeem's personal Vercel account, free Hobby plan.
- **Repo:** github.com/AkeemBK/cardmaxxer, public. Cofounder invited as a collaborator.
- Website code is in `apps/web` (Next.js). Vercel Root Directory is set to `apps/web`.
- Card data: converted from the private Google Sheet into `data/cards.json` (68 cards), `data/merchants.json` (462 shops), `data/programs.json` (16 programmes). Problems report lists 91 blocking issues for the founders to fix in the Sheet.

## Shipped

- 2026-11-28: Stage 0, setup check. No installs needed; founders work via Claude Code in the cloud.
- 2026-11-28: Stage 1, live site. Home page, product brief in CLAUDE.md, README, public repo, Vercel connected, cofounder invited.
- 2026-11-28: Stage 2, data. Converter script, 3 public data files, private problems report.
- 2026-11-28: Stage 3, shop search. Shared engine in `packages/engine` with 36 automatic tests; search page on the home page.

## Next 3 tasks

1. Stage 4: My wallet (tick your cards, saved in the browser only).
2. Founders: work through the problems report, starting with "Blocks correct recommendations", then re-import.
3. Analytics: set up PostHog (EU, free tier) with a cookie consent banner, and add the events listed in CLAUDE.md.

## Founder data to-do (from the problems report)

- Add a Categories tab saying which MCCs or shops belong to each of the 22 category IDs.
- Add card_type (credit/debit/charge) to Cards and accepts_amex to Merchants.
- Add an `avios` row to Reward_Programs.
- Fill blank network and foreign transaction fee values in Cards.
- Conversions: Yonder's 0.1p a point is Premium-only, but the app currently applies it to the free Yonder cards too (they show 0.1%). Add a card_ids column to Conversions to fix.
- Add a category_ids column to Merchants (comma-separated IDs, matching Rule_Conditions). The converter already supports it.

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
- 2026-11-28: Analytics (PostHog) deferred until after Stage 4; needs an account and cookie consent banner.
- 2026-11-28: Ranking rules for the MVP: (1) welcome offers and promotions don't count towards the ranking and show as labels; (2) points with no £ value in the Conversions tab count as "value unknown" and rank below cards with known values; (3) annual and monthly fees are shown but not included in per-purchase maths.

## Learnings

- (Add user insights here, dated.)

## Backlog (not in current phase)

- Offer stacking in the extension (cashback portals, card-linked offers)
- Accounts and wallet sync
- Mobile / in-store use
- Crowd-contributed data
- Monetisation tests
