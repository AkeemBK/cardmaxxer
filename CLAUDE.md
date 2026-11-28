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

## Stack (defaults; change only with a decision logged in STATUS.md)

- **Website:** Next.js (App Router), TypeScript, Tailwind CSS, hosted on Vercel.
- **Extension:** Chrome Manifest V3, TypeScript, built with WXT.
- **Recommendation logic:** one shared package used by both the site and the extension, so they never disagree.
- **Data:** card and merchant data stored as versioned JSON in `/data`, generated from the Google Sheet's CSV export by a script in `/scripts`. No database in the MVP.
- **Wallet:** stored on the user's device (browser storage on the site, `chrome.storage` in the extension). No accounts in the MVP.
- **Analytics:** PostHog, EU hosting. Respect cookie consent. No personal data in events.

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

1. **Never collect** card numbers, CVVs, PINs, bank logins, statements or Open Banking tokens. A wallet is just a list of card product names.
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
