import assert from "node:assert/strict";
import { test } from "node:test";
import { floorsFor, jumps } from "./build.mjs";

test("more contributions never make a shorter house", () => {
  assert.equal(floorsFor(0), 0);
  assert.equal(floorsFor(1), 1);
  assert.ok(floorsFor(1e6) <= 9);
  for (let count = 1; count < 3000; count++) assert.ok(floorsFor(count) >= floorsFor(count - 1));
});

test("the traveller clears every roof", () => {
  const heights = Array.from({ length: 10 }, (_, floors) => (floors ? floors * 10 + 6 : 0));
  for (const from of heights) for (const to of heights) {
    for (const [x, y] of jumps([from, to]).flat()) {
      // The ridge of a house starts 6 in from its edge; the edge is at 28.
      if (x <= 22) assert.ok(y >= from - 0.01, `${from} to ${to}: ${y} at ${x}`);
      if (x >= 34) assert.ok(y >= to - 0.01, `${from} to ${to}: ${y} at ${x}`);
    }
  }
});
