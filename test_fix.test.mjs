import { test } from "node:test";
import assert from "node:assert/strict";
import { DateTime, Duration, FixedOffsetZone } from "./src/luxon.js";

const LATN = { locale: "en-US", numberingSystem: "latn" };
const durationFormat = (duration, fmt, opts = {}) =>
  duration.toFormat(fmt, { ...LATN, ...opts });

test("Duration#toISO keeps tiny nonzero fractional units in plain decimal form", () => {
  const cases = [
    [{ years: 1e-7 }, "P0.0000001Y"],
    [{ years: -1e-7 }, "P-0.0000001Y"],
    [{ months: 1e-7 }, "P0.0000001M"],
    [{ months: -1e-7 }, "P-0.0000001M"],
    [{ quarters: 1e-7 }, "P0.0000003M"],
    [{ quarters: -1e-7 }, "P-0.0000003M"],
    [{ months: 1e-7, quarters: 1e-7 }, "P0.0000004M"],
    [{ months: -1e-7, quarters: -1e-7 }, "P-0.0000004M"],
    [{ weeks: 1e-7 }, "P0.0000001W"],
    [{ weeks: -1e-7 }, "P-0.0000001W"],
    [{ days: 1e-7 }, "P0.0000001D"],
    [{ days: -1e-7 }, "P-0.0000001D"],
    [{ hours: 1e-7 }, "PT0.0000001H"],
    [{ hours: -1e-7 }, "PT-0.0000001H"],
    [{ minutes: 1e-7 }, "PT0.0000001M"],
    [{ minutes: -1e-7 }, "PT-0.0000001M"],
    [{ hours: 1e-9 }, "PT0.000000001H"],
    [{ hours: -1e-9 }, "PT-0.000000001H"],
  ];

  for (const [values, expected] of cases) {
    const duration = Duration.fromObject(values);
    const iso = duration.toISO();
    assert.equal(iso, expected, JSON.stringify(values));
    assert.doesNotMatch(iso, /e/i, JSON.stringify(values));

    const parsed = Duration.fromISO(iso);
    assert.equal(parsed.isValid, true, iso);
    const expectedParsed = values.quarters
      ? {
          months: (values.months || 0) + values.quarters * 3,
          ...(values.years !== undefined ? { years: values.years } : {}),
          ...(values.weeks !== undefined ? { weeks: values.weeks } : {}),
          ...(values.days !== undefined ? { days: values.days } : {}),
          ...(values.hours !== undefined ? { hours: values.hours } : {}),
          ...(values.minutes !== undefined ? { minutes: values.minutes } : {}),
        }
      : duration.toObject();
    assert.deepEqual(parsed.toObject(), expectedParsed, iso);
  }
});

test("Duration#toISO preserves fractional offsets and mixed fractional values", () => {
  const parsedYears = Duration.fromISO("P0.5Y");
  assert.equal(parsedYears.isValid, true);
  assert.deepEqual(parsedYears.toObject(), { years: 0.5 });
  assert.equal(parsedYears.toISO(), "P0.5Y");

  const parsedHours = Duration.fromISO("PT-0.5H");
  assert.equal(parsedHours.isValid, true);
  assert.deepEqual(parsedHours.toObject(), { hours: -0.5 });
  assert.equal(parsedHours.toISO(), "PT-0.5H");

  assert.equal(
    Duration.fromObject({
      years: 1,
      months: 2,
      weeks: 3,
      days: 4,
      hours: 5,
      minutes: 6,
      seconds: 7,
      milliseconds: 8,
    }).toISO(),
    "P1Y2M3W4DT5H6M7.008S"
  );
  assert.equal(
    Duration.fromObject({ years: -1, months: -2, days: -4, hours: -5, minutes: -6, seconds: -7 })
      .toISO(),
    "P-1Y-2M-4DT-5H-6M-7S"
  );
});

