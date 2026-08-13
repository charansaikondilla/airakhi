# Product Requirements Document
## Digital Rakhi — Live AR Tying Experience

**Version:** 1.0 (Draft)
**Date:** August 2026
**Status:** Pre-development / for review

---

## 1. Product overview

A web and mobile app that lets a sister and brother separated by distance perform a live, synchronized Raksha Bandhan rakhi-tying ritual using AR. One person creates a room and sends an invite link; both join a live video session; an AR rakhi renders and "ties" onto the receiving sibling's wrist in real time, with a synced celebration (confetti, sound, blessing text) firing on both screens at once.

**One-line pitch:** FaceTime meets Snapchat Lens, built for one specific, emotionally loaded ritual moment — and expandable to other festivals afterward.

---

## 2. Problem statement

Millions of Indian-origin families live outside India. Raksha Bandhan, Bhai Dooj, and similar sibling/family rituals are physical by tradition — a thread tied by hand. Video calling lets people *see* the moment but not *share* it; nothing today gives the ritual itself a live, synchronized, felt digital form. Existing "digital rakhi" attempts are mostly static e-cards or pre-recorded filters, not live shared moments.

---

## 3. Goals and success metrics

| Goal | Metric | Target (Year 1) |
|---|---|---|
| Prove the ritual moment works reliably | Successful tie completion rate (session reaches celebration screen) | ≥ 90% of started sessions |
| Reach NRI families before Raksha Bandhan | Rooms created in the 2-week festival window | 5,000+ |
| Retention beyond one festival | Users returning for a second ritual (Bhai Dooj, Diwali, etc.) | ≥ 15% of Year 1 users |
| Low-latency, real feel | Sync delay between "tie" trigger and both screens animating | < 500ms on standard broadband/4G |

---

## 4. Target users

**Primary persona — "The Sender"**
NRI woman, 25–45, tying a rakhi for a brother back in India. Comfortable with apps, values sentiment over technical polish, will forgive minor rough edges if the emotional moment lands. Time-pressured around the festival date.

**Secondary persona — "The Receiver"**
Brother or family member in India, may be less tech-forward, often joining from a phone on mobile data. Needs the joining experience to require near-zero technical effort — literally tap a link.

**Tertiary — "The Family Group"**
Multiple siblings/cousins joining one room together — matters for the multi-person room use case.

---

## 5. Core user journey (MVP)

1. Sender opens the app/site, taps **Create a Room**.
2. Camera and mic permission requested; sender sees herself live.
3. App generates a shareable invite link; sender copies and sends it via WhatsApp/SMS.
4. Receiver taps the link, grants camera permission, joins the same live room.
5. Both see each other live, low-latency video.
6. Sender taps **Tie Rakhi**. The AR rakhi renders and animates tying onto the wrist.
7. A synced celebration (confetti, chime, blessing text) plays on both screens simultaneously.
8. Optional: session auto-saves a short clip/screenshot for both to keep.

---

## 6. Functional requirements

### MVP (must-have)
- Room creation with unique shareable invite link
- Live 2-person video connection
- AR rakhi rendering via Camera Kit lens, hand-tracked
- Manual tap-to-place fallback if hand tracking fails to find a wrist
- Synced tie-trigger event visible on both screens within target latency
- Celebration sequence (confetti, sound, message)
- Graceful error states: camera denied, connection dropped, network blocked (each with a clear next step, never a silent failure)

### V1 (near-term)
- Multi-person rooms (whole family, not just a pair)
- Save/download a clip of the moment
- Multiple rakhi/thread visual designs to choose from
- Basic account system so returning users don't reconfigure each time

### V2 (growth)
- Expand ritual library: Bhai Dooj tilak, Diwali diya lighting, birthday candle blowing
- Self-hosted Jitsi infrastructure (removes dependency on free public relay)
- Paid TURN relay tier for guaranteed connection quality
- Gifting integration (send a physical rakhi + the digital session as a bundle)

### Explicitly out of scope for MVP
- Native iOS/Android apps (web-first to avoid app-store friction and review delays before the festival date)
- Payments/monetization flows
- More than one AR ritual type

---

## 7. Non-functional requirements

- **Latency:** sync event (tie trigger → both screens animate) under 500ms on standard connections.
- **Reliability:** no promise of zero errors — instead, every likely failure (camera denied, dropped connection, blocked network, tracking failure) has a defined fallback path and a clear message, so the ritual moment is never silently lost.
- **Cross-platform:** must work in mobile Safari and Chrome without an app install, since the receiving sibling should not need to install anything beyond tapping a link.
- **Privacy:** camera/mic streams are peer-relayed, not recorded or stored server-side by default; any save/clip feature is opt-in.
- **Accessibility:** manual tap-to-place wrist marking must always be available as a non-AI-dependent fallback.

---

## 8. Recommended tech stack

