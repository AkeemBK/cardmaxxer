# Handoff

Last updated: 2026-12-04. Paste this into a new chat.

**Standing reminder:** The founders will sign up to Supabase later, not yet. Wallets, points, and personalised offers stay on each device until they say the account exists. Mention this when the work touches accounts, the wallet, or offers. Do not connect Supabase before that.

## What we are building

Cardmaxxer is a UK site that says which card is best for a specific shop and amount. It shows the pounds, the working, and the issuer source. No bank login and no card numbers.

## Where things stand

- Live site: https://cardmaxxer-chi.vercel.app. It is still GitHub `main`, commit `e0676ef`. The wallet total, the new page design, the private admin list, site analytics, and personalised offers are not on the live site.
- This computer is on branch `Cursor/expanded-personalised-offers`. The latest commit is `ce17e7b` (show a personalised offer as pounds on the card, without changing which card wins). Shop logos are written and checked, and are not committed. Do not commit unless a founder asks.
- Pull request #12 is still open: https://github.com/AkeemBK/cardmaxxer/pull/12. Title: "Cursor/Private admin list". Description: empty. It covers the earlier wallet total, page design, private admin list, and site analytics. Do not open a second pull request unless a founder asks. GitHub's `gh` tool is not installed here.
- Repo: github.com/AkeemBK/cardmaxxer, public. Vercel project is on Akeem's personal account, free Hobby plan. Root directory is `apps/web`.
- One pull request at a time.
- Sign-up, the wallet, points, and personalised offers stay on that phone or computer. Nothing is sent to a server. Another phone will not see them.
- The Contact page is parked. It is not on the live site. Do not build it unless a founder asks. Unfinished contact edits are in git stash "Parked contact page, not part of the live site".
- 32 of 68 cards have pictures. 36 do not.
- Official next tasks are still the Google Sheet problems, then PostHog, then show the site to 5 people.
- Site analytics are in the code, not on the live site. The admin page shows them once PostHog is connected. Until then the figures stay unknown. Do not add other admin tools. PostHog is the counter. It is not the database, and it does not hold the wallet.
- One database is enough, later. The founders chose Supabase and will sign up themselves. Firebase was the other serious option and was not chosen. Do not connect either until they say the account exists.
- The local site was started again on 4 Dec and answered http://localhost:3000/wallet. If the browser says the connection was refused, the site has stopped. Start it from `apps/web` with `npm run dev`, wait until it says Ready, then refresh. The first load can take a minute. That wait is not a connection refusal.

## What this branch adds, including uncommitted work