test("Duration#toISO keeps integers, zero, and the fractional second rounding floor", () => {
  assert.equal(Duration.fromObject({ years: 3, seconds: 45 }).toISO(), "P3YT45S");
  assert.equal(Duration.fromObject({ months: 4, seconds: 45 }).toISO(), "P4MT45S");
  assert.equal(Duration.fromObject({ months: 5 }).toISO(), "P5M");
  assert.equal(Duration.fromObject({ minutes: 5 }).toISO(), "PT5M");
  assert.equal(Duration.fromObject({}).toISO(), "PT0S");
  assert.equal(Duration.fromObject({ seconds: 0 }).toISO(), "PT0S");
  assert.equal(Duration.fromObject({ milliseconds: 6 }).toISO(), "PT0.006S");

  for (const [value, expected] of [
    [0, "PT0S"],
    [0.004, "PT0.004S"],
    [0.0049, "PT0.005S"],
    [0.005, "PT0.005S"],
    [0.0051, "PT0.005S"],
    [0.006, "PT0.006S"],
  ]) {
    assert.equal(
      Duration.fromObject({ seconds: value }).toISO(),
      expected,
      `seconds=${value}`
    );
  }

  for (const [seconds, milliseconds, expected] of [
    [0, 5, "PT0.005S"],
    [0, 4, "PT0.004S"],
    [0, 6, "PT0.006S"],
    [0, 7, "PT0.007S"],
    [0, -5, "PT-0.005S"],
    [0, -4, "PT-0.004S"],
    [0, -6, "PT-0.006S"],
    [1, 5, "PT1.005S"],
    [1, 4, "PT1.004S"],
    [-1, -5, "PT-1.005S"],
    [-1, -4, "PT-1.004S"],
    [1, 500, "PT1.5S"],
  ]) {
    assert.equal(
      Duration.fromObject({ seconds, milliseconds }).toISO(),
      expected,
      `seconds=${seconds}, milliseconds=${milliseconds}`
    );
  }

  assert.equal(Duration.fromISO("PT0.006S").isValid, true);
  assert.deepEqual(Duration.fromISO("PT0.006S").toObject(), { seconds: 0, milliseconds: 6 });
  assert.equal(Duration.fromISO("PT0.006S").toISO(), "PT0.006S");

  assert.equal(Duration.fromISO("PT0.005S").isValid, true);
  assert.deepEqual(Duration.fromISO("PT0.005S").toObject(), { seconds: 0, milliseconds: 5 });
  assert.equal(Duration.fromISO("PT0.005S").toISO(), "PT0.005S");

  assert.equal(Duration.fromISO("PT0.0049S").isValid, true);
  assert.equal(Duration.fromISO("PT0.0049S").toISO(), "PT0.004S");

  assert.equal(Duration.fromISO("PT0.0051S").isValid, true);
  assert.equal(Duration.fromISO("PT0.0051S").toISO(), "PT0.005S");

  assert.equal(Duration.fromISO("PT-0.005S").isValid, true);
  assert.equal(Duration.fromISO("PT-0.005S").toObject().milliseconds, -5);
  assert.equal(Duration.fromISO("PT-0.005S").toISO(), "PT-0.005S");

  assert.equal(Duration.fromISO("PT-0.006S").isValid, true);
  assert.equal(Duration.fromISO("PT-0.006S").toObject().milliseconds, -6);
  assert.equal(Duration.fromISO("PT-0.006S").toISO(), "PT-0.006S");
});

test("Duration#toISO round trips Duration.fromMillis(1).shiftTo('hours')", () => {
  const duration = Duration.fromMillis(1).shiftTo("hours");
  assert.deepEqual(duration.toObject(), { hours: 2.7777777777777776e-7 });

  const iso = duration.toISO();
  assert.equal(iso, "PT0.00000027777777777778H");
  assert.doesNotMatch(iso, /e/i);

  const parsed = Duration.fromISO(iso);
  assert.equal(parsed.isValid, true);
  assert.ok(Math.abs(parsed.as("milliseconds") - 1) < 1e-9);
  assert.equal(parsed.toISO(), iso);
});

test("Duration#toFormat negativeLargestOnly handles zero-leading negative hours", () => {
  const negative = Duration.fromObject({ minutes: -30 });
  assert.equal(durationFormat(negative, "h:mm", { signMode: "negativeLargestOnly" }), "-0:30");
  assert.equal(durationFormat(negative, "hh:mm", { signMode: "negativeLargestOnly" }), "-00:30");
  assert.equal(
    durationFormat(negative, "h:mm", { signMode: "negativeLargestOnly", forceSimple: true }),
    "-0:30"
  );
  assert.equal(
    durationFormat(negative, "hh 'h' mm", { signMode: "negativeLargestOnly" }),
    "-00 h 30"
  );
  assert.equal(
    durationFormat(negative, "h 'h' mm 'm'", { signMode: "negativeLargestOnly" }),
    "-0 h 30 m"
  );
  assert.equal(
    durationFormat(negative, "h:mm h:mm", { signMode: "negativeLargestOnly" }),
    "-0:30 -0:30"
  );

  assert.equal(
    durationFormat(Duration.fromObject({ hours: 0, minutes: -30 }), "h:mm", {
      signMode: "negativeLargestOnly",
    }),
    "-0:30"
  );
  assert.equal(
    durationFormat(Duration.fromObject({ minutes: 30 }), "h:mm", {
      signMode: "negativeLargestOnly",
    }),
    "0:30"
  );
  assert.equal(
    durationFormat(Duration.fromObject({ hours: 0, minutes: -45 }), "hh:mm", {
      signMode: "negativeLargestOnly",
    }),
    "-00:45"
  );
});

