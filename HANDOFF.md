# Handoff

Last updated: 2026-12-20. Paste this into a new chat.

**Standing reminder:** The Supabase account exists (founders, 2026-12-16). It is not connected on this branch. Wallets, points, and personalised offers stay on each device. Mention this when the work touches accounts, the wallet, or offers. Supabase sign-up is a separate branch, `cursor/supabase-accounts`, pull request 19. Do not mix that work into this branch.

## Where things stand

- Branch `cursor/admin-web-and-product-analytics`, started from the latest `main`. The analytics changes are committed on this computer. They are not pushed, and not on https://cardmaxxer.com.
- The founder is already signed in on this computer. Do not ask them to log in again. Do not log out. Do not untick cards, and do not change saved points or shop offers.
- Local site: http://localhost:3000. Admin page: http://localhost:3000/admin. If the connection is refused, start it from `apps/web` with `npm run dev` and wait until it says Ready. Do not start a second one.
- PostHog is not connected on this computer, so the admin figures stay as dashes. The date buttons are visible and greyed out until PostHog is connected and the private password is entered. The chart layout is still visible.

## What this branch adds

- Admin live-site numbers are split into **Web analytics** and **Product analytics**.
- Date buttons: 30 days, 90 days, 6 months, and 1 year. Weekly active users always means the last 7 days.
- Web analytics charts: visitors over time, new and returning visitors, phone or computer, plus the existing source, page, and place bars.
- Product analytics charts: searches over time, a visit-to-wallet funnel, UK pounds or foreign currency, signed-in people counted once, devices used by those people, searches by device, plus popular shops and the card that came out top.
- A signed-in person who clicks Accept and uses the same email on two devices counts as one person, and as two devices. Guest visits stay counted as browsers.
- The site sends a page view and a page leave, so PostHog Web analytics can measure bounce rate and time on site.
- Click recordings start only after Accept. They stay off on sign-in and admin. Typed text stays hidden. Points balances on the page are hidden in a recording. On the free plan, recordings last 30 days, up to 5,000 a month. Do not add a payment card.
- In PostHog, session replay must be switched on, or recordings stay empty. IP data capture must be on, or every country stays unknown. The Vercel settings are listed in README "Site analytics".

## Next, when a founder asks

1. Open a pull request only if a founder asks. Do not merge until they have checked the preview.
2. Walk through the PostHog EU account one screen at a time, then the Vercel settings, then turn on IP data capture and session replay. Wait for "done" between screens.
3. After that, the four date buttons should load real figures. Click recordings are watched in PostHog, not on the admin page.

## Do not

- Do not invent a rate, fee, or benefit. Empty benefits stay empty.
- Do not turn lounge, insurance, or a points multiplier into pounds, and do not let them change which card wins.
- Do not put keys or personal data in the public repo.
- Do not commit or open a pull request unless a founder asks.
- Do not ask the founder to log in. They are already signed in.
- Do not log out the signed-in browser or edit the saved wallet.
