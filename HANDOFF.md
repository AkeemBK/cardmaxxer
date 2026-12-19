# Handoff

Last updated: 2026-12-16. Paste this into a new chat.

**Standing reminder:** The Supabase account exists (founders, 2026-12-16). It is not connected in the app. Wallets, points, and personalised offers stay on each device until a walk-through puts the keys in Vercel only (never in GitHub) and a preview works. Mention this when the work touches accounts, the wallet, or offers.

## Where things stand

- Branch `cursor/wallet-first-and-consent`. The shop icons, the search layout, the wallet, the cookie banner, the privacy page, and the card results are committed and pushed. Live site https://cardmaxxer.com does not have this work.
- Local site: http://localhost:3000. If the connection is refused, start it from `apps/web` with `npm run dev` and wait until it says Ready. Do not start a second one.
- The browser on this computer is signed in, with 7 cards in the wallet. Do not log out. Do not untick cards. Do not change saved points balances or saved shop offers.
- `npm test` from the repo root passed on 16 Dec 2026 (engine 58, web 18).

## What is on this branch, and not on the live site

- Search order is the best card you own, then best overall, then best with no fee. The wallet card has the blue outline. The pound figures line up. A card with less to show is shorter, so it does not keep a blank gap.
- The yearly fee and the points you hold are two short facts (for example £290, "a year, not taken off", and 5,975, "You hold these points").
- The green box is titled Other benefits and sits under the point-value box. Lounge access and travel cover are separate lines. They are not part of the £. Cards with an empty benefits list in the Sheet still show none. HSBC Premier World Elite and Amazon Barclaycard have empty lists. Barclaycard Avios Plus has Airport lounge passes.
- Card pictures sit on the white tile with a shadow under them. The grey panel was the old shadow trapped in a box.
- The shop form sits beside the headline. Under the title: "We'll never ask for your card number, your PIN, or a bank login." The phrase "saved on this phone or computer" is gone from the search, the wallet, and sign-up. The privacy page still says the account stays in this browser, because that is still true.
- The answer on Amazon UK at £100 reads: the card name, the percent, "Best you own", then the other card, "Best overall." Under it: "One source is still unchecked." The yearly fee is not repeated in that line. When there is nothing to gain, the card says "Already the best return."
- Also on this branch, from earlier in the session: a points-multiplier offer (not turned into pounds), a cookie banner, on-device password reset, a privacy page, and the Cardmaxxer tab icon. Password reset cannot email a link until Supabase mail is connected.

## Copy the founders have not approved

Do not shorten anything else unless they ask. Still long, on purpose, until they pick more:

- "1.5% of this purchase" under the big £.
- "This changes the ranking for you only."
- The long Section 75 line under Purchase protection.
- "You'd gain £X on this purchase with the best overall card."
- "Nothing to pay each year."
- The paragraph under the three cards about what the pounds include.
- The footer legal line.

## Supabase, when they say go

They said the project is in the EU and is already linked to GitHub and Vercel. The website code does not use it yet. Next, one screen at a time, and wait for "done":

1. In Vercel, Settings, Environment Variables: confirm the Supabase address and the public key are there, including Preview. Do not paste keys into the chat or the repo.
2. In Supabase, Authentication, Email: the built-in mail is only for testing. Set the sender to the address they already have before real password-reset emails.
3. Only then switch sign-up, log-in, and forgot-password to Supabase, on a preview, before the live site. The on-device wallet cannot be copied to another phone by us.

PostHog is separate. Leave session replay off in the PostHog screens. Counting stays off until the EU project and the Vercel settings in the README are in place.

## How to check

1. http://localhost:3000/?shop=M0063&amount=100 (Amazon UK, £100). Headline on the left, shop form on the right. Answer names HSBC and Avios, with the percent in bold. Note says one source is still unchecked. Three cards. HSBC picture has a shadow and no grey box. Avios shows Lounge access. Amazon Barclaycard is the short card.
2. http://localhost:3000/?shop=M0112&amount=200 (British Airways, £200). Credit cards over £100 show Purchase protection in Other benefits.

## Shop logos, checked in the browser on 16 Dec

442 of 462 shops now have an icon. 20 still show a letter, on purpose: the picture was not clearly that brand, or the shop has closed or folded into a different brand (Wiggle, BritBox UK, Shell Energy household, Pep&Co, Empire Cinemas, Motor Fuel Group, plus Gulf, Wasabi, Johnsons Cleaners, The Range, Liberty, COS, Dyson, Topps Tiles, Northern, Virgin Holidays, iD Mobile, Curzon, Third Space, and Timpson). Do not put the Virgin Atlantic mark on Virgin Holidays. Which card wins is unchanged. Logo tests passed. The search page was checked: Virgin Holidays shows a V, and Virgin Atlantic keeps its own mark. Committed and pushed.

## Do not

- Do not invent a rate, fee, or benefit. Empty benefits stay empty.
- Do not turn lounge, insurance, or a points multiplier into pounds, and do not let them change which card wins.
- Do not put keys or personal data in the public repo.
- Do not commit or open a pull request unless a founder asks.
- Do not log out the signed-in browser or edit the saved wallet.