test("Duration#toFormat negativeLargestOnly keeps a single leading minus for zero-leading units", () => {
  assert.equal(
    durationFormat(Duration.fromObject({ seconds: -30 }), "mm:ss", {
      signMode: "negativeLargestOnly",
    }),
    "-00:30"
  );
  assert.equal(
    durationFormat(Duration.fromObject({ seconds: -30 }), "hh:mm:ss", {
      signMode: "negativeLargestOnly",
    }),
    "-00:00:30"
  );
  assert.equal(
    durationFormat(Duration.fromObject({ seconds: -30 }), "dd:hh:mm:ss", {
      signMode: "negativeLargestOnly",
    }),
    "-00:00:00:30"
  );
  assert.equal(
    durationFormat(Duration.fromObject({ seconds: -30 }), "dd hh mm ss", {
      signMode: "negativeLargestOnly",
    }),
    "-00 00 00 30"
  );
  assert.equal(
    durationFormat(Duration.fromObject({ seconds: -30 }), "hh 'h' mm 'm' ss 's'", {
      signMode: "negativeLargestOnly",
    }),
    "-00 h 00 m 30 s"
  );
  assert.equal(
    durationFormat(Duration.fromObject({ seconds: -30 }), "dd 'd' hh 'h' mm 'm' ss 's'", {
      signMode: "negativeLargestOnly",
    }),
    "-00 d 00 h 00 m 30 s"
  );
  assert.equal(
    durationFormat(Duration.fromObject({ hours: 0, minutes: -30 }), "dd 'd' hh:mm", {
      signMode: "negativeLargestOnly",
    }),
    "-00 d 00:30"
  );
  assert.equal(
    durationFormat(Duration.fromObject({ hours: 0, minutes: -30 }), "d h:mm", {
      signMode: "negativeLargestOnly",
    }),
    "-0 0:30"
  );
  assert.equal(
    durationFormat(Duration.fromObject({ seconds: 30 }), "hh:mm:ss", {
      signMode: "negativeLargestOnly",
    }),
    "00:00:30"
  );
});

test("Duration#toFormat negativeLargestOnly keeps nonzero largest unit behavior", () => {
  const negative = Duration.fromObject({ days: -6, seconds: -2 });
  assert.equal(
    durationFormat(negative, "d s", { signMode: "negativeLargestOnly" }),
    "-6 2"
  );
  assert.equal(
    durationFormat(negative, "dd ss", { signMode: "negativeLargestOnly", forceSimple: true }),
    "-06 02"
  );
  assert.equal(
    durationFormat(negative, "d 'days' s 'seconds'", { signMode: "negativeLargestOnly" }),
    "-6 days 2 seconds"
  );
  assert.equal(
    durationFormat(negative, "d 'days' s 'seconds'", {
      signMode: "negativeLargestOnly",
      forceSimple: true,
    }),
    "-6 days 2 seconds"
  );

  const positive = Duration.fromObject({ days: 6, seconds: 2 });
  assert.equal(durationFormat(positive, "d s", { signMode: "negativeLargestOnly" }), "6 2");
  assert.equal(
    durationFormat(positive, "d 'days' s 'seconds'", { signMode: "negativeLargestOnly" }),
    "6 days 2 seconds"
  );

  const mixedNegative = Duration.fromObject({ hours: -3, minutes: -30, seconds: -15 });
  assert.equal(
    durationFormat(mixedNegative, "h:mm:ss", { signMode: "negativeLargestOnly" }),
    "-3:30:15"
  );
  assert.equal(
    durationFormat(mixedNegative, "hh 'h' mm 'm' ss 's'", { signMode: "negativeLargestOnly" }),
    "-03 h 30 m 15 s"
  );
  assert.equal(
    durationFormat(mixedNegative, "hh:mm hh:mm", { signMode: "negativeLargestOnly" }),
    "-03:30 -03:30"
  );
  assert.equal(
    durationFormat(
      Duration.fromObject({ years: -1, months: -2, weeks: -3, days: -4, hours: -5, minutes: -6, seconds: -7 }),
      "y M w d h m s",
      { signMode: "negativeLargestOnly" }
    ),
    "-1 2 3 4 5 6 7"
  );
  assert.equal(
    durationFormat(Duration.fromObject({ minutes: -90 }), "h:mm", {
      signMode: "negativeLargestOnly",
    }),
    "-1:30"
  );
  assert.equal(
    durationFormat(Duration.fromObject({ hours: 2, minutes: 30 }), "h:mm", {
      signMode: "negativeLargestOnly",
    }),
    "2:30"
  );
});

