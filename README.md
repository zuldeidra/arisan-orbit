# ArisanOrbit 🪐

**Rotating savings circles (arisan) for Indonesian micro-businesses, settled on Stellar —
with no treasurer who can run off with the pot.**

![ArisanOrbit flow](assets/flow.svg)

| | |
|---|---|
| **Live demo** | `npm start` → http://localhost:3000 (interactive rotation simulation + proof links). Static page, deployable as-is to GitHub Pages. |
| **Real testnet demo** | `npm install && node demo.mjs` — full 3-round rotation on Stellar testnet, ~1 minute, no real funds |
| **Tests** | `npm test` — offline unit tests for rotation, multisig threshold, pot math, validation |
| **Proof** | Multisig setup tx [`398beb8a…b7eb3f`](https://stellar.expert/explorer/testnet/tx/398beb8a5121ddad95e523a07049fcbeea8bd68137468d8a91dc92fff2b7eb3f) · Final payout tx [`2e245e0c…c7f`](https://stellar.expert/explorer/testnet/tx/2e245e0cf055dc766d3efe36b6dde561e01f8a283fd3d63041b7a2c3936d2c7f) · Final claim tx [`73eded4d…d5`](https://stellar.expert/explorer/testnet/tx/73eded4d9f353b7b9cf33cd6dbc11027fd97c7002c0ca567178e228e329c2ad5) |
| **Built for** | Stellar Hacks: Full Orbit (DoraHacks, Dec 2026), during the hackathon |

## The problem

Arisan is how millions of Indonesian warung owners, market sellers and neighbourhood
groups save together: every member contributes a fixed amount each round, and one member
takes the whole pot, rotating until everyone has received once. The weak point is trust —
the treasurer (*bendahara*) holds everyone's money, records live on paper, and disputes or
a treasurer disappearing with the pot are the classic failure mode.

## How ArisanOrbit removes the treasurer

```mermaid
flowchart LR
    A["👥 Members<br/>pay 10 XLM / round<br/>memo arisan:r0"] --> B["🔐 Multisig pot<br/>master key disabled<br/>payout needs majority"]
    B -->|"2-of-3 co-sign"| C["👑 Round recipient<br/>30 XLM claimable balance<br/>locked to her key"]
    C --> D["Claims it herself<br/>nobody can redirect it"]
```

1. **Multisig pot.** The circle's pot is a Stellar account whose master key is disabled
   (weight 0); every member is a signer with weight 1 and the threshold is a majority
   (2-of-3, 3-of-5, …). Moving money out requires members co-signing together — the
   organiser alone is rejected by the protocol.
2. **Locked payout.** When the pot is full, the majority co-signs a payout of the whole
   pot to the round recipient as a Stellar **claimable balance**. From that moment it is
   locked to the recipient's key; nobody can redirect or spend it.
3. **Public record.** Every contribution is an on-chain payment with memo
   `arisan:r<round>`, so the paper notebook becomes a record every member can audit.
4. **Rotation.** Rounds rotate through the member list until everyone has received once —
   exactly how offline arisan already works, minus the trusted middleman.

## Who it is for

UMKM savings groups (warung, bengkel, toko kue, pasar) who already run arisan offline and
want a transparent record plus payouts that cannot be diverted — without a bank account
and without trusting one person with the pot. The distribution channel already exists:
the groups themselves. The same ROSCA pattern (ajo/esusu, tanda, chit funds) runs across
Southeast Asia, Africa and Latin America.

## How to run

Requires Node.js 18+. No environment variables, no secrets, no real funds (testnet only).

```bash
npm install
node demo.mjs   # REAL testnet run: 3 members, FULL 3-round rotation
npm test        # offline unit tests
npm start       # interactive demo UI at http://localhost:3000
```

`demo.mjs` creates fresh testnet accounts via friendbot, sets up the multisig pot
(master key disabled, 2-of-3 threshold), then runs all 3 rounds: 3 × 10 XLM
contributions → 30 XLM claimable-balance payout co-signed by 2 members → recipient
claim. It prints every transaction hash plus start/end balances (everyone ends where
they started, minus fees — that is the point of a rotation). Expected last line:
`DEMO OK — full rotation complete, everyone received the pot once.`

## Verified testnet transactions

First verified round (3 members × 10 XLM → 30 XLM payout → claim):

| Step | Transaction |
|---|---|
| Contribution — Sari | [`8fc97ef6…9588fb`](https://stellar.expert/explorer/testnet/tx/8fc97ef67171eba759a41fed05f0a2ced0883c4e8db6693063b22be0059588fb) |
| Contribution — Budi | [`b770d0dc…f07360`](https://stellar.expert/explorer/testnet/tx/b770d0dc77b8577a5ebd9a05cb32c69782d31a2ee0c27d66741f416cb6f07360) |
| Contribution — Rina | [`399c02df…acf42e5`](https://stellar.expert/explorer/testnet/tx/399c02df97c67bbbd5a2fab14e3b3794c330112f68a0aaee0c1c1dbffacf42e5) |
| Payout (claimable balance) | [`4a25edef…6708ee`](https://stellar.expert/explorer/testnet/tx/4a25edef7096561c2adc10a5aab985a6b9900c06bdd5cd4a8bf7f2fc3f6708ee) |
| Recipient claim | [`1634273f…70dca`](https://stellar.expert/explorer/testnet/tx/1634273fbe8a1ab795a819965c65cdc595cd8ad8da2af7dc2cf0c85687570dca) |

## Code layout

- `src/circle.mjs` — core logic: `createCircle` (multisig pot setup), `contribute`,
  `payoutRound` (majority co-sign → claimable balance), `claimPayout`, plus pure helpers
  (`majorityThreshold`, `recipientForRound`, `potAmount`, `validateCircleConfig`).
- `demo.mjs` — one-command end-to-end proof on testnet (full rotation).
- `test/circle.test.mjs` — offline unit tests (`node --test`).
- `server.mjs` + `public/index.html` — interactive demo UI (single static file, no build).
- `assets/flow.svg` — flow diagram above.

## Honest limitations / roadmap

- **Denomination:** demo uses XLM; real savings need a stable unit — USDC on Stellar is
  the natural production denomination.
- **Rotation order** is enforced by the app + majority co-signing today; a Soroban
  contract can enforce order and contribution deadlines on-chain next.
- **Onboarding** (wallet creation for non-crypto users, IDR on/off-ramp via a Stellar
  anchor, WhatsApp round reminders) is roadmap, out of scope for this hackathon build.
- A member who stops contributing mid-rotation is a social/credit problem arisan groups
  already manage offline; on-chain reputation from completed rotations is future work.

MIT licence — see `LICENSE`.
