# STATUS.md: Cardmaxxer

Last updated: 2026-12-30

**Standing reminder:** Accounts will use Supabase for now (decision 2026-12-31, Clerk maybe later); see Open questions. The Supabase account exists (2026-12-16) but is not connected yet: pull request #19 does that. Wallets, points, and personalised offers stay on each device until a walk-through puts the keys in Vercel only (never in GitHub) and a preview works. Mention this reminder when the work touches accounts, the wallet, or offers.

## Snapshot

- **Phase:** 1, MVP build. All 4 stages done (live site, data, shop search, my wallet). Next: data quality and analytics before sharing with real users.
- **WAU:** 0 (pre-launch)
- **Users spoken to this week:** 0
- **This week's one goal:** Own every account jointly and get the card/merchant data into one clean Google Sheet.
- **Founder hours available per week:** [Founder 1: ? hrs] [Founder 2: ? hrs]

## Current state

- Rebuilding from scratch. The old prototype (cardmaxxer.vercel.app) belongs to the former tech partner; we don't control its code, hosting or domain.
- **Live site:** https://cardmaxxer.com (domain added in Vercel, Dec 2026; the old https://cardmaxxer-chi.vercel.app still works). Shop search with three tiles, on-device sign-up and log-in, a wallet page, points balances, a signed-in point value, and an admin page. Site analytics are built and waiting for a PostHog account. Until that account is connected, the figures stay unknown. No other admin tools will be added. Hosted on Akeem's personal Vercel account, free Hobby plan. The Contact page is not live.
- **This computer:** branch `cursor/wallet-first-and-consent`, pushed. Search leads with the card you own. The answer is short. Cards with less to show are shorter. Lounge and travel cover are labels only. 442 shops have an icon. Supabase exists and is not connected. Not on the live site. Handoff for the next chat is `HANDOFF.md`.
- **Repo:** github.com/AkeemBK/cardmaxxer, public. Cofounder invited as a collaborator.
- Website code is in `apps/web` (Next.js). Vercel Root Directory is set to `apps/web`.
- Card data: converted from the private Google Sheet into `data/cards.json` (71 cards), `data/merchants.json` (462 shops), `data/programs.json` (17 programmes). Blocking problems in the Sheet are down to 18. Six foreign fees still need a founder to look them up.

## Shipped

