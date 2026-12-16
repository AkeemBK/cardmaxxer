# CLAUDE.md: Cardmaxxer

This file tells Claude Code how to work in this repository. Read it and **STATUS.md** at the start of every session.

## Who you're working with

Two non-technical, part-time cofounders. They cannot read code fluently and cannot debug. So:

- Before doing anything, explain in one short paragraph of plain English what you will do and why.
- For any change touching more than one file, show a short plan and wait for "go".
- After every change, tell them exactly how to check it: which link to open, what to click, what they should see.
- If something breaks, fix it yourself or give exact copy-paste steps. Never say "just debug it".
- Push back if a request is outside the current phase in STATUS.md. Offer to add it to the Backlog instead.
- Use plain English. Explain technical terms the first time. No em dashes.
- Prefer boring, well-documented tools over clever ones. Fewer moving parts is better.

## The product

A UK tool that tells users which of their cards earns the most at a given merchant, showing the maths, caps and sources. Website plus Chrome extension. Pre-launch. The current phase and next tasks are in STATUS.md.

## Product brief (from the founders, 2026-11-28)

**Working with the founders.** Treat them as complete beginners. Use simple English and numbered steps, with one action per step and exactly what to click or type. For anything outside the chat (GitHub, Vercel, Google Sheets), walk through it screen by screen and wait for "done". Explain technical words in a few plain words the first time. Before a big change, explain what and why in 2 to 3 sentences and wait for OK. When asking permission to run a command, say in one line what it does.

**What we're building.** A UK website (later a Chrome extension) that tells you the best card to use for a specific online purchase. "Best" includes:
- Money back: cashback, points, category bonuses, spending caps.
- Costs: foreign transaction (FX) fees when paying in another currency or with an overseas retailer.
- Benefits: travel insurance, purchase protection (e.g. Section 75 on credit cards), extended warranty, other perks in our data.
- Traps: shops that don't take Amex, and shops that issuers classify differently from how they look (e.g. a marketplace, or a supermarket's petrol station).

**How to combine them.**
- Anything with a clear money value goes into the maths (e.g. a 2.99% FX fee cancels out 1% cashback on a euro purchase).
- Benefits without a clear money value (insurance, protection) are never turned into a score. Show them as labels when relevant (e.g. "Includes travel insurance" when booking a flight).
- Always say in one plain sentence why a card came out top.

**Our promise:** we show the maths and the source. No bank login, no card numbers, ever.

**Accuracy rules (most important).**
- A wrong recommendation is worse than no recommendation.
- Never guess a rate, fee or benefit. If something is missing or unclear, show "unknown". Never rank a card with unknowns above a card with known values.
- Every rate, fee and benefit shown links to the issuer's page and shows its last-checked date. If either is missing, flag it.
- If points are converted to pounds, show the value used (e.g. "1 point = 1p").
- Founder data may contain mistakes. On import, list problems as specific fixes for the Google Sheet (file, row, column, what's wrong). Never silently fix or invent anything.
- The Google Sheet is the master copy and stays private. Claude reads it (read-only) during a session and converts it into what the app uses. The app itself has no live connection to Google Sheets.

**Tech choices.** As simple and free as possible. Next.js on Vercel's free Hobby plan, under Akeem's personal Vercel account. No database, no logins. The wallet is saved only in the user's browser. The GitHub repo is public (needed so the cofounder's changes can go live on the free plan), so never put passwords, keys or personal information in it. Flag anything that would cost money before adding it. Clean design that works well on mobile.

**Not in the MVP:** user accounts, a database, the Chrome extension, affiliate links or "apply for this card" links (may be regulated; need a decision in STATUS.md first), anything that collects card details.

**MVP build stages** (each ends with the live site working and saved):
0. Setup check.
1. Live site: home page "Cardmaxxer: the best card for every purchase.", public repo, Vercel, cofounder added as collaborator.
2. Data: convert the Sheet's CSVs, list problems to fix, mark unconfirmed values "unknown".
3. Shop search: type a shop, see every card ranked with the maths, relevant benefits, source link and last-checked date. A "Paying in a foreign currency?" yes/no option so FX fees count. Real shops from the data.
4. My wallet: tick the cards you own; search shows the best card from your wallet. Saved in the browser only.

