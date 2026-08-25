# Payment backend — Razorpay app-access unlock (Netlify Functions)

Five Netlify Functions power the ₹499 full-app-access unlock in `ar_rakhi_premium.html`:
`create-order.js`, `verify-payment.js`, `check-phone.js`, `list-unlocks.js`, and
`razorpay-webhook.js`. Every rakhi style is free to pick — what's paid, once per browser, is
entering the ritual at all (Try it on myself / Create a room). Joining someone else's room via
an invite link is always free; the host already paid for that room. They deploy automatically
with the rest of the site — `netlify.toml` points Netlify at this folder
(`functions = "netlify/functions"`), so pushing to `main` ships both the frontend and these
functions together, no separate host to manage.

## Why this can't be plain frontend JS

Both order creation and signature verification need `RAZORPAY_KEY_SECRET`. That value can
never ship inside browser-loaded JS — anyone could read it from view-source and forge their
own "valid" payment confirmations. It has to live only where these functions run: as a
Netlify environment variable, never in the repo.

Each function calls the Razorpay REST API directly with `fetch` (no `razorpay` npm package),
so there's nothing to `npm install` — zero dependencies to bundle.

## Set the environment variables (required before this works at all)

Netlify dashboard → Site configuration → Environment variables:

| Name | Value |
|---|---|
| `RAZORPAY_KEY_ID` | from Razorpay Dashboard → Settings → API Keys (`rzp_test_...` while testing, `rzp_live_...` once KYC clears) |
| `RAZORPAY_KEY_SECRET` | same page — **never** commit this, never put it in frontend code |
| `ADMIN_SECRET` | any long random string you make up yourself (e.g. `openssl rand -hex 32`) — only needed for `list-unlocks.js` below |
| `RAZORPAY_WEBHOOK_SECRET` | any long random string you make up yourself — paste the *same* value into the "Secret" field when you create the webhook below. This is a **different** secret from `RAZORPAY_KEY_SECRET`; don't reuse it. |

Redeploy (or trigger a new deploy) after adding/changing these — functions only pick up env
vars on a fresh deploy.

Netlify Blobs (used by `check-phone.js` / `verify-payment.js` / `list-unlocks.js` below)
needs no setup of its own — it's provisioned automatically for every Netlify site, no
database to stand up, no extra env vars beyond what's already listed above.

Also update `RAZORPAY_KEY_ID` in `ar_rakhi_premium.html` (search for `RAZORPAY_KEY_ID`) —
that constant is the public key id, safe in the browser, but it must match whichever
`RAZORPAY_KEY_ID` you set above (test vs. live) or checkout will fail.

## Test it locally

```bash
cp .env.example .env   # once — then fill in real test values
npm install -g netlify-cli   # once
netlify dev
```

`netlify dev` serves the built site *and* runs these functions locally at
`/.netlify/functions/*` on the same origin — no separate server process, no CORS setup.
It reads `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET`/`ADMIN_SECRET` from the `.env` file in the
repo root if present (gitignored — see `.env.example` for the template) or from
`netlify env:set` / the linked site's env vars.

Use Razorpay's [test card `4111 1111 1111 1111`](https://razorpay.com/docs/payments/payments/test-card-upi-details/),
any future expiry, any CVV, to complete a test payment end-to-end without moving real
money — `rzp_test_...` keys never touch real cards or bank accounts.

## Influencer / coupon codes

`coupons.js` is the whole system — a plain object, no database. Add one entry per
influencer:

```js
module.exports = {
  WELCOME10: { percentOff: 10, label: 'Launch code — 10% off' },
  PRIYA20:   { percentOff: 20, label: 'Priya — Instagram' }
};
```

`create-order.js` looks up whatever code the browser sends (case-insensitively), rejects
unknown codes with a `400` before Razorpay is ever involved, and applies `percentOff` to
`PRICE_PAISE`. The code and influencer label are written into the Razorpay order's `notes`
field, so **sales per influencer are tracked in the Razorpay dashboard** (Orders → filter/
search by note) — no separate tracking system needed. Push a new code, it's live on the next
deploy; no redeploy-breaking changes required to add or remove one.

## "Already paid" phone recognition

The paywall says *"Already unlocked before? Enter the same phone number — it's free, no
payment needed."* Three functions make that true, using [Netlify
Blobs](https://docs.netlify.com/blobs/overview/) (a key-value store built into every Netlify
site — no separate database to run) as the one place a paid phone number is remembered:

