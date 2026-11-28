# Cardmaxxer

The best card for every purchase. A UK website that shows which of your cards is best for an online purchase, with the maths and the source.

## Where things live

| What | Where |
| --- | --- |
| Code | This GitHub repo (public). Never put passwords, keys or personal information here. |
| Website code | `apps/web` (Next.js) |
| Recommendation engine | `packages/engine` (shared maths + tests). Run tests with `npm test` from the top folder. |
| Card data (master copy) | The founders' private Google Sheet "Cardmaxxer (Clean)". Converted into `/data` (see below). |
| Live site | https://cardmaxxer-chi.vercel.app, hosted on Vercel (free Hobby plan, Akeem's personal account). Every change to the `main` branch goes live automatically. |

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

## Running it on a computer (optional, for developers)

Needs Node.js 20 or newer.

```bash
cd apps/web
npm install
npm run dev
```

Then open http://localhost:3000.