**Handling change requests.**
- Small: do it, save it, say how to check it.
- Big: show a short plan first.
- Not in the MVP list: say so and suggest adding it to the STATUS.md Backlog (founders can overrule).
- If a change breaks something, say so plainly and go back to the last working version.
- At the end of every session, update STATUS.md, then save and push.

## Stack (defaults; change only with a decision logged in STATUS.md)

- **Website:** Next.js (App Router), TypeScript, Tailwind CSS, hosted on Vercel.
- **Extension:** Chrome Manifest V3, TypeScript, built with WXT.
- **Recommendation logic:** one shared package used by both the site and the extension, so they never disagree.
- **Data:** card and merchant data stored as versioned JSON in `/data`, generated by `scripts/import-sheet.mjs` from a private copy of the Google Sheet (read via the Google Sheets connection, kept in git-ignored `data/raw/`). See README "Updating the card data". No database in the MVP.
- **Wallet:** stored on the user's device (browser storage on the site, `chrome.storage` in the extension). No accounts in the MVP.
- **Analytics:** PostHog, EU hosting. Respect cookie consent.
- **Personal data (founder decision 2026-12-16):** basic account details (email, first name, last name) may be collected and linked to analytics, **only in a GDPR-compliant way**: ask for consent where needed and say so in a privacy notice, collect only what we use, store it in the UK/EU, let people see and delete their data, and never put personal data in the public repo. Payment card data (card numbers, CVV, expiry) is **never** collected, so we stay out of PCI DSS (see rule 1). Planned store for accounts: Supabase (EU region), not connected yet.

## Repository layout

```
/apps/web            website
/apps/extension      Chrome extension
/packages/engine     recommendation logic + tests
/data                cards.json, merchants.json (generated, do not hand-edit)
/scripts             import-sheet script and other tools
CLAUDE.md            this file
STATUS.md            where we are, decisions, next steps
README.md            setup steps any founder can follow
```

## Non-negotiable rules

1. **Never collect** card numbers, CVVs, expiry dates, PINs, bank logins, statements or Open Banking tokens. A wallet is just a list of card product names. This keeps us out of PCI DSS.
2. **Extension permissions are minimal.** Prefer `activeTab` and specific host permissions for supported merchants over `<all_urls>`. Detect the merchant from the domain on the device. Never send browsing history to a server.
3. **No affiliate links, codes or cookies** anywhere unless STATUS.md records an explicit founder decision. Chrome Web Store policy and FCA rules apply.
4. **Every displayed rate shows its source and last-checked date.** If data is missing, show "unknown". Never invent or estimate a rate.
5. **The engine has tests** covering caps, point valuations, merchants that don't accept Amex, debit vs credit, and missing data. Run all tests before every commit. Never commit failing tests.
6. **Secrets live in Vercel environment variables,** never in code. `.env` files stay in `.gitignore`.
7. **Work on a branch, open a pull request, check the Vercel preview, then merge.** Small commits with plain-English messages.
8. **Both founders can deploy.** Document every setup step and every account in README.md. If a step only works on one person's machine, it isn't done.

## Analytics events

`search_performed`, `card_recommended` (with `source: web | extension`), `wallet_card_added`, `waitlist_joined`, `extension_installed`, `nudge_shown`, `nudge_clicked`, `nudge_dismissed`.

WAU = unique users with at least one `card_recommended` event in the last 7 days.

## Session routine

**Start of session**
1. Read STATUS.md.
2. Summarise in three lines: current phase, last thing shipped, next task.
3. If the founder hasn't said what to work on, propose the next task from STATUS.md.

**During the session**
- Keep to one task at a time. Finish, check, commit, then move on.
- If the founder asks for something outside the current phase, say so and offer to add it to the Backlog.

**End of session** (when the founder says "wrap up", or after finishing a task)
1. Update STATUS.md: "Last updated" date, what shipped, current state, next 3 tasks, blockers, any new decisions or learnings.
2. Commit with the message "Update STATUS.md".
3. Tell the founder in two or three lines what changed.

**"log this"**
When the founder pastes a block (usually from the Claude Project) and says "log this", add it to the right section of STATUS.md with today's date and commit it.

## Definition of done

- Works on the Vercel preview link.
- All tests pass.
- A founder has checked it using the steps you gave.
- Analytics event added if it's user-facing.
- STATUS.md updated.
