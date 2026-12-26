# Teks BUIDL siap tempel (edit halaman DoraHacks build 55581)

## One-liner / tagline
Arisan without a treasurer who can run off — rotating savings for Indonesian
micro-businesses, with a multisig pot and payouts locked to the recipient by
Stellar claimable balances.

## Description (tempel apa adanya)
Arisan (rotating savings) is how millions of Indonesian warung owners, market
sellers and neighbourhood groups save together: everyone contributes a fixed
amount each round, one member takes the whole pot, rotating until everyone has
received once. Its #1 failure mode is the treasurer (bendahara) holding
everyone's money with records on paper — disputes and absconded pots.

ArisanOrbit removes the treasurer from the money path:
- The pot is a Stellar multisig account: master key disabled, every member a
  signer, majority threshold (2-of-3, 3-of-5…). No single person can move it.
- Each round's payout is a claimable balance locked by the protocol to the
  recipient's key. Only they can claim it; it cannot be redirected.
- Every contribution is an on-chain payment (memo arisan:r<round>) — the paper
  notebook becomes a record every member can audit.

Working proof (Stellar testnet): full 3-member rotation, 3 rounds × 3×10 XLM
contributions → 30 XLM claimable-balance payouts → recipient claims.
Reproduce in ~1 minute: `npm install && node demo.mjs`.
Verified multisig setup tx: 398beb8a5121ddad95e523a07049fcbeea8bd68137468d8a91dc92fff2b7eb3f
Verified final payout tx (round 2, co-signed 2-of-3): 2e245e0cf055dc766d3efe36b6dde561e01f8a283fd3d63041b7a2c3936d2c7f
Verified final claim tx: 73eded4d9f353b7b9cf33cd6dbc11027fd97c7002c0ca567178e228e329c2ad5

Market fit: the distribution channel already exists — offline arisan groups
(warung, bengkel, toko kue, pasar). The same ROSCA pattern runs across
Southeast Asia, Africa and Latin America.

Roadmap: USDC denomination → Soroban-enforced rotation/deadlines → IDR
on/off-ramp via Stellar anchor → WhatsApp round reminders.

## Links
- Repo: https://github.com/zuldeidra/arisan-orbit
- Demo: (isi link GitHub Pages setelah publish, atau "npm start" di README)
- Video: (isi link setelah rekam pakai VIDEO-SCRIPT.md)
