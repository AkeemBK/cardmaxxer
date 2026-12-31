# Cardmaxxer

The best card for every purchase. A UK website that shows which of your cards is best for an online purchase, with the maths and the source.

## Where things live

| What | Where |
| --- | --- |
| Code | This GitHub repo (public). Never put passwords, keys or personal information here. |
| Website code | `apps/web` (Next.js) |
| Recommendation engine | `packages/engine` (shared maths + tests). Run tests with `npm test` from the top folder. |
| Card data (master copy) | The founders' private Google Sheet "Cardmaxxer (Clean)". Converted into `/data` (see below). |
| Live site | https://cardmaxxer.com (also https://cardmaxxer-chi.vercel.app), hosted on Vercel (free Hobby plan, Akeem's personal account). Every change to the `main` branch goes live automatically. |

## Accounts

- **GitHub:** repo `AkeemBK/cardmaxxer`, owned by Akeem. Cofounder is a collaborator (can make changes).
- **Vercel:** Akeem's personal account, project connected to this repo. Free plan. Settings: Root Directory = `apps/web`, Framework = Next.js.

## Updating the card data

The Google Sheet is the master copy and stays private. Only the converted files in `/data` (`cards.json`, `merchants.json`, `programs.json`) are public, and they leave out free-text notes.

1. Edit the Google Sheet as usual.
2. In a Claude Code session, say: "Re-import the data from the Sheet". Paste the Sheet link if Claude asks.
3. Claude reads the Sheet through the Google Sheets connection (read-only), saves a private copy in `data/raw/` (never uploaded), and runs `node scripts/import-sheet.mjs`.
4. Claude rewrites the **Import_Problems** tab in the Sheet (the list of things to fix, grouped by tab and column; the only tab Claude writes to apart from rows you ask it to add) and opens a pull request with the updated data.

For this to work, the person running the session needs Google Sheets connected to their Claude account (claude.ai, Settings, Connectors), and the Sheet must be shared with their Google account.

## How to make a change (no installs needed)

1. Open a Claude Code session on this repo at claude.ai/code.
2. Ask for the change. Claude works on a separate branch (a copy of the code) and saves it to GitHub.
3. On GitHub, open the pull request (a request to merge the change into `main`) and check the Vercel preview link it shows.
4. If the preview looks right, click **Merge pull request**. The live site updates in about a minute.

## Admin

The admin page is at `/admin`. **Web analytics** covers visits to the live site. **Product analytics** covers searches, recommendations, wallets, and points. Separate bar charts show how many accounts on this computer have 0 to 5 cards or 6 or more, and which points balances those accounts have saved (Avios, Marriott Bonvoy, Membership Rewards, and the other points types in the card data). An admin can also disable or archive a card, edit its name, picture, and earning rules, or add a card. A picture can be uploaded or pasted as a link. A rate is shown only when it has a source link and a checked date. All of this stays on this computer. It does not change the Google Sheet, and it does not see other people's visits.

On the admin page, the **Admins** section adds or removes an email. It asks for the private password `ADMIN_ANALYTICS_PASSWORD` (at least 12 characters). Keep that password in Vercel, or in `apps/web/.env.local` on a computer. Never put it in GitHub. Changes on a computer save in the private file `apps/web/data/admin-emails.json`, which Git ignores. `ADMIN_EMAILS` is the starting list, comma-separated. Its name must not start with `NEXT_PUBLIC_`.

An account is an admin only when its email is on that private list. There is no button to make the signed-in account an admin.

## Site analytics

The admin page has two live-site sections. **Web analytics** shows visitors, page views, sessions, bounce rate, time on site, new and returning visitors, a visitors line chart, phone or computer, pages opened, where visits came from, parts of the UK, cities, and countries. **Product analytics** shows searches, recommendations, weekly active users, cards added to a wallet, points balances saved, signed-in people, guest browsers, a searches line chart, a visit-to-wallet funnel, UK pounds or foreign currency, devices used by signed-in people, searches by device, popular shops, and the card that came out top. A signed-in person who accepted cookies and used the same email on two devices counts as one person, and as two devices. Guest visits stay counted as browsers. The figures can cover the last 30 days, 90 days, 6 months, or 1 year. Weekly active users always uses the last 7 days. Click recordings stay available for 30 days. People are counted only after they click **Accept** on the cookie banner. Visits from before that stay unknown. A country comes from the internet connection and can be wrong. If they accept, the live site can also record clicks and link the email they used to sign in. Typed passwords and other text in a box stay hidden. Points balances on the page are hidden in a recording. Card numbers are never collected. Click recordings are watched in PostHog, not on the admin page.

Until the settings below are saved in Vercel, those sections say the figures are unknown. The counting tool is PostHog on the free EU plan. Do not add a payment card. The free plan includes 1 million events a month, and 5,000 click recordings a month. If the site goes over either amount, the extra events or recordings are dropped, so it does not start charging.

In the Vercel project settings, add these for Production, then redeploy:

| Name | What to put |
| --- | --- |
| `NEXT_PUBLIC_POSTHOG_KEY` | The project key. It starts with `phc_`. |
| `NEXT_PUBLIC_POSTHOG_HOST` | `https://eu.i.posthog.com` |
| `POSTHOG_PROJECT_ID` | The number in the PostHog project address. |
| `POSTHOG_PERSONAL_API_KEY` | A private key that can read queries. Never put this in GitHub. |
| `ADMIN_ANALYTICS_PASSWORD` | A private password of at least 12 characters. The admin page asks for it. |
| `NEXT_PUBLIC_SITE_HOST` | Optional. Leave it out: the site already counts visits on cardmaxxer.com and www.cardmaxxer.com. Only add it to use a different address (several can be listed, comma-separated). |

In PostHog, turn on IP data capture for the project, or the country stays unknown. Turn session replay on in the PostHog settings, or recordings stay empty. The site still starts a recording only after Accept, keeps typed text hidden, and leaves recordings off on sign-in and admin. The same visit figures also appear in PostHog under Web analytics. The walk-through for creating the account is done one screen at a time in chat.

## Running it on a computer (optional, for developers)

Needs Node.js 20 or newer.

```bash
cd apps/web
npm install
npm run dev
```

Then open http://localhost:3000.
