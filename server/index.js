// Standalone Razorpay payment API for the premium rakhi-design unlock.
//
// Why this has to exist as a separate server at all: order creation and
// signature verification both require RAZORPAY_KEY_SECRET, and a secret
// that ships inside browser-loaded JS isn't a secret — anyone could read it
// from view-source and mint their own "valid" payment confirmations. This
// process is the only place that value is ever allowed to live.
//
// Run it locally with:
//   cd server && npm install && npm start
// then open ar_rakhi_premium.html (via server.py or any static server) and
// try the paywall — it talks to http://localhost:4242 by default.
//
// See README-PAYMENTS.md in this folder for what to do before this needs to
// serve real users (short version: deploy this folder somewhere that runs
// Node — Render, Railway, Fly.io, a small VPS — and point the frontend's
// PAYMENT_API_BASE at that URL. GitHub Pages itself cannot run this file).

require('dotenv').config();
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const Razorpay = require('razorpay');

const PORT = process.env.PORT || 4242;
const KEY_ID = process.env.RAZORPAY_KEY_ID;
const KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;

if (!KEY_ID || !KEY_SECRET) {
  console.error(
    'Missing RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET.\n' +
    'Copy server/.env.example to server/.env and fill in your Razorpay keys.'
  );
  process.exit(1);
}

const razorpay = new Razorpay({ key_id: KEY_ID, key_secret: KEY_SECRET });

const app = express();
// The frontend is served from a different origin (GitHub Pages, or a local
// static server) than this API, so cross-origin requests are the normal
// case here, not an exception to guard against.
app.use(cors());
app.use(express.json());

const MIN_AMOUNT_PAISE = 100; // Razorpay's own floor: ₹1

app.post('/api/create-order', async (req, res) => {
  const { amount, currency, receipt } = req.body || {};

  if (!Number.isInteger(amount) || amount < MIN_AMOUNT_PAISE) {
    return res.status(400).json({
      error: `amount must be an integer number of paise, at least ${MIN_AMOUNT_PAISE}`
    });
  }

  try {
    const order = await razorpay.orders.create({
      amount,
      currency: currency || 'INR',
      receipt: receipt || `receipt_${Date.now()}`
    });
    res.json({ order_id: order.id, amount: order.amount, currency: order.currency });
  } catch (err) {
    const statusCode = err && err.statusCode;
    console.error('create-order failed:', (err && err.error) || err);
    if (statusCode === 401) {
      return res.status(401).json({ error: 'Razorpay rejected these credentials — check RAZORPAY_KEY_ID/SECRET' });
    }
    res.status(500).json({ error: 'could not create order' });
  }
});

app.post('/api/verify-payment', (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ success: false, error: 'missing required fields' });
  }

  const expected = crypto
    .createHmac('sha256', KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  // Constant-time comparison — a plain === leaks timing information about
  // how many leading bytes matched, which is the textbook signature-check
  // mistake this specifically avoids.
  const expectedBuf = Buffer.from(expected, 'utf8');
  const givenBuf = Buffer.from(String(razorpay_signature), 'utf8');
  const valid = expectedBuf.length === givenBuf.length &&
    crypto.timingSafeEqual(expectedBuf, givenBuf);

  if (!valid) {
    return res.status(400).json({ success: false, error: 'signature mismatch' });
  }

  res.json({ success: true });
});

app.listen(PORT, () => {
  console.log(`Razorpay payment server listening on http://localhost:${PORT}`);
});
