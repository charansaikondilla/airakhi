# Payment server — Razorpay premium unlock

Standalone Node/Express API for the ₹99 premium-design unlock (Spidey/Tiger/Panda) in
`ar_rakhi_premium.html`. Two endpoints: `POST /api/create-order`, `POST /api/verify-payment`.

## Why this has to be a separate server

Razorpay order creation and signature verification both need `RAZORPAY_KEY_SECRET`. That value
can never be shipped to the browser — if it were in the HTML/JS, anyone could read it from
view-source and forge their own "paid" confirmations. It has to live somewhere only you control:
this process, reading it from an environment variable.

**GitHub Pages cannot run this file, or any backend code.** It is a static file host — it serves
HTML/CSS/JS/images exactly as committed and nothing else, with no exception for a "just this one
script" case. This isn't a missing setting; it's what GitHub Pages *is*. The frontend
(`ar_rakhi_premium.html`) stays on GitHub Pages; this server has to run somewhere that executes
Node — anywhere, as long as it's not GitHub Pages.

## Test it locally right now

```bash
cd server
npm install
cp .env.example .env   # already done for you — server/.env has your real test keys
npm start
```

You should see `Razorpay payment server listening on http://localhost:4242`.

Then open the site itself (from the project root, `python server.py` or any static file server —
**not** `file://`, camera/mic permissions require `http(s)://`) and click a locked design
(Spidey/Tiger/Panda). The paywall calls `http://localhost:4242` by default
(`PAYMENT_API_BASE` near the top of the payment code in `ar_rakhi_premium.html`).

Use Razorpay's [test card `4111 1111 1111 1111`](https://razorpay.com/docs/payments/payments/test-card-upi-details/),
any future expiry, any CVV, to complete a test payment end-to-end without moving real money — these
are `rzp_test_…` keys, so nothing here touches real cards or bank accounts.

## Going live

1. Deploy this `server/` folder to anything that runs Node — Render, Railway, Fly.io, a small
   VPS (you already have DigitalOcean notes in `PLAN.md` for the signaling server; this can live
   on the same box). Set `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` as environment variables on
   that host — never commit `server/.env`.
2. In `ar_rakhi_premium.html`, change `PAYMENT_API_BASE` from `http://localhost:4242` to that
   deployed URL.
3. Swap the test keys (`rzp_test_…`) for live keys (`rzp_live_…`) from your Razorpay dashboard,
   in both `server/.env` on the deployed host and `RAZORPAY_KEY_ID` in the HTML.
4. Redeploy the frontend (push to `main` — the existing GitHub Actions workflow handles the rest).

## What this does and doesn't protect against

- **Does:** stop someone from faking a successful payment. `verify-payment` recomputes the
  Razorpay signature with the secret key and rejects anything that doesn't match — a forged
  `razorpay_payment_id`/`razorpay_signature` pair fails cleanly (`400`, not unlocked).
- **Doesn't:** this site has no login system, so "unlocked" is stored in the browser's
  `localStorage`, not tied to an account. It's per-device, and someone with devtools open could
  set that flag by hand without paying. Making that impossible needs real accounts and a
  server-checked session on every load — a bigger feature than a seasonal ₹99 unlock needs. This
  is the same tradeoff most small paid-unlock features on static sites make.
