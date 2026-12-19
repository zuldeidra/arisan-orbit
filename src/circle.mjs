// ArisanOrbit core: rotating savings circles (arisan) on Stellar.
// A circle has N members. Each round every member contributes a fixed
// amount of XLM to the circle pot account; the round's recipient then
// receives the whole pot as a Stellar *claimable balance*, which they
// claim with their own key. No custodian can spend a member's payout:
// claimable balances are locked to the recipient by the protocol.
import * as StellarSdk from "@stellar/stellar-sdk";

export const HORIZON = "https://horizon-testnet.stellar.org";
export const NETWORK = StellarSdk.Networks.TESTNET;
export const server = new StellarSdk.Horizon.Server(HORIZON);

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

/** Create a circle: a dedicated pot account + member list + round order. */
export async function createCircle({ name, memberKeys, contributionXlm }) {
  if (memberKeys.length < 2) throw new Error("circle needs at least 2 members");
  const pot = StellarSdk.Keypair.random();
  await fundTestnetAccount(pot.publicKey());
  return {
    name,
    potPublicKey: pot.publicKey(),
    potSecret: pot.secret(), // demo only: in production this is a multisig/threshold account
    members: memberKeys,
    contributionXlm: String(contributionXlm),
    round: 0,
    contributions: {}, // round -> [memberPublicKey]
    payouts: [], // {round, recipient, claimableBalanceId, hash}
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
 * Only the recipient can claim it; the pot cannot redirect it afterwards.
 */
export async function payoutRound(circle) {
  if (!roundComplete(circle)) throw new Error("round not fully funded yet");
  const recipient = circle.members[circle.round % circle.members.length];
  const potKey = StellarSdk.Keypair.fromSecret(circle.potSecret);
  const potAccount = await server.loadAccount(circle.potPublicKey);
  const potBalance = parseFloat(await balance(circle.potPublicKey));
  // Keep the 1 XLM base reserve + fee headroom in the pot.
  const amount = (circle.members.length * parseFloat(circle.contributionXlm)).toFixed(7);
  if (potBalance < parseFloat(amount) + 1) throw new Error("pot underfunded");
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
  tx.sign(potKey);
  const out = await submit(tx);
  // Fetch the claimable balance id created by this transaction.
  const effects = await server.effects().forTransaction(out.hash).call();
  const created = effects.records.find((e) => e.type === "claimable_balance_created");
  const record = {
    round: circle.round,
    recipient,
    amountXlm: amount,
    claimableBalanceId: created?.balance_id ?? null,
    hash: out.hash,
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
