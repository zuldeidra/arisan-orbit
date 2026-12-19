// End-to-end testnet demo: 3-member arisan, one full round.
// Run: node demo.mjs   (creates fresh testnet accounts via friendbot)
import * as StellarSdk from "@stellar/stellar-sdk";
import {
  fundTestnetAccount, createCircle, contribute, payoutRound, claimPayout, balance,
} from "./src/circle.mjs";

const names = ["Sari (warung kopi)", "Budi (bengkel)", "Rina (toko kue)"];
const members = names.map(() => StellarSdk.Keypair.random());
console.log("Funding 3 member accounts on testnet…");
for (const m of members) await fundTestnetAccount(m.publicKey());
members.forEach((m, i) => console.log(`  ${names[i]}: ${m.publicKey()}`));

const circle = await createCircle({
  name: "arisan-umkm-cimahi",
  memberKeys: members.map((m) => m.publicKey()),
  contributionXlm: "10",
});
console.log(`\nCircle "${circle.name}" pot: ${circle.potPublicKey}`);
console.log("Round 0: each member contributes 10 XLM…");
for (const m of members) {
  const { hash } = await contribute(circle, m.secret());
  console.log(`  contribution tx ${hash}`);
}
console.log(`Pot balance: ${await balance(circle.potPublicKey)} XLM`);

const payout = await payoutRound(circle);
console.log(`\nPayout round 0 -> ${names[0]}: ${payout.amountXlm} XLM as claimable balance`);
console.log(`  payout tx ${payout.hash}`);
console.log(`  claimable balance id ${payout.claimableBalanceId}`);

const before = await balance(members[0].publicKey());
const claim = await claimPayout(payout.claimableBalanceId, members[0].secret());
const after = await balance(members[0].publicKey());
console.log(`\n${names[0]} claimed: ${before} -> ${after} XLM (claim tx ${claim.hash})`);
console.log("\nVerify on Stellar Expert (testnet):");
for (const h of [payout.hash, claim.hash])
  console.log(`  https://stellar.expert/explorer/testnet/tx/${h}`);
console.log("\nDEMO OK");