- Wallet: a saved points balance is the main figure, with the pound value beside it and the rate used. The top of the wallet is a pale band. The big figure says "What your points are worth" underneath. Each points type is in its own white panel. A balance shared by more than one card is counted once. A missing rate, or a rate that differs by card, is left out and explained. Cashback is not in that total.
- Shop logos, uncommitted: a small icon sits beside the shop name in the search list, on the shop you picked, and in the wallet when you search for a shop, once a shop is chosen, or on a saved personalised offer. 376 of 462 shops have an icon, saved in `apps/web/public/merchants/` from that shop's own website. The list of websites is `data/merchant-sites.mjs` (not the Google Sheet, and not `data/merchants.json`). The site reads `apps/web/src/lib/merchant-logos.json`. A shop with no icon shows its first letter. Tesco shows the Tesco logo. Tesco Mobile and American Airlines show a letter, because those sites blocked the download or the address was not certain. Motor Fuel Group has no website on file. Which card wins is unchanged. To refresh the icons later: `node scripts/fetch-merchant-icons.mjs` from the repo root. That script can take one shop id, for example `node scripts/fetch-merchant-icons.mjs M0001`, and it will not wipe the others. A full run with no id replaces the folder. Do not hand-edit the icon files or `merchants.json`.
- Personalised offers, committed in `ce17e7b`, with an uncommitted layout change on 4 Dec: on each card in the wallet, the heading says Personalised offers. The list starts folded. The heading shows the soonest shop, for example Tesco · 3%, and a Show button. Show opens the list. Tapping the heading folds it again. There is no Hide button. On an offer, the button says Edit, not Change. Add a shop also opens it. A card with no offers has no Show or Hide. Each offer is one short row (on a phone, two short lines): shop, days left, category, percent, Change, and Remove. The percent is smaller than the points figure. Five or more offers show the three ending soonest, then Show all. Show fewer puts those three back. Change opens the same form under that shop. Checked with eight shops, then those extra shops were removed. The saved Tesco offers and the 2,568 balance were not changed. The signed-in person saves a shop, a cashback percent (0.01 to 100, up to two decimal places), and an end date if they know it. The shop is required. There is no offer for a whole category such as "all of Grocery". A blank shop will not save. The same shop on the same card is updated, not duplicated. The day after the end date, the offer is deleted. The pound value is the typed percent of the purchase, rounded to the nearest penny (£100 at 3% is £3.00). If that card is one of the three results, every tile of that card shows the value under the ranked amount, then "Not included above." The line also says they may need to log into their bank to activate the offer. If the card is not one of the three, it is listed under the row as "Also on your other cards", with the same pound value on the right, and "Not included in which card wins." The same card can fill all three tiles, so the value then appears on all three. The winning card stays the same. Offers are not passed into `recommend()`. They are not added to "What your points are worth". Saved on this device only, key `cardmaxxer.promos.v1`.
- Search layout, committed in `ce17e7b`: the answer sentence uses the full width of the sheet, so it does not wrap early. A yearly fee, an unchecked source, or an unchecked shop category is one quiet grey line under that sentence, not a box beside it. On a card, the fee and the saved points are short facts ("£290 a year, not taken off" and "5,975 HSBC Premier reward points"), not sentences. If the whole return is one bonus equal to the big figure, the card says "2% bonus on this purchase" and does not list that amount again as Bonus. If the return is made of more than one part, those parts are labelled "How the £X is made up". The three cards line up: picture, name, and the ranked pounds.
- Left out on purpose: a maximum cashback, single use or multi-use, and a minimum spend. The founders' picture had those. They were not asked for.
- Access rules live in `apps/web/src/lib/access-rules.ts`, with tests in `access-rules.test.ts`. The device stores for the wallet, points, point values, and promos call that file. Supabase, when connected, is ordinary Postgres plus sign-in only. The rules stay in that file, not in Supabase row policies (those call `auth.uid()`, which exists only inside Supabase). Wallets, points, and promos will point at our own users table, not only at `auth.users`. Passwords stay the host's normal bcrypt sign-in. Do not invent a second password format. Do not use Supabase Storage or Realtime. Keep the tables ordinary Postgres so `pg_dump` and `pg_restore` can move them.
- "Change balance" sits under the points. "Change value" sits under the pounds. Opening one closes the other. A signed-in person can set 0.01p to 10.00p. Search uses the same rate for that person only, labelled as their value. Reset goes back to the Cardmaxxer valuation. The balance itself does not change which card wins. The pence override does.
- Cards you own are grouped by bank. Each card is its own box. The add-or-remove list stays open until the full-width Done button.
- Pages are a dark background with one white sheet. Headlines and pound figures use a serif. The rest uses a plain sans. Foreign currency on search is a switch, off unless turned on. Which card wins is unchanged.
- The admin email list is private. The server answers yes or no for one signed-in email. `NEXT_PUBLIC_ADMIN_EMAILS` is not used. Signed-in admins add or remove emails with `ADMIN_ANALYTICS_PASSWORD`.
- The button "Make this account an admin on this computer" is gone. README on this computer already says that. That one README line is also uncommitted.

## Checked on 4 Dec, on this computer only

Local site: http://localhost:3000/wallet. The browser has a signed-in account with 7 cards. Do not log out, do not untick cards, and do not change the saved 2,568 Membership Rewards balance. Do not leave a custom pence value saved. Do not leave a test shop promo saved.

A Tesco search (shop M0001, £100) still ranks Chase UK Credit Card first, at 2% (£2.00). Under that, each Chase tile shows the saved 3% offer as £3.00, with "Not included above." American Express Rewards also has a saved Tesco offer of 3% until 31 Dec 2026. Amex is not one of the three, so it is listed under the cards at £3.00. Both offers were already saved. They were not removed. The 2,568 balance was not edited.

