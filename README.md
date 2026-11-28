# Cardmaxxer

The best card for every purchase. A UK website that shows which of your cards is best for an online purchase, with the maths and the source.

## Where things live

| What | Where |
| --- | --- |
| Code | This GitHub repo (public). Never put passwords, keys or personal information here. |
| Website code | `apps/web` (Next.js) |
| Card data (master copy) | The founders' Google Sheet. CSV exports are converted into `/data`. |
| Live site | https://cardmaxxer-chi.vercel.app, hosted on Vercel (free Hobby plan, Akeem's personal account). Every change to the `main` branch goes live automatically. |

## Accounts

- **GitHub:** repo `AkeemBK/cardmaxxer`, owned by Akeem. Cofounder is a collaborator (can make changes).
- **Vercel:** Akeem's personal account, project connected to this repo. Free plan. Settings: Root Directory = `apps/web`, Framework = Next.js.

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
