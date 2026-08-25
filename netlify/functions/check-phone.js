// "Have you paid before?" lookup — the server half of the phone-recognition
// promise on the paywall ("Already unlocked before? Enter the same phone
// number — it's free"). verify-payment.js writes a record here the moment a
// payment's signature checks out; this function just reads it back.
//
// What this is NOT: OTP/SMS verification of phone ownership. Anyone who
// knows a phone number that has already paid gets in free with it — the
// same honesty limit the APP ACCESS UNLOCK comment in ar_rakhi_premium.html
// already documents for localStorage. Real phone verification needs an SMS
// provider (Twilio/MSG91/etc.) and is a bigger feature than a ₹499 seasonal
// unlock needs. This only saves a *legitimate* returning payer from paying
// twice on a new device — it is not an access-control mechanism.
const { connectLambda, getStore } = require('@netlify/blobs');

function normalizePhone(raw) {
  return String(raw || '').replace(/\D/g, '').slice(-10);
}
function isValidPhone(digits10) {
  return /^[6-9]\d{9}$/.test(digits10);
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ unlocked: false, error: 'method not allowed' }) };
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, body: JSON.stringify({ unlocked: false, error: 'bad json' }) };
  }

  const phone = normalizePhone(body.phone);
  if (!isValidPhone(phone)) {
    return { statusCode: 400, body: JSON.stringify({ unlocked: false, error: 'invalid phone' }) };
  }

  try {
    connectLambda(event); // required for Blobs' auto-config in classic (non-v2) function handlers
    const store = getStore('access-unlocks');
    const record = await store.get(phone, { type: 'json' });
    // Deliberately not echoing back the stored name here — the frontend
    // doesn't need it, and there's no reason to hand a name to whoever
    // happens to type in a matching phone number.
    return { statusCode: 200, body: JSON.stringify({ unlocked: !!record }) };
  } catch (err) {
    // A lookup failure must read as "not recognized yet", never as a hard
    // error — ar_rakhi_premium.html's handlePaywallContinue() already falls
    // through to a normal payment on anything that isn't `unlocked: true`,
    // so this keeps that path working even if Blobs is briefly unavailable.
    console.error('check-phone failed:', err);
    return { statusCode: 500, body: JSON.stringify({ unlocked: false, error: 'lookup failed' }) };
  }
};