A Royal Mail search (shop M0201, £100) ranks Barclaycard Avios Plus first, at 1.5% (£1.50). The answer stays on one line. Under it, one grey line says the yearly fee is £240 and that one source has not been finished. The HSBC card says "£290 a year, not taken off" and "5,975 HSBC Premier reward points".

With the standard rates, the wallet total was £55.56 on 1 Dec. That is £29.88 from 5,975 HSBC Premier reward points at 0.5p, plus £25.68 from 2,568 Membership Rewards points at 1p. American Express Rewards and Platinum share those Membership Rewards, so they are counted once. Engine tests: 56 passed. The rest of `npm test` passed too (access rules, the logo files, and the rule that a sister brand does not share a logo). Run `npm test` from the repo root.

Shop logos were checked on 4 Dec at http://localhost:3000. Typing `am` listed Amazon, Wagamama, Thames Water and Steam with logos, and American Airlines with the letter A. Choosing Wagamama left the logo on the chosen shop. In the wallet, typing Tesco on Add a shop showed the Tesco logo, and Tesco Mobile showed a T. The saved Tesco offer already on American Express Rewards still shows the Tesco logo and 3%. Cancel was used. Nothing new was saved. The 2,568 balance was not edited. A second `npm run dev` was started and it stopped on its own, because the site was already running on port 3000. Use that one. Do not start another.

## Decisions already made

- The Google Sheet stays the master. Admin edits stay on the computer that made them. Do not hand-edit `/data`.
- Always three tiles, even if one card wins more than one. Hide the full card list.
- Welcome offers and promotions stay out of the ranking. A personalised offer the person types is shown as a pound value, and it is not included in which card wins.
- A saved points balance does not change the ranking. Only a signed-in person can change what one point is worth (0.01p to 10.00p). Guests see that box locked.
- Real accounts that work on any phone were chosen. The on-device login stays until Supabase is connected. Walk through setup one screen at a time and wait for "done". Do not switch the current login off first.
- Supabase will be Postgres plus sign-in. Access rules stay in the app code. Our own users table is what personal rows point at. No Storage. No Realtime. Standard bcrypt passwords.
- A private Google Sheet was chosen for contact messages, instead of Supabase. That work is parked.
- Amex acceptance is off unless a shop is explicitly marked accepts_amex = false.
- Never invent a rate, fee, or benefit. Unknown stays unknown and never ranks above a known value. A shop promo is the number the person typed, not a catalogue rate.
- No card numbers, no bank login, no affiliate links. The offer says they may need to log into their bank to activate it. The site never asks for that login.
- Do not put passwords, keys, or personal email addresses in the public repo.
- Admin access is only the private server list. A normal account cannot promote itself.
- PostHog counts visits only after Allow counting. It does not store the wallet. Do not add a payment card. The free plan drops extra events rather than charging. Session replay stays off.

## How to check

1. Open http://localhost:3000/wallet and refresh. If the connection is refused, start the site from `apps/web` with `npm run dev` and wait until it says Ready.
2. The top should say £55.56, then "What your points are worth", then the two panels. On a phone the panels stack. On a wider screen they sit side by side.
3. Open http://localhost:3000/?shop=M0001&amount=100 (Tesco, £100). The chosen shop should show the Tesco logo. Chase should still be £2.00. Under that, £3.00, and "Not included above." Under the three cards, American Express Rewards at £3.00.
4. Open http://localhost:3000/?shop=M0201&amount=100 (Royal Mail, £100). The answer should be one line. The fee and the unchecked source should be one grey line under it, not boxes beside it. A card fee should read like "£240 a year, not taken off".
5. The live site at https://cardmaxxer-chi.vercel.app will not show the wallet total, the new design, or personalised offers until the work is merged.
6. https://cardmaxxer-chi.vercel.app/admin stays closed until that live account is on the private Vercel list `ADMIN_EMAILS`.

## Do not

- Do not restore the contact stash unless asked.
- Do not pretend the admin charts count other people's visits. They are this browser only.
- Do not add more admin tools. Site analytics are the one addition, and they stay unknown until PostHog is connected.
- Do not commit a real email address.
- Do not open a second pull request while #12 is open.
- Do not commit or push unless a founder asks.
- Do not connect Supabase, and do not put access rules only in the Supabase dashboard.
- Do not log out of the local wallet account, remove its cards, change 2,568, leave a test point value saved, or leave a test shop promo saved.
