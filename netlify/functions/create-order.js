// Creates a Razorpay order for the app-access unlock.
//
// Calls Razorpay's REST API directly with fetch + Basic auth (key_id:key_secret)
// instead of the `razorpay` npm package, so this function has zero dependencies
// to bundle. RAZORPAY_KEY_SECRET lives only in this process's environment
// (Netlify env vars) — it must never reach the browser, since anyone could
// then read it from view-source and mint their own "valid" payments.
//
// The price is fixed here, not taken from the request body — if the browser
// could set the amount, someone could tamper the request to pay ₹1 for the
// unlock. Keep PRICE_PAISE in sync with APP_PRICE_PAISE in
// ar_rakhi_premium.html.
const COUPONS = require('./coupons');

const PRICE_PAISE = 49900; // ₹499 launch price.

// Kept in sync with the same regex in ar_rakhi_premium.html and
// check-phone.js — see the comment on normalizePhone() there.
function normalizePhone(raw) {
  return String(raw || '').replace(/\D/g, '').slice(-10);
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'method not allowed' }) };
  }

  const KEY_ID = process.env.RAZORPAY_KEY_ID;
  const KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;
  if (!KEY_ID || !KEY_SECRET) {
    console.error('Missing RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET Netlify env vars');
    return { statusCode: 500, body: JSON.stringify({ error: 'payment server misconfigured' }) };
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    body = {};
  }

  let amount = PRICE_PAISE;
  let couponCode = null;
  let influencerLabel = '';
  const rawCoupon = (body.coupon || '').trim();
  if (rawCoupon) {
    const code = rawCoupon.toUpperCase();
    const entry = COUPONS[code];
    if (!entry) {
      return { statusCode: 400, body: JSON.stringify({ error: 'invalid coupon code' }) };
    }
    couponCode = code;
    influencerLabel = entry.label || '';
    amount = Math.round(PRICE_PAISE * (1 - entry.percentOff / 100));
  }

  const auth = Buffer.from(`${KEY_ID}:${KEY_SECRET}`).toString('base64');
  const name = String(body.name || '').trim().slice(0, 80);
  const phone = normalizePhone(body.phone);

  try {
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount,
        currency: 'INR',
        receipt: `access_${Date.now()}`.slice(0, 40), // Razorpay caps receipt length
        // Visible in the Razorpay dashboard per-order (coupon/influencer),
        // and — for name/phone — Razorpay copies these onto the resulting
        // payment too, which is what lets razorpay-webhook.js record who
        // paid with no dependency on the browser still being open. See
        // that file for the other half of this.
        notes: {
          ...(couponCode ? { coupon: couponCode, influencer: influencerLabel } : {}),
          ...(name ? { name } : {}),
          ...(phone ? { phone } : {})
        }
      })
    });

    if (!res.ok) {
      const detail = await res.text();
      console.error('create-order failed:', res.status, detail);
      const statusCode = res.status === 401 ? 401 : 502;
      const error = statusCode === 401
        ? 'Razorpay rejected these credentials — check RAZORPAY_KEY_ID/SECRET'
        : 'could not create order';
      return { statusCode, body: JSON.stringify({ error }) };
    }

    const order = await res.json();
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        order_id: order.id,
        amount: order.amount,
        currency: order.currency,
        coupon_applied: couponCode
      })
    };
  } catch (err) {
    console.error('create-order threw:', err);
    return { statusCode: 500, body: JSON.stringify({ error: 'could not create order' }) };
  }
};