- 2026-12-16: More shop logos. 442 of 462 shops now have a small icon from their own website. 20 still show a letter: the site was blocked, the picture was not clearly that brand, or the shop has closed or folded into a different brand (Wiggle, BritBox UK, Shell Energy household, Pep&Co, Empire Cinemas, and Motor Fuel Group). Which card wins is unchanged. Pushed on this branch. Not on the live site.
- 2026-12-16: The answer line names the card and the percent, then "Best you own" and "Best overall". The note under it says "One source is still unchecked" and no longer repeats the yearly fee. A tied return says "Already the best return." Card pictures have a shadow and no grey panel. Pushed on this branch. Not on the live site.
- 2026-12-16: The shop form sits beside the headline. Under the title, one sentence says we will never ask for a card number, a PIN, or a bank login. The old "saved on this phone or computer" line is gone from the search. A card with less to show is shorter, so the three tiles no longer keep a blank gap. Pushed on this branch. Not on the live site.
- 2026-12-16: On each result card, the yearly fee and the points you hold are two short facts, not a sentence. The green box is titled Other benefits and sits under the point-value box. Lounge access and travel cover are separate lines in that box. They are not part of the £ above. A card with an empty benefits list still shows none. Pushed on this branch. Not on the live site.
- 2026-12-16: Search shows the best card you own first, then the best overall card, then the best free card. Perks such as insurance sit in an "Also included" box on the card and are not turned into pounds. A personalised offer can be cashback or a points multiplier at one shop. The points multiplier is not turned into pounds and does not change which card wins. The cookie banner asks before visit counting, click recordings, or linking a signed-in email. Forgot password sets a new password on this device only, because we cannot email a reset link yet. The browser tab icon is the Cardmaxxer mark. Pushed on this branch. Not on the live site.
- 2026-12-05: The three result cards stay the same height, and the pictures stay one size. The log-in box fills its column. Sent to the pull request 13 preview. Not on the live site until that request is merged.
- 2026-12-05: Akeem's card data from the shared copy was joined into the design branch. The new home page stays. On a card, the abroad line, a Chase Saver note, a cap note, and perks now show on the tile. Shop logos are included. Checked on this computer. Not on the live site until pull request 13 is merged.
- 2026-12-04: On a card, "The same number is used by…" now sits under the points balance, above Change balance. It no longer sits under the personalised offers. Checked on American Express Rewards and The Platinum Card. The 2,568 balance was not changed. On this design branch. Not on the live site.
- 2026-12-04: Personalised offers in the wallet start folded. The heading shows the soonest shop and a Show button. Show opens the list. Tapping the heading folds it again. There is no Hide button. On an offer, the button says Edit. Add a shop also opens the list. Inside, each offer is one short row, and five or more show the three ending soonest, with Show all. Checked on this computer. The saved Tesco offers and the 2,568 balance were not changed. On this design branch. Not on the live site.
- 2026-12-04: Shop logos. A small icon sits beside the shop name in the search list, on the shop you picked, and in the wallet when you search for a shop or look at a saved personalised offer. 376 shops use the icon from their own website, saved with the site. The other shops show their first letter, because the website was blocked or not certain. Which card wins is unchanged. On this design branch. Not on the live site.
- 2026-12-04: In the wallet, each card's section is labelled Personalised offers. On a search, the offer's pound value (the typed percent of the purchase) is shown on that card when it is one of the three results, and it is not included in the ranked amount. An offer on a card that is not one of the three is listed under the row, with the same pound value. The answer sentence uses the full width. A yearly fee or an unchecked source is one grey line under the answer. On a card, the fee and the saved points are short facts. A return that is only one bonus is not listed a second time. On this design branch. Not on the live site.
- 2026-12-03: On each card in the wallet, a signed-in person can add a shop promo: the shop, the cashback percent, and an end date if they know it. The shop is required. The day after the end date, the promo is removed. It stays on this device. A search for that shop shows a reminder, including that they may need to turn it on by signing in to their bank. The reminder does not change which card wins. Who may read or change a wallet, points, a point value, or a promo is written in `apps/web/src/lib/access-rules.ts`. A future store must call that file. Supabase row policies are not the lock.
- 2026-12-01: On the wallet, a saved points balance is the main figure, with the pound value beside it and the rate used (for example 1 point = 1p, Cardmaxxer valuation). The top of the wallet adds those pound values together, in a pale band. The big figure has the words "What your points are worth" under it, and each points type sits in its own white panel. A balance shared by more than one card is counted once. A missing rate, or a rate that differs by card, is left out of the total. A signed-in person can change that rate, from 0.01p to 10.00p. The same rate is used in search, for them only, and it is labelled as their value. Resetting it goes back to the standard rate. A missing rate stays unknown until they set one. The balance itself still does not change which card wins. Cards you own are grouped by bank.
- 2026-12-01: Design pass on the home page, the search result, the wallet, and sign-in. The home page is a dark page with one white sheet: the title sits beside the search, and the answer sits in a pale band inside that sheet. The shop box starts empty. Foreign currency is a switch, off unless you turn it on. How it works and What we promise are both numbered. Buttons press in slightly, the shop list and the three cards ease in, and a finger tap does not leave a button looking stuck. A yearly fee and an unchecked source sit in plain view next to the pound figure. The chosen shop stays in the page address. The headline and the pound figure use a serif, and the rest of the page uses a plain sans. Which card wins is unchanged.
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
- 2026-11-29: A login/admin change (PR #9) was merged and then reverted (PR #10) from the GitHub account AkeemBK. It was put back the same evening. The first publish failed because of a type error in the sign-up code, so the live site stayed on the old copy and /login returned 404. Commit e0676ef fixed that build. Login, wallet, and admin are on the live site.
- 2026-11-29: Card pictures: 32 cards now have a picture (renamed to card IDs, shrunk to 216 KB total). Tiles now show the source and checked date, the "best guess" category note, and "(Cardmaxxer valuation)" without opening the maths. AGENTS.md added so Cursor and other AI tools follow CLAUDE.md.
- 2026-11-28: Stage 4, my wallet. Tick your cards (saved only in the browser); results default to My cards with a switch to All cards. 43 automatic tests.
- 2026-11-29: On-device sign-up and log-in, plus a wallet page that shows Your cards only. A points balance is typed on the card that earns it and then shows on that card. Saved only in the browser. On the live site. The number does not change the ranking.
- 2026-11-29: On a cashback card in the wallet, the line shows the cashback percent from the card data, with its source and last-checked date. If that percent is blank in the data, the card says the rate is unknown. Perks already on file for a card, such as Section 75 or travel insurance, show as labels on that card.
- 2026-11-29: Home link in the top bar. Admin page at `/admin` for an admin account: usage counts from this browser, bar charts of wallet size (0, 1, 2, 3, 4, 5, and 6 or more cards) and saved points types. Whole-site analytics are still not connected. Counts are only accounts saved on this browser.
- 2026-11-29: An admin can disable, archive, restore, edit, and add cards on this computer, including a picture upload and earning rules. A rate with no source link or no checked date stays unknown. The Google Sheet is unchanged. On the live site. Admin edits still stay on that computer only.
- 2026-11-29: Shop suggestions start at the second letter. A blank amount is treated as £100 and the page says so. Amounts must be from £0.01 to £100,000 with up to two decimal places. Results include the "not financial advice" notice. A guest's wallet tile asks them to sign in or create an account and brings them back to the same shop.
- 2026-11-29: Search always shows three tiles (best overall, best free, best in your wallet), even when one card wins more than one. The full card list under the tiles is hidden. A signed-in person can change what one point is worth, from 0.01p to 10.00p, and that changes the ranking for them only. Guests see the same field locked, with a prompt to sign in. The points balance itself still does not change the ranking. On the live site.
- 2026-11-29: Contact page was started, then parked. It is not on the live site. The unfinished edits are in a local git stash named "Parked contact page, not part of the live site". Do not restore it unless a founder asks. A private Google Sheet was the chosen place for messages, not Supabase, and the sheet was not created.
- 2026-11-29: 32 of 68 cards have a picture. 36 do not and show a coloured stand-in. No picture file is missing for a card that has an image name.

## Next 3 tasks

1. Founders: work through the problems report (start with "Blocks correct recommendations"), especially the category_ids column on Merchants, then ask Claude to re-import.
2. Founders: create the PostHog account in the EU and add the Vercel settings in README "Site analytics". Then redeploy. The analytics code is on pull request #13, not on the live site. Until PostHog is connected, the figures stay unknown.
3. Show the site to 5 people and note what confuses them (Learnings section).

## Founder data to-do (from the problems report)

- Add a Categories tab saying which MCCs or shops belong to each of the 22 category IDs.
- Check the card_type values that were assumed in the Sheet. The column is now in the data. Accepts_amex on Merchants is still to add.
- Look up the 6 foreign fees still blank: John Lewis Partnership, M&S Rewards, M&S Purchase Plus, Virgin Money All Round, Lloyds Everyday Spending, Lloyds Visa Debit.
- Yonder's 0.1p a point now applies to Premium cards only.
- Optional: add an image_url column to Cards for card pictures.
- Review Claude's draft categories (Categories tab and Merchants.category_ids) and set category_status to "verified" as you go.

## Open questions for the founders

- **Review 2026-12-30 (Claude), pull requests waiting:**
  - #20 "Admin analytics charts" (cofounder): tests pass (80), builds, keeps the admin password, no Supabase. Safe to merge. Figures stay as dashes until PostHog is connected.
  - #19 "Save accounts, wallets, and offers in Supabase" (cofounder): back in play (see the 2026-12-31 decision). Quick safety check passed: Row Level Security on all 5 tables with "own row only" rules, only the public (publishable) key in the code, no secrets committed. Needs a full review, the Supabase setup steps and a preview check before merging. Merge #20 first; #19 will then need a small fix in README/STATUS/privacy page.
  - #16 "Remove the admin password": still not safe (see below). Once Clerk sign-in checks emails on the server, it can be redone safely.
  - #15 "Instrument application with PostHog" (PostHog's own setup bot): superseded by the cofounder's analytics work. Close it, do not merge.
  - Repo size: 26 MB, nowhere near GitHub's limits (files must be under 100 MB each; a repo is best kept under about 1 GB).
- **Accounts (decision 2026-12-31): use Supabase now, possibly switch to Clerk later.** Keep all Supabase code inside a few files (`apps/web/src/lib/supabase.ts`, `personal-store.ts`, `account.ts`) so a later switch only touches those. A later switch means moving people's accounts across (they may need to reset passwords), so decide early if it will happen. Before real users: London (EU) region, RLS on, own email sender (Supabase's free built-in email only sends a few emails an hour), site address set to https://cardmaxxer.com in Supabase's auth settings, privacy page updated, a way to delete an account.

