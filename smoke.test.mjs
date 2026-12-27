import { test } from "node:test";
import assert from "node:assert/strict";
import { DateTime, Duration, FixedOffsetZone } from "./src/luxon.js";

test("luxon baseline smoke", () => {
  assert.equal(DateTime.utc(2026, 12, 26).toISODate(), "2026-12-26");
  assert.equal(Duration.fromObject({ hours: 2, minutes: 30 }).toFormat("hh:mm"), "02:30");
  assert.equal(FixedOffsetZone.instance(60).name, "UTC+1");
});