| Layer | Technology | Why |
|---|---|---|
| AR lens / hand tracking | **Snap Camera Kit + Lens Studio** | Free, actively maintained, built-in hand tracking, deploys to your own web/app via Camera Kit SDK — not locked inside Snapchat. Best current equivalent to "Snapchat-style AR." |
| Live video + sync | **Jitsi Meet (open source)** or a direct WebRTC connection for 1:1 sessions | Free, open source (Apache 2.0), proven multi-party relay (SFU), avoids the bandwidth blowup of peer-to-peer mesh at group scale. |
| Backend / room service | **Node.js** (Express or Fastify) | Lightweight service to generate invite links, track room/session state, and coordinate the sync event. |
| Frontend | **React** (web-first, PWA-installable) | Fast iteration, wide device support, no app-store review cycle before the festival deadline. |
| Hosting | **Vercel/Netlify** (frontend) + small VPS or managed container (backend, and self-hosted Jitsi in V2) | Free/cheap tiers sufficient for MVP scale; VPS gives a path to self-hosted Jitsi later for full reliability control. |

**Alternative, fully independent path:** if you'd rather not depend on Snap's platform at all, the open-source substitute is MediaPipe Hands (Google, free) for tracking + Three.js for rendering, run directly on each device's own camera before it's sent — this trades some tracking polish for zero platform dependency. Worth prototyping both before committing.

---

## 8a. Scaling to many concurrent users — the honest version

An important distinction that shapes this whole section: **"support 100,000 people" almost certainly means 100,000 people using the app across thousands of separate, private 2-person rooms — not 100,000 people inside one shared video call.** No consumer platform, including Zoom or Google Meet, puts that many people in one live two-way video room; it isn't a meaningful target for a ritual that's tied between two specific people anyway. This PRD scopes for the first, real definition.

**Why the current architecture already scales reasonably well:** each rakhi-tying room is a direct peer-to-peer connection between exactly two devices. Once connected, video/audio flows browser-to-browser — it does **not** pass through your server. So your infrastructure cost and load barely grows with total video minutes; it grows with how many people are trying to *start* a session at the same moment.

**What actually needs upgrading before real scale:**

| Component | MVP (what you have now) | Production-scale fix | Why |
|---|---|---|---|
| Signaling (introduces the two peers to each other) | Free public PeerJS cloud broker | Self-hosted PeerJS server (`peer` npm package, open source, free) on a small VPS | The free broker is a shared demo service with rate limits — fine for testing, not for a real launch |
| Relay fallback (when direct P2P fails — strict NATs, some corporate/campus networks) | None — connection just fails | Self-hosted **coturn** (open source, free) TURN server | Roughly 10–20% of real-world connections can't go direct P2P and need a relay; without this, those users silently fail to connect |
| Concurrent room capacity | Untested | Load-test the signaling server before the festival window; a single modest VPS (2 vCPU/4GB) can handle several thousand concurrent signaling handshakes — horizontal scaling (multiple signaling servers behind a load balancer) if you need more |
| Monitoring | None | Basic uptime + connection-success-rate logging, so failures are visible instead of silent |

This is a real, scoped infrastructure project — a weekend to stand up self-hosted signaling + TURN, not a zip file that scales itself. Nothing in a downloadable frontend file can promise server-side scale; scale is a hosting decision made at deploy time.

---

## 9. Business model

- **Free tier:** one ritual type (rakhi), standard design, watermark-free.
- **Premium (seasonal pass or small one-time fee):** multiple thread/rakhi designs, saved video clip, priority connection quality.
- **B2B/partnership:** Indian diaspora community organizations, gifting/e-commerce companies bundling a physical rakhi with a digital session code.
- **Expansion path:** the same infrastructure supports Bhai Dooj, Diwali, and other ritual moments — turns a two-week seasonal spike into a recurring festival calendar product.

---

## 10. Risks

| Risk | Mitigation |
|---|---|
| Free public relay (Jitsi/PeerJS) congestion during peak festival traffic | Load-test before the festival window; have a self-hosted fallback ready; consider a paid TURN tier for launch week specifically |
| Hand-tracking reliability varies by lighting/device | Manual tap-to-place fallback is a first-class path, not an afterthought |
| Seasonal revenue concentration | Expand ritual library early to smooth demand across the year |
| Category gets attempted yearly by others around the festival | Competitive scan before build; differentiate on reliability and the celebration/social moment, not just the AR gimmick |

---

## 11. Open questions

- Do you want to launch web-only for MVP, or is a native app a hard requirement for either persona?
- Is the target festival window this year's Raksha Bandhan, or are you building for next year's cycle with more runway?
- Should saved clips be shareable (social virality angle) or private-only by default?

---

*Prepared as a planning document — architecture, scope, and estimates should be validated with a developer before committing to a build timeline.*
