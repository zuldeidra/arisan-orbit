// End-to-end testnet demo: a FULL arisan rotation.
// 3 members, 3 rounds — everyone contributes every round, everyone
// receives the pot exactly once. Payouts need 2-of-3 member signatures
// (multisig pot) and land as claimable balances only the recipient can claim.
// Run: node demo.mjs   (fresh testnet accounts via friendbot, no real funds)
import * as StellarSdk from "@stellar/stellar-sdk";
import {
  fundTestnetAccount, createCircle, contribute, payoutRound, claimPayout, balance,
} from "./src/circle.mjs";

const names = ["Sari (warung kopi)", "Budi (bengkel)", "Rina (toko kue)"];
const members = names.map(() => StellarSdk.Keypair.random());
console.log("Funding 3 member accounts on testnet…");
for (const m of members) await fundTestnetAccount(m.publicKey());
members.forEach((m, i) => console.log(`  ${names[i]}: ${m.publicKey()}`));
const startBalances = await Promise.all(members.map((m) => balance(m.publicKey())));

const circle = await createCircle({
  name: "arisan-umkm-cimahi",
  memberKeys: members.map((m) => m.publicKey()),
  contributionXlm: "10",
});
console.log(`\nCircle "${circle.name}" multisig pot: ${circle.potPublicKey}`);
console.log(`  threshold ${circle.threshold}-of-${members.length}, master key disabled`);
console.log(`  setup tx ${circle.setupTx}`);

const allTx = [circle.setupTx];
for (let round = 0; round < members.length; round++) {
  console.log(`\nRound ${round}: each member contributes 10 XLM…`);
  for (const m of members) {
    const { hash } = await contribute(circle, m.secret());
    allTx.push(hash);
    console.log(`  contribution tx ${hash}`);
  }
  // Majority co-signs the payout (recipient + one other member).
  const recipientIdx = round % members.length;
  const coSignerIdx = (round + 1) % members.length;
  const payout = await payoutRound(circle, [
    members[recipientIdx].secret(),
    members[coSignerIdx].secret(),
  ]);
  allTx.push(payout.hash);
  console.log(`Payout round ${round} -> ${names[recipientIdx]}: ${payout.amountXlm} XLM claimable balance`);
  console.log(`  payout tx ${payout.hash} (signed by ${names[recipientIdx]} + ${names[coSignerIdx]})`);
  const claim = await claimPayout(payout.claimableBalanceId, members[recipientIdx].secret());
  allTx.push(claim.hash);
  console.log(`  ${names[recipientIdx]} claimed it (claim tx ${claim.hash})`);
}

console.log("\nFinal balances (start -> end, fees only difference):");
for (let i = 0; i < members.length; i++) {
  console.log(`  ${names[i]}: ${startBalances[i]} -> ${await balance(members[i].publicKey())} XLM`);
}
console.log(`Pot left: ${await balance(circle.potPublicKey)} XLM (base reserve only)`);
console.log(`\n${allTx.length} transactions total. Verify any of them:`);
console.log("  https://stellar.expert/explorer/testnet/tx/<hash>");
console.log("\nDEMO OK — full rotation complete, everyone received the pot once.");
