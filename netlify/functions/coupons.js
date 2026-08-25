// Influencer / promo codes for the app-access unlock.
//
// Add one entry per influencer here and push — no other code changes
// needed. `percentOff` applies to PRICE_PAISE in create-order.js (currently
// ₹499). `label` shows up in the Razorpay order's `notes.influencer` field,
// so you can filter/export sales by influencer from the Razorpay dashboard
// without a database.
//
// Codes are matched case-insensitively (create-order.js upper-cases before
// lookup) — write them in caps here for readability, but "priya10" typed by
// a user still matches "PRIYA10".
//
// IG01–IG30 below are 30 ready-to-hand-out tracking codes for Instagram
// creators/posts — give a different one to each creator (or use one per
// post/story you personally run) and every payment's Razorpay order will
// carry notes.coupon = "IG07" (etc.), so Raksha Bandhan sales are
// attributable per-code straight from the Razorpay dashboard, no separate
// analytics needed. Rename a KEY (e.g. IG01 -> PRIYA_IG) once you know which
// real handle it's going to — the code a customer types is whatever the key
// is, so renaming the key changes what they'd type, not just the label.
module.exports = {
  WELCOME10: { percentOff: 10, label: 'Launch code — 10% off' },

  IG01: { percentOff: 15, label: 'Instagram — IG01' },
  IG02: { percentOff: 15, label: 'Instagram — IG02' },
  IG03: { percentOff: 15, label: 'Instagram — IG03' },
  IG04: { percentOff: 15, label: 'Instagram — IG04' },
  IG05: { percentOff: 15, label: 'Instagram — IG05' },
  IG06: { percentOff: 15, label: 'Instagram — IG06' },
  IG07: { percentOff: 15, label: 'Instagram — IG07' },
  IG08: { percentOff: 15, label: 'Instagram — IG08' },
  IG09: { percentOff: 15, label: 'Instagram — IG09' },
  IG10: { percentOff: 15, label: 'Instagram — IG10' },
  IG11: { percentOff: 15, label: 'Instagram — IG11' },
  IG12: { percentOff: 15, label: 'Instagram — IG12' },
  IG13: { percentOff: 15, label: 'Instagram — IG13' },
  IG14: { percentOff: 15, label: 'Instagram — IG14' },
  IG15: { percentOff: 15, label: 'Instagram — IG15' },
  IG16: { percentOff: 15, label: 'Instagram — IG16' },
  IG17: { percentOff: 15, label: 'Instagram — IG17' },
  IG18: { percentOff: 15, label: 'Instagram — IG18' },
  IG19: { percentOff: 15, label: 'Instagram — IG19' },
  IG20: { percentOff: 15, label: 'Instagram — IG20' },
  IG21: { percentOff: 15, label: 'Instagram — IG21' },
  IG22: { percentOff: 15, label: 'Instagram — IG22' },
  IG23: { percentOff: 15, label: 'Instagram — IG23' },
  IG24: { percentOff: 15, label: 'Instagram — IG24' },
  IG25: { percentOff: 15, label: 'Instagram — IG25' },
  IG26: { percentOff: 15, label: 'Instagram — IG26' },
  IG27: { percentOff: 15, label: 'Instagram — IG27' },
  IG28: { percentOff: 15, label: 'Instagram — IG28' },
  IG29: { percentOff: 15, label: 'Instagram — IG29' },
  IG30: { percentOff: 15, label: 'Instagram — IG30' }
};
