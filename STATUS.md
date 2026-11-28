# STATUS.md: Cardmaxxer

Last updated: 2026-11-28

## Snapshot

- **Phase:** 1, MVP build (Stage 1 of 4 done: live site)
- **WAU:** 0 (pre-launch)
- **Users spoken to this week:** 0
- **This week's one goal:** Own every account jointly and get the card/merchant data into one clean Google Sheet.
- **Founder hours available per week:** [Founder 1: ? hrs] [Founder 2: ? hrs]

## Current state

- Rebuilding from scratch. The old prototype (cardmaxxer.vercel.app) belongs to the former tech partner; we don't control its code, hosting or domain.
- **Live site:** https://cardmaxxer-chi.vercel.app (home page only, "Coming soon"). Hosted on Akeem's personal Vercel account, free Hobby plan.
- **Repo:** github.com/AkeemBK/cardmaxxer, public. Cofounder invited as a collaborator.
- Website code is in `apps/web` (Next.js). Vercel Root Directory is set to `apps/web`.
- Card data: `Cardmaxxer (Clean) - Cards.csv` uploaded (68 cards). Other Sheet tabs (merchants, reward programmes, earn rules, sources) not yet uploaded.

## Shipped

- 2026-11-28: Stage 0, setup check. No installs needed; founders work via Claude Code in the cloud.
- 2026-11-28: Stage 1, live site. Home page, product brief in CLAUDE.md, README, public repo, Vercel connected, cofounder invited.

## Next 3 tasks

1. Stage 2: upload the other Google Sheet tabs as CSVs, convert to `/data`, list problems to fix in the Sheet.
2. Stage 3: shop search with ranking, maths, benefits, sources and a foreign-currency option.
3. Stage 4: My wallet (tick your cards, saved in the browser only).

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

## Learnings

- (Add user insights here, dated.)

## Backlog (not in current phase)

- Offer stacking in the extension (cashback portals, card-linked offers)
- Accounts and wallet sync
- Mobile / in-store use
- Crowd-contributed data
- Monetisation tests
