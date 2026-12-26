// ArisanOrbit core: rotating savings circles (arisan) on Stellar.
//
// Trust model (the point of the project):
// 1. The pot is a Stellar multisig account. Its master key is disabled
//    (weight 0) and every member is a signer with weight 1. Moving money
//    out of the pot needs a majority of members to co-sign — there is no
//    single treasurer (bendahara) who can run off with the pot.
// 2. The payout is a claimable balance locked by the protocol to the round
//    recipient's key. Once created, nobody — organiser included — can
//    redirect it. Only the recipient can claim it.
// 3. Every contribution carries memo `arisan:r<round>` and is publicly
//    auditable on-chain, replacing the paper notebook.
import * as StellarSdk from "@stellar/stellar-sdk";

export const HORIZON = "https://horizon-testnet.stellar.org";
export const NETWORK = StellarSdk.Networks.TESTNET;
export const server = new StellarSdk.Horizon.Server(HORIZON);

/** Majority threshold: 2-of-3, 3-of-5, 2-of-2, ... */
export function majorityThreshold(memberCount) {
  return Math.floor(memberCount / 2) + 1;
}

export function recipientForRound(members, round) {
  return members[round % members.length];
}

/** Pot size in XLM as a Stellar amount string (7 decimals, no floats). */
export function potAmount(memberCount, contributionXlm) {
  const stroops = BigInt(Math.round(Number(contributionXlm) * 1e7)) * BigInt(memberCount);
  const whole = stroops / 10000000n;
  const frac = String(stroops % 10000000n).padStart(7, "0");
  return `${whole}.${frac}`;
}

export function validateCircleConfig({ memberKeys, contributionXlm }) {
  if (!Array.isArray(memberKeys) || memberKeys.length < 2)
    throw new Error("circle needs at least 2 members");
  if (new Set(memberKeys).size !== memberKeys.length)
    throw new Error("duplicate member keys");
  for (const k of memberKeys)
    if (!StellarSdk.StrKey.isValidEd25519PublicKey(k))
      throw new Error(`invalid member public key: ${k}`);
  const amount = Number(contributionXlm);
  if (!Number.isFinite(amount) || amount <= 0)
    throw new Error("contribution must be a positive XLM amount");
}

export async function fundTestnetAccount(publicKey) {
  const res = await fetch(`https://friendbot.stellar.org/?addr=${publicKey}`);
  if (!res.ok) throw new Error(`friendbot failed: ${res.status}`);
  return res.json();
}

export async function balance(publicKey) {
  const acct = await server.loadAccount(publicKey);
  const native = acct.balances.find((b) => b.asset_type === "native");
  return native ? native.balance : "0";
}

async function submit(tx) {
  let lastErr;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const result = await server.submitTransaction(tx);
      return { hash: result.hash, ledger: result.ledger };
    } catch (err) {
      lastErr = err;
      if (err?.response?.status) throw err; // protocol rejection, not network
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
    }
  }
  throw lastErr;
}

/**
 * Create a circle: a multisig pot account + member list + round order.
 * The pot's master key is disabled in the setup transaction; after that,
 * only a majority of members co-signing together can move the pot.
 */
export async function createCircle({ name, memberKeys, contributionXlm }) {
  validateCircleConfig({ memberKeys, contributionXlm });
  const pot = StellarSdk.Keypair.random();
  await fundTestnetAccount(pot.publicKey());
  const threshold = majorityThreshold(memberKeys.length);
  const potAccount = await server.loadAccount(pot.publicKey());
  const builder = new StellarSdk.TransactionBuilder(potAccount, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: NETWORK,
  });
  for (const memberKey of memberKeys) {
    builder.addOperation(
      StellarSdk.Operation.setOptions({
        signer: { ed25519PublicKey: memberKey, weight: 1 },
      }),
    );
  }
  builder.addOperation(
    StellarSdk.Operation.setOptions({
      masterWeight: 0, // organiser key can never move the pot alone again
      lowThreshold: threshold,
      medThreshold: threshold,
      highThreshold: threshold,
    }),
  );
  const tx = builder
    .addMemo(StellarSdk.Memo.text("arisan:setup"))
    .setTimeout(60)
    .build();
  tx.sign(pot);
  const setup = await submit(tx);
  return {
    name,
    potPublicKey: pot.publicKey(),
    // NOTE: pot secret is returned for the demo transcript only. Its master
    // weight is 0, so it cannot sign anything after setup.
    members: memberKeys,
    contributionXlm: String(contributionXlm),
    threshold,
    setupTx: setup.hash,
    round: 0,
    contributions: {}, // round -> [memberPublicKey]
    payouts: [], // {round, recipient, amountXlm, claimableBalanceId, hash}
  };
}

