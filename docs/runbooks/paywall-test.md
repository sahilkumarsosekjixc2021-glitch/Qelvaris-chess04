# Paywall test: do this in PayPal SANDBOX before real money

Goal: prove that (1) a free user sees the locks, (2) paying unlocks within seconds, (3) cancelling locks again only after the paid period, (4) nothing breaks when PayPal or the network is down.
Never test with real money first. A user who pays and does not get Pro is the worst complaint you can get.

## 0. Before you start (once)
1. Make a PayPal developer account at developer.paypal.com, open "Apps & Credentials", switch to **Sandbox**.
2. Create a sandbox app. Copy its Client ID. (Secrets go only into Vercel, never into chat.)
3. Under "Sandbox accounts" you get a fake Business (seller) and a fake Personal (buyer) account. Note the buyer's email and password (shown there).
4. Create the subscription Plan in the sandbox (USD, monthly). Copy its Plan ID (starts with `P-`).
5. The server-side variable names for the secret and the webhook are listed in `docs/runbooks/paypal-setup.md`. Fill all of them in Vercel > Project > Settings > Environment Variables, using the SANDBOX values. Add the two browser ones too: `VITE_PAYPAL_CLIENT_ID` and `VITE_PAYPAL_PLAN_ID`.
6. In the PayPal sandbox app add the webhook URL `https://<your-vercel-domain>/api/paypal/webhook` and copy its Webhook ID into Vercel as the runbook says.
7. Redeploy in Vercel (Deployments > the three dots > Redeploy). Open `/api/health`: it should now say payments are configured, not "not-configured".

## 1. Free account (use a fresh signup, never your own account)
Tick each box. Every locked thing must show a small **Pro** tag and open one calm upgrade card when tapped.
- [ ] Review: open game 1 and game 2 (fine). Open game 3: "Today's free reviews are used", the picker still reopens game 1 and 2.
- [ ] Review > Explore tab: Pro tag, tap shows the card.
- [ ] Explore depth buttons 10 and 14: Pro tag. Quick (8) works.
- [ ] Leak Lab: only the 3 costliest leaks open; the others show Pro.
- [ ] Blind spots: only 3 leak chips open.
- [ ] Puzzles: 5 puzzles, then "Today's free puzzles are done". Weak themes, Review queue, Rush show Pro.
- [ ] DNA: 90 days and All time show Pro; 30 days works.
- [ ] Openings > Repertoire: 4th save shows the card; removing one is always allowed.
- [ ] Middlegame Lab: lessons 1 to 5 open, lesson 6 onward show Pro.
- [ ] Practice arena: 5 new games per day, AI Strong and Maximum show Pro.
- [ ] Settings > analysis depth: only 8 is free. Automatic backup: Pro tag. Manual backup works.
- [ ] No upgrade card appears by itself when a page opens.

## 2. Buy
1. Settings > Billing: start the subscription. Log in to PayPal with the sandbox **buyer** account and approve.
2. You are sent back. Within about 10 seconds every Pro tag must disappear (reload once if not).
3. Run the "free" list again: nothing is locked.
4. Check in Supabase (Table editor > `subscriptions`): one row for your user, `status` active, a `current_period_end` in the future.
5. Press the buy button again: it must refuse a second subscription.

## 3. Two devices
Log in on a second browser, reload: it is Pro there too. Cancel on one, reload the other.

## 4. Cancel
1. Settings > Billing > cancel.
2. Pro must stay on until the paid period ends (that is what the user paid for).
3. To see the end without waiting: in Supabase set that row's `current_period_end` to a past time, reload: locks are back.
4. Data (games, streak, QC, repertoire above 3, saved leaks) must still be there, only locked in the UI.

## 5. When things go wrong
- [ ] Turn off Wi-Fi after login: pages still open, the last known plan is used.
- [ ] Logout and login as another (free) user in the same browser: locks match that user, not the previous one.
- [ ] Pay, then close the PayPal tab before returning: after a minute, reload. The webhook must still unlock you. If not, check Vercel > Logs for `/api/paypal/webhook` and the Webhook ID.
- [ ] Remove `VITE_PAYPAL_*` and redeploy: the site is fully open again and the Billing card is hidden.

## 6. Go live (only when every box above is ticked)
1. In PayPal switch to **Live**: new app, new Plan, new webhook. Put the LIVE values into Vercel (replace the sandbox ones), redeploy.
2. Buy it yourself once with a real card, then cancel and ask PayPal for the refund. Check that your Pro turned on and off.
3. Only then show the link to users.
Keep the 7-day refund promise (see paywall-plan.md).
