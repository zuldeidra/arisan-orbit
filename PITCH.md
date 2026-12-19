# Pitch draft — ArisanOrbit (Stellar Hacks: Full Orbit)

**One-liner:** Arisan tanpa bendahara kabur — rotating savings for Indonesian
micro-businesses, with payouts locked to the recipient by Stellar claimable balances.

**Problem:** Arisan (rotating savings) moves real money for millions of UMKM
groups, but the treasurer holds the pot and records live on paper. Disputes and
absconded pots are the #1 failure mode.

**Solution:** Members contribute XLM to a shared pot each round (auditable
on-chain). The round recipient gets the full pot as a claimable balance only
their key can claim. The organiser never touches anyone's payout.

**Working proof (testnet):** 3-member circle, 3×10 XLM contributions, 30 XLM
claimable-balance payout tx 4a25edef…, recipient claim tx 1634273f….
One command to reproduce: `npm install && node demo.mjs`.

**Market fit:** Existing offline arisan groups are the distribution channel —
the product digitises a habit that already exists, starting with warung/pasar
communities in Indonesia, then ROSCA groups across Southeast Asia/Africa.

**Roadmap:** multisig/Soroban-enforced rotation → USDC denomination → anchor
IDR on/off-ramp → WhatsApp reminders per round.