/** A member contributes this round's fixed amount to the pot. */
export async function contribute(circle, memberSecret) {
  const member = StellarSdk.Keypair.fromSecret(memberSecret);
  if (!circle.members.includes(member.publicKey()))
    throw new Error("not a circle member");
  const paid = circle.contributions[circle.round] ?? [];
  if (paid.includes(member.publicKey()))
    throw new Error("already contributed this round");
  const account = await server.loadAccount(member.publicKey());
  const tx = new StellarSdk.TransactionBuilder(account, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: NETWORK,
  })
    .addOperation(
      StellarSdk.Operation.payment({
        destination: circle.potPublicKey,
        asset: StellarSdk.Asset.native(),
        amount: circle.contributionXlm,
      }),
    )
    .addMemo(StellarSdk.Memo.text(`arisan:r${circle.round}`))
    .setTimeout(60)
    .build();
  tx.sign(member);
  const out = await submit(tx);
  paid.push(member.publicKey());
  circle.contributions[circle.round] = paid;
  return out;
}

export function roundComplete(circle) {
  return (circle.contributions[circle.round] ?? []).length === circle.members.length;
}

/**
 * Pay the round recipient the full pot as a claimable balance.
 * Requires `signerSecrets` from at least `circle.threshold` members —
 * the multisig pot rejects anything signed by fewer. Only the recipient
 * can claim the balance afterwards; it cannot be redirected.
 */
export async function payoutRound(circle, signerSecrets) {
  if (!roundComplete(circle)) throw new Error("round not fully funded yet");
  const signers = (signerSecrets ?? []).map((s) => StellarSdk.Keypair.fromSecret(s));
  const unique = new Map(signers.map((s) => [s.publicKey(), s]));
  for (const key of unique.keys())
    if (!circle.members.includes(key)) throw new Error("payout signer is not a member");
  if (unique.size < circle.threshold)
    throw new Error(
      `payout needs ${circle.threshold} member signatures, got ${unique.size}`,
    );
  const recipient = recipientForRound(circle.members, circle.round);
  const amount = potAmount(circle.members.length, circle.contributionXlm);
  const potBalance = parseFloat(await balance(circle.potPublicKey));
  // Pot must keep base reserve (1 XLM + 0.5 per signer entry) + fee headroom.
  const reserve = 1 + 0.5 * circle.members.length;
  if (potBalance < parseFloat(amount) + reserve) throw new Error("pot underfunded");
  const potAccount = await server.loadAccount(circle.potPublicKey);
  const tx = new StellarSdk.TransactionBuilder(potAccount, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: NETWORK,
  })
    .addOperation(
      StellarSdk.Operation.createClaimableBalance({
        asset: StellarSdk.Asset.native(),
        amount,
        claimants: [new StellarSdk.Claimant(recipient)],
      }),
    )
    .addMemo(StellarSdk.Memo.text(`arisan:pay${circle.round}`))
    .setTimeout(60)
    .build();
  for (const signer of unique.values()) tx.sign(signer);
  const out = await submit(tx);
  const effects = await server.effects().forTransaction(out.hash).call();
  const created = effects.records.find((e) => e.type === "claimable_balance_created");
  const record = {
    round: circle.round,
    recipient,
    amountXlm: amount,
    claimableBalanceId: created?.balance_id ?? null,
    hash: out.hash,
    signers: [...unique.keys()],
  };
  circle.payouts.push(record);
  circle.round += 1;
  return record;
}

/** Recipient claims their payout with their own key. */
export async function claimPayout(claimableBalanceId, recipientSecret) {
  const recipient = StellarSdk.Keypair.fromSecret(recipientSecret);
  const account = await server.loadAccount(recipient.publicKey());
  const tx = new StellarSdk.TransactionBuilder(account, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: NETWORK,
  })
    .addOperation(
      StellarSdk.Operation.claimClaimableBalance({ balanceId: claimableBalanceId }),
    )
    .setTimeout(60)
    .build();
  tx.sign(recipient);
  return submit(tx);
}
