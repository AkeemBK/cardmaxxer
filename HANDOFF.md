# Handoff

Last updated: 2026-11-29

## What we are building

Cardmaxxer is a UK site that says which card is best for a specific shop and amount. It shows the pounds, the working, and the issuer source. No bank login and no card numbers.

Sign-up is now required before adding cards. The account, the card list, and any points balances stay in this browser only. Nothing is sent to a server. Another phone will not see the account.

## Where things stand

- The home page redesign and the three comparison tiles are in commit `073a3b1` on GitHub branch `cursor/landing-page-comparison-tiles`. That branch is not merged. The live site, https://cardmaxxer-chi.vercel.app, still shows the older page.
- This computer is on local branch `cursor/login-page-and-wallet-pgae`. The sign-up, log-in, and wallet page are new local changes on top of that commit. They are not committed and not on GitHub yet.
- `STATUS.md` records the 29 Nov choices. Real accounts on any phone are chosen, but this login still stays on one device until a free database is connected. The Google Sheet stays the master. Search shows three tiles and hides the full list. Promotions stay out of the ranking. Only a signed-in person can change what one point is worth.
- Official next tasks in STATUS.md are still the Sheet problems, then PostHog.

## What changed in this session

- The top bar has **Home** on every page, plus **Sign up or log in**. After sign-in it becomes **Your wallet** and **Log out**. An admin also sees **Admin**.
- **Add your cards** (the panel, the small link, and the empty wallet tile) opens the sign-up page when nobody is signed in. After sign-in it opens the wallet page.
- `/login` is one page with Sign up and Log in. Password must be at least 8 characters. A wrong password says it does not match an account on this device.
- `/wallet` lists the signed-in person's cards. On a points card, type the number and click **Save**. The saved number stays on that card. Cards that share a points programme share one balance. Cashback cards have no balance to enter. That balance does not change the ranking.
- Search shows three tiles only: best overall, best free, and best in the wallet. The same card can appear more than once. There is no "See every card" list. On a points tile, a signed-in person can type a new pence value and click **Save**. Guests see that box locked. **Reset to default** puts the Sheet value back. The new value changes the ranking for that person only.
- `/admin` is closed unless the signed-in account is an admin. It shows usage counts from this browser only, bar charts of how many accounts have 0, 1, 2, 3, 4, 5, or 6 or more cards, and which points types have a saved balance above zero. The card list can disable, archive, restore, edit, and add cards on this computer. The editor can change the picture, including an upload, and the earning rules. A rate with no source link or no checked date stays unknown. The Google Sheet is unchanged.

## Rules to keep

- The shop search stays the main action. Saving cards is the second action.
- Never invent a rate, fee, benefit, testimonial, or user count. Missing values stay unknown, and a card with unknowns does not rank above a card with known values.
- Yearly and monthly fees are shown. They are not taken off the pounds for this purchase.
- Insurance and similar perks are labels. They are never turned into a score.
- No card numbers, no bank login, no affiliate links.
- Do not pretend this sign-up works on another phone. Say it stays on this device.
- The Google Sheet stays the master copy. Do not hand-edit the JSON files in `/data`.
- Colours stay bright blue on a pale blue-grey page. Do not bring back the peach palette.
- The logo is two fanned cards inside a blue rounded square.

## How to check

1. Open http://localhost:3000.
2. Click **Home** in the top bar from the wallet or the sign-up page. You should return to the shop search.
3. Sign up, open **Your wallet**, and add a points card such as a British Airways card.
4. Add a card that earns points, such as a British Airways card. On that card, type a number and click **Save**. The card should say **You have 1,000 Avios** (or the number you saved). A cashback card does not show it. The same line also appears on that card in the shop search.
5. Open http://localhost:3000/admin while signed in. A normal account sees a closed page. Click **Make this account an admin on this computer**.
6. You should see usage counts from this browser, two bar charts (cards in each wallet, and points balances), and the card list.
7. Click **Add card**. Type a name, click **Upload a picture** and choose an image, then **Add a rule**. Type 2, choose **Percent cashback**, leave the source blank, and you should see that the rate will show as unknown. Add a source link that starts with https and a checked date, then click **Save on this computer**.
8. Find that card, click **Disable**, then **Archive**. Click **Show archived**, then **Restore**. Open it again and click **Delete this added card**. Your own wallet cards should still be there.
9. On a card that already comes from the Sheet, **Edit** and **Use the Sheet copy again** puts the Sheet version back on this computer. The Google Sheet itself does not change.
10. On the home page, search for Tesco. You should see three tiles and no "See every card" list. On the wallet tile, if it earns points, the pence box is editable while you are signed in. Change it, click **Save**, and the pounds on that tile should change. Click **Reset to default** afterwards so the Sheet value is used again.

## Immediate next step

A founder checks this on http://localhost:3000 using the steps above. If it looks right, save and push the branch, then open a pull request. The live site will not change until that is merged.

Whole-site analytics still need PostHog. Until then the admin page must not pretend to count other people's visits.

After that, return to `STATUS.md`: fix the Sheet problems that block correct recommendations, then set up PostHog.
