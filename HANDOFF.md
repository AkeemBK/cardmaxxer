# Handoff

Last updated: 2026-11-29, evening. Paste this into a new chat.

## What we are building

Cardmaxxer is a UK site that says which card is best for a specific shop and amount. It shows the pounds, the working, and the issuer source. No bank login and no card numbers.

## Where things stand

- Live site: https://cardmaxxer-chi.vercel.app. It is GitHub `main`, commit `e0676ef`.
- Repo: github.com/AkeemBK/cardmaxxer, public. Vercel project is on Akeem's personal account, free Hobby plan. Root directory is `apps/web`.
- This computer is on branch `main`, matching GitHub. Working tree should be clean apart from this handoff update.
- Sign-up, the wallet, points balances, the point-value box, and the admin page are live. They stay on that phone or computer. Nothing is sent to a server. Another phone will not see the account.
- The Contact page is parked. It is not on the live site. Do not build it unless a founder asks. Unfinished contact edits are in git stash "Parked contact page, not part of the live site".
- 32 of 68 cards have pictures. 36 do not. The list was given to the founders on 29 Nov.
- Official next tasks are still the Google Sheet problems, then PostHog, then show the site to 5 people.
- Site analytics are built on this computer and are not on the live site yet. The admin page shows them once PostHog is connected. Until then the figures stay unknown. Do not add other admin tools.

## Decisions already made

- The Google Sheet stays the master. Admin edits stay on the computer that made them. Do not hand-edit `/data`.
- Always three tiles, even if one card wins more than one. Hide the full card list.
- Welcome offers and promotions stay out of the ranking.
- A saved points balance does not change the ranking. Only a signed-in person can change what one point is worth (0.01p to 10.00p). Guests see that box locked.
- Real accounts that work on any phone were chosen, but the on-device login stays until a free database is connected. Walk through setup and wait for "done". Do not switch the current login off first.
- A private Google Sheet was chosen for contact messages, instead of Supabase. That work is parked.
- Amex acceptance is off unless a shop is explicitly marked accepts_amex = false.
- Never invent a rate, fee, or benefit. Unknown stays unknown and never ranks above a known value.
- No card numbers, no bank login, no affiliate links.
- Do not put passwords, keys, or personal email addresses in the public repo.

## What went wrong on 29 Nov

PR #9 added login, wallet, and admin. About a minute later the GitHub account AkeemBK reverted it (PR #10). The work was put back onto main the same evening. The first publish failed a type check in `apps/web/src/lib/account.ts`, so the live site stayed old and `/login` was a 404. Commit `e0676ef` fixed that. Vercel then published successfully.

## How to check the live site

1. Open https://cardmaxxer-chi.vercel.app and refresh.
2. Click Sign up or log in. Create an account on the live site. An account made on localhost does not carry over.
3. Open Your wallet and tick the cards you own.
4. Search for Tesco. Three tiles should appear, with no "See every card" list.
5. https://cardmaxxer-chi.vercel.app/admin stays closed until that live account is an admin. On the live site that list is the private Vercel setting `ADMIN_EMAILS`. Do not use `NEXT_PUBLIC_ADMIN_EMAILS`. Locally, a signed-in person can click "Make this account an admin on this computer".

## Do not

- Do not restore the contact stash unless asked.
- Do not pretend the admin charts count other people's visits. They are this browser only.
- Do not add more admin tools. Site analytics are the one addition, and they stay unknown until PostHog is connected.
- Do not commit a real email address.