test("Duration#toFormat leaves other sign modes unchanged with zero-leading negatives", () => {
  const minutes = Duration.fromObject({ minutes: -30 });
  const seconds = Duration.fromObject({ seconds: -30 });
  const mixed = Duration.fromObject({ days: -6, seconds: -2 });
  const hours = Duration.fromObject({ hours: -3, minutes: -30 });

  assert.equal(durationFormat(minutes, "h:mm", { signMode: "negative" }), "0:-30");
  assert.equal(durationFormat(minutes, "hh:mm", { signMode: "negative" }), "00:-30");
  assert.equal(durationFormat(minutes, "h:mm"), "0:-30");
  assert.equal(durationFormat(minutes, "hh:mm"), "00:-30");
  assert.equal(durationFormat(minutes, "h:mm", { signMode: "all" }), "+0:-30");
  assert.equal(durationFormat(minutes, "hh:mm", { signMode: "all" }), "+00:-30");
  assert.equal(
    durationFormat(minutes, "h:mm", { signMode: "all", forceSimple: true }),
    "0:-30"
  );

  assert.equal(durationFormat(hours, "h:mm", { signMode: "negative" }), "-3:-30");
  assert.equal(durationFormat(hours, "hh:mm", { signMode: "negative" }), "-03:-30");
  assert.equal(durationFormat(hours, "h:mm"), "-3:-30");
  assert.equal(durationFormat(hours, "hh:mm"), "-03:-30");
  assert.equal(durationFormat(hours, "h:mm", { signMode: "all" }), "-3:-30");
  assert.equal(durationFormat(hours, "hh:mm", { signMode: "all" }), "-03:-30");
  assert.equal(
    durationFormat(hours, "h:mm", { signMode: "all", forceSimple: true }),
    "-3:-30"
  );
  assert.equal(durationFormat(hours, "hh 'h' mm 'm'", { signMode: "negative" }), "-03 h -30 m");
  assert.equal(durationFormat(hours, "hh 'h' mm 'm'", { signMode: "all" }), "-03 h -30 m");
  assert.equal(durationFormat(hours, "hh 'h' mm 'm'"), "-03 h -30 m");

  assert.equal(durationFormat(seconds, "hh:mm:ss", { signMode: "negative" }), "00:00:-30");
  assert.equal(durationFormat(seconds, "hh:mm:ss"), "00:00:-30");
  assert.equal(durationFormat(seconds, "hh:mm:ss", { signMode: "all" }), "+00:+00:-30");
  assert.equal(durationFormat(seconds, "mm:ss", { signMode: "negative" }), "00:-30");
  assert.equal(durationFormat(seconds, "mm:ss"), "00:-30");
  assert.equal(durationFormat(seconds, "mm:ss", { signMode: "all" }), "+00:-30");
  assert.equal(durationFormat(seconds, "dd hh mm ss"), "00 00 00 -30");
  assert.equal(durationFormat(seconds, "dd hh mm ss", { signMode: "negative" }), "00 00 00 -30");

  for (const opts of [{ signMode: "negative" }, {}, { signMode: "all" }]) {
    assert.equal(durationFormat(mixed, "d s", opts), "-6 -2");
    assert.equal(
      durationFormat(mixed, "d s", { ...opts, forceSimple: true }),
      "-6 -2"
    );
    assert.equal(durationFormat(mixed, "d 'days' s 'seconds'", opts), "-6 days -2 seconds");
    assert.equal(
      durationFormat(mixed, "d 'days' s 'seconds'", { ...opts, forceSimple: true }),
      "-6 days -2 seconds"
    );
  }

  assert.equal(
    durationFormat(Duration.fromObject({ hours: -3 }), "hh:mm", { signMode: "negative" }),
    "-03:00"
  );
  assert.equal(
    durationFormat(Duration.fromObject({ hours: -3 }), "hh:mm", { signMode: "all" }),
    "-03:+00"
  );
  assert.equal(durationFormat(Duration.fromObject({ hours: -3 }), "hh:mm"), "-03:00");
});

