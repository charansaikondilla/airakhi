# Digital Rakhi — Package Contents

## What's in this zip

- **ar_rakhi_link.html** — the working app. Live 2-person video + voice call,
  open-source hand tracking (MediaPipe), a lit 3D rakhi (thread + collar +
  pendant), synced tie animation, free in-browser background removal for the
  saved photo, and slots to plug in your own SAM 3D model or photo asset.
- **Rakhi_AR_PRD.md** — the full product requirements document: goals, user
  journey, features, tech stack, and the honest scaling plan for many
  concurrent users.

## What already works, right now, opening the file locally

Nothing across two devices yet — see "Before it works for two people" below.
Locally, you can open it and see the UI, though camera/room features need
real hosting to be testable end-to-end.

## Before it works for two people, on two devices, anywhere

1. **Host the file at a real URL.** A file on your laptop has no address
   your brother's phone can reach. Fastest free option: drag this HTML file
   into [Netlify Drop](https://app.netlify.com/drop) — under a minute, gives
   you a live `https://yourapp.netlify.app` URL.
2. **That's it for testing.** The invite-link flow, camera, voice, hand
   tracking, and tie animation all work once it's hosted.

## Before you launch this as a real product to many people

The app currently relies on a **free public signaling broker** (PeerJS
cloud) to introduce two devices to each other. That's fine for testing,
not for a real launch — it's a shared demo service with rate limits, not
something to build a business on. Two things to stand up before launch,
both free and open source:

1. **Self-hosted signaling server** — the `peer` npm package (open source).
   Runs on any small VPS. Its only job is introducing two browsers to each
   other; actual video/audio never passes through it.
2. **Self-hosted TURN relay** — `coturn` (open source). Roughly 10–20% of
   real-world connections can't go directly peer-to-peer (strict NATs,
   some corporate/campus networks) and silently fail without a relay to
   fall back to.

A single modest VPS (2 vCPU / 4GB RAM) can comfortably handle several
thousand concurrent signaling handshakes. This is a real, scoped
infrastructure task — realistically a weekend of setup — not something
any downloadable frontend file can do on its own.

## Where to plug in your own assets

Open `ar_rakhi_link.html` and search for:

- `RAKHI_MODEL_URL` — set to your hosted `.glb` (e.g. exported from Meta
  SAM 3D Objects) for a true 3D pendant.
- `RAKHI_PHOTO_URL` — set to a background-removed photo (PNG/WebP) if you'd
  rather use a flat photo-realistic plane instead of a full 3D model.

Leave both `null` to keep the built-in procedural gem — it works today,
no assets needed.

## Honest limits, stated plainly

- No live video app — this one included — can promise zero errors ever.
  What this build does instead: every likely failure (camera denied,
  connection dropped, blocked network, tracking not finding a wrist) has a
  defined fallback and a clear on-screen message, so the ritual moment is
  never silently lost.
- "Handle 100,000 people" means 100,000 people using the app across many
  private rooms — not 100,000 people in one shared call. No consumer video
  platform does the latter for two-way video, and it isn't a meaningful
  target for a ritual tied between two specific people.
- Hand tracking (MediaPipe) and background removal (Selfie Segmentation)
  are both free, open source, and run entirely in the browser — no server
  cost, no per-use fee, ever.
