// Offline unit tests for the pure logic (no network).
// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import * as StellarSdk from "@stellar/stellar-sdk";
import {
  majorityThreshold, recipientForRound, potAmount, validateCircleConfig, roundComplete,
} from "../src/circle.mjs";

const keys = () => StellarSdk.Keypair.random().publicKey();

test("majority threshold: 2-of-2, 2-of-3, 3-of-4, 3-of-5, 6-of-10", () => {
  assert.equal(majorityThreshold(2), 2);
  assert.equal(majorityThreshold(3), 2);
  assert.equal(majorityThreshold(4), 3);
  assert.equal(majorityThreshold(5), 3);
  assert.equal(majorityThreshold(10), 6);
});

test("rotation: everyone receives exactly once per cycle", () => {
  const members = [keys(), keys(), keys()];
  const order = [0, 1, 2, 3, 4, 5].map((r) => recipientForRound(members, r));
  assert.deepEqual(order, [...members, ...members]);
});

test("pot amount uses exact stroop math, no float drift", () => {
  assert.equal(potAmount(3, "10"), "30.0000000");
  assert.equal(potAmount(7, "0.1"), "0.7000000");
  assert.equal(potAmount(10, "2.5"), "25.0000000");
});

test("config validation rejects bad circles", () => {
  const a = keys(), b = keys();
  assert.throws(() => validateCircleConfig({ memberKeys: [a], contributionXlm: "10" }));
  assert.throws(() => validateCircleConfig({ memberKeys: [a, a], contributionXlm: "10" }));
  assert.throws(() => validateCircleConfig({ memberKeys: [a, "not-a-key"], contributionXlm: "10" }));
  assert.throws(() => validateCircleConfig({ memberKeys: [a, b], contributionXlm: "0" }));
  assert.throws(() => validateCircleConfig({ memberKeys: [a, b], contributionXlm: "-5" }));
  validateCircleConfig({ memberKeys: [a, b], contributionXlm: "10" }); // ok
});

test("roundComplete only when every member paid", () => {
  const members = [keys(), keys(), keys()];
  const circle = { members, round: 0, contributions: {} };
  assert.equal(roundComplete(circle), false);
  circle.contributions[0] = members.slice(0, 2);
  assert.equal(roundComplete(circle), false);
  circle.contributions[0] = members;
  assert.equal(roundComplete(circle), true);
});