test("FixedOffsetZone rejects non-numeric and non-finite values", () => {
  for (const value of ["CDT", "5", NaN, undefined, null, {}, Infinity, -Infinity]) {
    const zone = new FixedOffsetZone(value);
    assert.equal(zone.isValid, false, `isValid for ${String(value)}`);
  }

  for (const value of [0, 60, -300, 1.5]) {
    assert.equal(new FixedOffsetZone(value).isValid, true, `isValid for ${value}`);
  }
});

test("DateTime rejects invalid FixedOffsetZone values with 'unsupported zone'", () => {
  for (const value of ["CDT", "5", NaN, undefined, null, {}, Infinity, -Infinity]) {
    const zone = new FixedOffsetZone(value);

    const setZoneResult = DateTime.now().setZone(zone);
    assert.equal(setZoneResult.isValid, false, `setZone for ${String(value)}`);
    assert.equal(setZoneResult.invalidReason, "unsupported zone", `setZone for ${String(value)}`);

    const fromObjectResult = DateTime.fromObject(
      { year: 2024, month: 1, day: 1, hour: 0 },
      { zone }
    );
    assert.equal(fromObjectResult.isValid, false, `fromObject for ${String(value)}`);
    assert.equal(
      fromObjectResult.invalidReason,
      "unsupported zone",
      `fromObject for ${String(value)}`
    );
  }
});

test("FixedOffsetZone keeps integer offsets and parsed specifiers valid", () => {
  for (const [offset, name, narrow, short, techie] of [
    [0, "UTC", "+0", "+00:00", "+0000"],
    [60, "UTC+1", "+1", "+01:00", "+0100"],
    [-300, "UTC-5", "-5", "-05:00", "-0500"],
    [90, "UTC+1:30", "+1:30", "+01:30", "+0130"],
    [-330, "UTC-5:30", "-5:30", "-05:30", "-0530"],
    [720, "UTC+12", "+12", "+12:00", "+1200"],
  ]) {
    const zone = new FixedOffsetZone(offset);
    assert.equal(zone.isValid, true, `offset ${offset}`);
    assert.equal(zone.fixed, offset);
    assert.equal(zone.type, "fixed");
    assert.equal(zone.name, name);
    assert.equal(zone.offset(0), offset);
    assert.equal(zone.formatOffset(0, "narrow"), narrow);
    assert.equal(zone.formatOffset(0, "short"), short);
    assert.equal(zone.formatOffset(0, "techie"), techie);

    const instance = FixedOffsetZone.instance(offset);
    assert.equal(instance.isValid, true);
    assert.equal(instance.name, name);
    assert.equal(instance.offset(0), offset);
    assert.equal(instance.equals(zone), true);

    const dt = DateTime.fromObject(
      { year: 2024, month: 6, day: 15, hour: 12, minute: 0 },
      { zone }
    );
    assert.equal(dt.isValid, true);
    assert.equal(dt.offset, offset);
    assert.equal(dt.zoneName, name);

    const nowWithZone = DateTime.now().setZone(zone);
    assert.equal(nowWithZone.isValid, true);
    assert.equal(nowWithZone.offset, offset);
    assert.equal(nowWithZone.zoneName, name);
  }

  assert.equal(FixedOffsetZone.instance(0), FixedOffsetZone.utcInstance);
  assert.equal(FixedOffsetZone.utcInstance.isValid, true);
  assert.equal(FixedOffsetZone.utcInstance.name, "UTC");

  const parsed = FixedOffsetZone.parseSpecifier("UTC+6");
  assert.ok(parsed, "parseSpecifier returns a zone");
  assert.equal(parsed.isValid, true);
  assert.equal(parsed.type, "fixed");
  assert.equal(parsed.fixed, 360);
  assert.equal(parsed.offset(0), 360);
  assert.equal(parsed.name, "UTC+6");
  assert.equal(parsed.formatOffset(0, "short"), "+06:00");

  const parsedDt = DateTime.fromObject(
    { year: 2020, month: 2, day: 29, hour: 10 },
    { zone: parsed }
  );
  assert.equal(parsedDt.isValid, true);
  assert.equal(parsedDt.offset, 360);
  assert.equal(parsedDt.zoneName, "UTC+6");
  assert.equal(parsedDt.toISO(), "2020-02-29T10:00:00.000+06:00");

  const parsedNow = DateTime.now().setZone(parsed);
  assert.equal(parsedNow.isValid, true);
  assert.equal(parsedNow.offset, 360);
  assert.equal(parsedNow.zoneName, "UTC+6");

  assert.equal(FixedOffsetZone.parseSpecifier("not a specifier"), null);
});