1. **`verify-payment.js`** — once a payment's Razorpay signature checks out, it writes one
   record to the `access-unlocks` Blobs store, keyed by the 10-digit phone number:
   `{ name, phone, paymentId, orderId, paidAt }`. This is best-effort — if the write fails,
   the payment is still reported as successful to the person who just paid (they simply
   won't be auto-recognized on a future device, same as before this existed).
2. **`check-phone.js`** — called first, before Razorpay ever loads, whenever someone submits
   the paywall form. Looks up the phone number they typed; if found, the app unlocks with no
   payment. If not found (or the lookup itself fails), it falls through to a normal payment —
   a Blobs hiccup can never trap someone unable to pay.
3. **`list-unlocks.js`** — an admin-only endpoint to see the resulting sample data (who has
   unlocked, when, which payment). Requires the `ADMIN_SECRET` env var above; without it the
   endpoint refuses to run at all rather than defaulting open.

   ```bash
   curl -H "x-admin-secret: YOUR_ADMIN_SECRET" \
        https://YOUR-SITE.netlify.app/.netlify/functions/list-unlocks
   ```

   ```json
   {
     "count": 2,
     "records": [
       { "name": "Priya", "phone": "9876543210", "paymentId": "pay_ABC123",
         "orderId": "order_XYZ789", "paidAt": "2026-08-22T05:41:09.000Z" },
       { "name": "Rahul", "phone": "9123456780", "paymentId": "pay_DEF456",
         "orderId": "order_UVW321", "paidAt": "2026-08-20T12:03:44.000Z" }
     ]
   }
   ```

**What this is and isn't.** It's a genuine "did this number pay before" check, backed by a
real payment record, not just a client-side flag — that part is new and solid. It is **not**
phone-ownership verification: there's no OTP/SMS step, so whoever types in a phone number
that already paid gets in free with it, whether or not it's theirs. `check-phone.js`
deliberately never returns the stored name for this reason — a matching number unlocks the
app, nothing more. Real phone verification would need an SMS provider (Twilio, MSG91, etc.)
wired into a one-time-code flow; treat that as a separate feature if it's ever needed, not a
gap in this one.

## Webhook — the server-to-server backstop

`verify-payment.js` records a paid phone number the moment the *browser* confirms the
payment. But if someone pays and then closes the tab, loses signal, or that one request just
never lands — see the "Payment succeeded but the server could not be reached…" message in
`ar_rakhi_premium.html` — that browser-driven call never happens, and the phone number never
gets remembered even though the money genuinely moved. `razorpay-webhook.js` closes that gap:
Razorpay calls it directly, server to server, independent of the customer's browser.

Set it up at **Razorpay Dashboard → Settings → Webhooks → Add New Webhook**:

| Field | What to put |
|---|---|
| Webhook URL | `https://YOUR-LIVE-DOMAIN/.netlify/functions/razorpay-webhook` |
| Secret | Any string you make up — then set the same value as `RAZORPAY_WEBHOOK_SECRET` above |
| Alert Email | Your own email, so a run of failed deliveries actually reaches you |
| Active Events | **`payment.captured`** only |

Why only `payment.captured`, out of the long list Razorpay offers: that's the one event that
means "money actually landed" for a one-time Standard Checkout payment, which is the only
thing this app does. Everything else in the picker — `subscription.*`, `invoice.*`,
`settlement.*`, `fund_account.*`, `engage.*`, `payment_link.*`, the `payment.dispute.*` and
`payment.downtime.*` groups — belongs to Razorpay products this app doesn't use (subscriptions,
invoicing, Payment Links, Engage rewards) or to events this app has no handler for (disputes,
downtime). Selecting them wouldn't break anything — this endpoint acknowledges and ignores any
event it doesn't recognize — but they'd just be notifications with nowhere to go. If disputes
ever matter to you operationally, that's a reason to handle `payment.dispute.created`
specifically later, not to select it now with nothing reading it.

How it stays correct:
- Every delivery's `x-razorpay-signature` header is verified against the raw body with
  `RAZORPAY_WEBHOOK_SECRET`, the same HMAC approach `verify-payment.js` uses — an unsigned or
  mis-signed request is rejected before its payload is even parsed.
- `create-order.js` now writes `name`/`phone` into the order's `notes`, which Razorpay carries
  through onto the resulting payment — that's what lets this webhook, receiving only a
  `payment.captured` event, still know who to record.
- A storage failure here returns `500`, not `200` — unlike `verify-payment.js`'s best-effort
  write (where the payment is already confirmed to the customer either way), Razorpay retries
  a failed webhook delivery, which is exactly what should happen if Blobs is briefly down.

## Going live

1. Confirm `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` are set as **live** keys
   (`rzp_live_...`) in Netlify's environment variables once Razorpay KYC has cleared.
2. Update `RAZORPAY_KEY_ID` in `ar_rakhi_premium.html` to match.
3. Set up the webhook above, with a live-mode `RAZORPAY_WEBHOOK_SECRET`.
4. Push to `main` — Netlify's Git-connected deploy rebuilds the site and redeploys all five
   functions automatically.
5. Do one real ₹499 transaction end-to-end and refund it, to confirm live mode actually
   works before real users hit it. Check the webhook delivered successfully too — Razorpay's
   dashboard shows recent deliveries and their response codes right on the webhook's page.

## What this does and doesn't protect against

- **Does:** stop someone from faking a successful payment. `verify-payment` recomputes the
  Razorpay signature with the secret key and rejects anything that doesn't match — a forged
  `razorpay_payment_id`/`razorpay_signature` pair fails cleanly (`400`, not unlocked). The
  order amount (₹499, or the discounted amount for a valid coupon) is also computed
  server-side inside `create-order.js`, never taken from the request body, so the browser
  can't tamper the price down.
- **Doesn't:** this site has no login system. On one device, "unlocked" is a `localStorage`
  flag someone with devtools open could set by hand without paying. Across devices, the phone
  lookup above only checks "did this number pay before," not "does this person own this
  number" — there's no OTP step. Closing either gap needs real accounts and, for the phone
  case, SMS-based verification — bigger features than a seasonal ₹499 unlock needs.