- PR #16 ("Remove the admin password so the email list is the only check", 16 Dec): reviewed by Claude, NOT safe to merge yet. Sign-in only exists on each device, so the server cannot check that someone really owns an email. Without the password, anyone who types an admin's email could see the admin list and site figures and add themselves as an admin. Keep the password until real sign-in (e.g. Supabase Auth) checks emails.

- Founder to look up 6 foreign fees not available online to Claude (John Lewis Partnership, M&S Rewards, M&S Purchase Plus, Virgin Money All Round, Lloyds Everyday Spending, Lloyds Visa Debit): the only remaining "blocks" item.

- Logins / accounts: wanted? They're outside the MVP (need a database, personal data, privacy policy). Decide on your call and log the decision.

## Blockers

- None. Note: Claude's cloud computer can't open vercel.app links, so founders check the live and preview links themselves.

## Decision log

- 2026-12-16: Personal data rule changed (both founders): basic account details (email, first name, last name) may be collected and linked to analytics, GDPR-compliant (consent/privacy notice, minimal data, UK/EU storage, access and deletion on request). Never card numbers, CVV or expiry, so no PCI DSS. Supabase (EU region) is the likely account store, later. Replaces "No personal data in events".
- 2026-12-16: Cookie banner: Accept may count visits, record clicks, and link the signed-in email. Typed text, including passwords, stays hidden. Reject still leaves the site working. Click recordings stay off on the sign-in and admin pages. Do not turn session replay on by hand in PostHog. Forgot password only works on the device where the account was created, until email and Supabase exist.
- 2026-12-16: Domain cardmaxxer.com added in Vercel. Analytics now count visits on cardmaxxer.com and www.cardmaxxer.com by default (live from PR #17). The Vercel setting NEXT_PUBLIC_SITE_HOST is optional and was never created.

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
- 2026-11-29: Do not build out the admin page. The page already on the live site stays as it is. No new admin screens, no extra card tools, and no work to turn it into a whole-site analytics dashboard. Whole-site numbers stay on the PostHog task.
- 2026-11-29: Site analytics on the admin page are the one exception. Counting uses PostHog in the EU, only after the visitor clicks Allow counting. The live site records a visit, the previous website, the shop searched, and the card that came out top. Country and UK area come from the internet connection, which can be wrong. Names, email addresses, and card numbers are not sent. A private password of at least 12 characters, stored in Vercel, hides the numbers. The code is on this computer and is not on the live site yet.
- 2026-12-01: The admin email list is private. The server answers yes or no for one signed-in email. The list is not packed into the public site. The old public setting `NEXT_PUBLIC_ADMIN_EMAILS` is no longer used.
- 2026-12-01: Admins section on the admin page. Signed-in admins add or remove emails using `ADMIN_ANALYTICS_PASSWORD`. On this computer the list is saved in git-ignored `data/admin-emails.json`. Starting emails stay in `ADMIN_EMAILS`.
- 2026-12-01: The button "Make this account an admin on this computer" is removed. A normal account cannot promote itself, even when the site is running on a computer. Admin access is only the private server list.
- 2026-12-03: The wallet pound total, the page design, the private admin list, and site analytics are on branch `cursor/enhanced-admin-site` and pull request #12. They are not on the live site. Pull request #12 is titled "Cursor/Private admin list" and has no description. GitHub's command-line tool is not installed on this computer, so the title was not changed from here.
- 2026-12-16: Founders said the Supabase account and an email exist. Do not connect them until the setup is walked through. Keys go in Vercel only, never in GitHub. The project must be in the EU. The on-device login stays until a preview works.
- 2026-12-16: Lounge access and travel cover are separate labels on every shop. They sit in Other benefits and never change the pound return or which card wins. Cards with an empty benefits list in the Sheet stay without those labels.
- 2026-12-03: Shop promos stay on the device. Supabase is the planned cloud store and is not connected. When it is connected, it is ordinary Postgres plus sign-in. Who may read or change a person's data stays in `apps/web/src/lib/access-rules.ts`, not in Supabase row policies. Wallets will point at our own users table. No Supabase Storage and no Realtime. Passwords stay the host's normal bcrypt sign-in. The founders have now said the account exists. Still do not connect it until the walk-through.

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
