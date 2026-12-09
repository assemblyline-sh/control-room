import assert from "node:assert/strict";
import { test } from "node:test";
import { revalidate } from "../src/lib/use-fetcher.js";
import { bumpDataEpoch } from "../src/state/data-epoch.js";

/** A fetcher whose calls are counted and resolved by hand. */
function manualFetcher() {
  /** @type {Array<(v: unknown) => void>} */
  const pending = [];
  const fetcher = () => new Promise((resolve) => pending.push(resolve));
  return { fetcher, pending };
}

const settle = () => new Promise((r) => setImmediate(r));

test("a signal change while a call is in flight starts no second call", async () => {
  const { fetcher, pending } = manualFetcher();
  revalidate("k1", fetcher, "count=10");
  revalidate("k1", fetcher, "count=9");
  revalidate("k1", fetcher, "count=8");
  assert.equal(pending.length, 1);
});

test("after the call settles, the latest waiting request runs once", async () => {
  const { fetcher, pending } = manualFetcher();
  revalidate("k2", fetcher, "count=10");
  revalidate("k2", fetcher, "count=9");
  revalidate("k2", fetcher, "count=8");
  pending[0]("first");
  await settle();
  assert.equal(pending.length, 2);
  pending[1]("second");
  await settle();
  assert.equal(pending.length, 2);
});

test("a request that matches the call in flight cancels the waiting one", async () => {
  const { fetcher, pending } = manualFetcher();
  revalidate("k3", fetcher, "count=10");
  revalidate("k3", fetcher, "count=9");
  revalidate("k3", fetcher, "count=10");
  pending[0]("first");
  await settle();
  assert.equal(pending.length, 1);
});

test("an epoch bump while a call is in flight fetches again after it", async () => {
  const { fetcher, pending } = manualFetcher();
  revalidate("k4", fetcher, "s");
  bumpDataEpoch();
  revalidate("k4", fetcher, "s");
  assert.equal(pending.length, 1);
  pending[0]("before the clear");
  await settle();
  assert.equal(pending.length, 2);
});

test("a forced refresh starts at once", async () => {
  const { fetcher, pending } = manualFetcher();
  revalidate("k5", fetcher, "s");
  revalidate("k5", fetcher, "s", true);
  assert.equal(pending.length, 2);
});

test("a failed call still runs the waiting request", async () => {
  let calls = 0;
  /** @type {Array<(e: unknown) => void>} */
  const rejects = [];
  const fetcher = () =>
    new Promise((_, reject) => {
      calls += 1;
      rejects.push(reject);
    });
  revalidate("k6", fetcher, "count=10");
  revalidate("k6", fetcher, "count=9");
  rejects[0](new Error("ssh dropped"));
  await settle();
  assert.equal(calls, 2);
});
