// Tracks free "Try it on myself" attempts per IP address — 2 free tries,
// then the same ₹499 paywall already used for room-hosting (see
// requestEntry() in ar_rakhi_premium.html, which calls this before
// starting solo unless the visitor has already unlocked the app).
//
// Same honesty limit as the rest of this payment backend (see the APP
// ACCESS UNLOCK comment in ar_rakhi_premium.html): an IP is a rough proxy
// for "one visitor," not a real identity. Many phones on the same mobile
// carrier can share one public IP (common with carrier-grade NAT), and
// switching wifi/VPN hands someone a fresh one. That's an accepted
// tradeoff for a small seasonal free-tier limit, not a security boundary —
// the same spirit as the phone-based "have you paid before" check next to
// this file, which has the identical limitation.
//
// IPs are hashed, never stored raw — there's no reason this store needs to
// double as a log of who visited from where.
//
// The read-modify-write below isn't atomic: two requests from the same IP
// arriving within milliseconds of each other (a double-click, two tabs)
// could both read the same starting count and undercount by one. Real
// visits are naturally spaced by camera-permission prompts and page
// transitions, so this never shows up in practice — and same as
// check-phone.js/verify-payment.js right next to this file, it's an
// accepted best-effort limit, not a security boundary.
const crypto = require('crypto');
const { connectLambda, getStore } = require('@netlify/blobs');

const FREE_TRIES = 2;

function clientIp(event) {
  // Netlify sets this on every request; x-forwarded-for is the fallback
  // for local `netlify dev`, where that header is missing.
  const direct = event.headers['x-nf-client-connection-ip'];
  if (direct) return direct;
  const fwd = event.headers['x-forwarded-for'];
  if (fwd) return fwd.split(',')[0].trim();
  return 'unknown';
}

function ipKey(ip) {
  return crypto.createHash('sha256').update(ip).digest('hex');
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ allowed: false, error: 'method not allowed' }) };
  }

  const key = ipKey(clientIp(event));

  try {
    connectLambda(event); // required for Blobs' auto-config in classic (non-v2) function handlers
    // Deliberately the default ('eventual') consistency, not 'strong' —
    // 'strong' throws in this runtime (classic lambda-compat functions
    // aren't configured with the uncachedEdgeURL it needs), and a thrown
    // error here would fall into the catch below and fail EVERY request
    // open, which defeats the limit entirely. Eventual consistency can
    // drift up to 60 seconds, so two tries seconds apart from the same IP
    // could occasionally both read the same starting count — same
    // "best-effort, not DRM" tradeoff as check-phone.js/verify-payment.js
    // next to this file, just with a shorter, same-session window instead
    // of their across-visits one.
    const store = getStore('solo-tries');
    const record = (await store.get(key, { type: 'json' })) || { count: 0 };

    if (record.count >= FREE_TRIES) {
      return { statusCode: 200, body: JSON.stringify({ allowed: false, remaining: 0 }) };
    }

    record.count += 1;
    record.lastAt = new Date().toISOString();
    await store.setJSON(key, record);

    return {
      statusCode: 200,
      body: JSON.stringify({ allowed: true, remaining: FREE_TRIES - record.count })
    };
  } catch (err) {
    // A Blobs hiccup must never block a legitimate free try — fail open,
    // same philosophy as check-phone.js's own failure path. The matching
    // fail-open handling lives in requestEntry() in ar_rakhi_premium.html.
    console.error('solo-try check failed (failing open):', err);
    return { statusCode: 200, body: JSON.stringify({ allowed: true, remaining: null, degraded: true }) };
  }
};
