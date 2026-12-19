# ArisanOrbit 🪐

**Rotating savings circles (arisan) for Indonesian micro-businesses, settled on Stellar.**

Arisan is how millions of Indonesian warung owners, market sellers and neighbourhood
groups save together: every member contributes a fixed amount each round, and one
member takes the whole pot, rotating until everyone has received once. The weak point
is trust — the treasurer (*bendahara*) holds everyone's money, records are on paper,
and disputes or a treasurer disappearing with the pot are common.

ArisanOrbit removes the treasurer from the money path:

1. A circle is created with a member list and a fixed contribution per round.
2. Each round, members pay their contribution in XLM to the circle pot account
   (memo `arisan:r<round>`), so every payment is publicly auditable on-chain.
3. When the pot is full, the round recipient is paid the entire pot as a Stellar
   **claimable balance** — locked by the protocol to the recipient's key.
4. The recipient claims it themselves. Nobody, including the organiser, can
   redirect or spend someone else's payout.

## Who it is for

UMKM savings groups (warung, bengkel, toko kue, pasar) who already run arisan
offline and want a transparent record plus payouts that cannot be diverted —
without needing a bank account or trusting one person with the pot.

## Run it (Stellar testnet)

```bash
npm install
node demo.mjs     # full end-to-end round: 3 members, contribute, payout, claim
npm start         # demo UI at http://localhost:3000
```

The demo creates fresh testnet accounts via friendbot, runs one complete round
(3 × 10 XLM contributions → 30 XLM claimable-balance payout → recipient claim),
and prints transaction hashes you can verify on Stellar Expert.

## Verified testnet transactions

- Payout (claimable balance created): `4a25edef7096561c2adc10a5aab985a6b9900c06bdd5cd4a8bf7f2fc3f6708ee`
- Recipient claim: `1634273fbe8a1ab795a819965c65cdc595cd8ad8da2af7dc2cf0c85687570dca`
- Explorer: https://stellar.expert/explorer/testnet/tx/4a25edef7096561c2adc10a5aab985a6b9900c06bdd5cd4a8bf7f2fc3f6708ee

## Code layout

- `src/circle.mjs` — core logic: `createCircle`, `contribute`, `payoutRound`
  (claimable balance), `claimPayout`, with network-retry on submission.
- `demo.mjs` — one-command end-to-end proof on testnet.
- `server.mjs` + `public/index.html` — demo UI (Bahasa Indonesia).

## Honest limitations / roadmap

- Demo pot account is a single keypair; production should use a multisig /
  threshold pot (members co-sign payout) or a Soroban contract enforcing the
  rotation, so even the payout step needs no trusted organiser.
- XLM price volatility matters for real savings; a stablecoin asset (e.g. USDC
  on Stellar) is the natural production denomination.
- Member onboarding (wallet creation, IDR on/off-ramp via anchor) is out of
  scope for this hackathon build.

Built for **Stellar Hacks: Full Orbit** (DoraHacks, Dec 2026). MIT licence.
