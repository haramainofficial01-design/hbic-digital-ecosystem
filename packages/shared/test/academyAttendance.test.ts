import assert from "node:assert/strict";
import test from "node:test";
import { academyAttendanceDateOpen, academyRecurringClasses } from "../src/academy";

test("attendance is restricted to valid scheduled class dates within the term", () => {
  assert.equal(academyAttendanceDateOpen("2026-10-05"), true);
  assert.equal(academyAttendanceDateOpen("2026-10-08"), true);
  for (const date of ["2026-10-06", "2026-10-07", "2026-10-09", "2026-10-10", "2026-10-11", "2026-10-01", "2027-02-04", "2026-02-30", "invalid"]) {
    assert.equal(academyAttendanceDateOpen(date), false, date);
  }
  assert.equal(academyAttendanceDateOpen("2027-02-01"), true);
});

test("statutory holidays stay open and explicit HBIC closures block attendance", () => {
  assert.equal(academyAttendanceDateOpen("2026-10-12", [{ date: "2026-10-12", type: "event" }]), true);
  assert.equal(academyAttendanceDateOpen("2026-10-12", [{ date: "2026-10-12", type: "holiday", classIds: [] }]), false);
  const calendar = [{ date: "2026-10-08", type: "no_class", classIds: ["closed-class"] }];
  assert.equal(academyAttendanceDateOpen("2026-10-08", calendar), true);
  assert.equal(academyAttendanceDateOpen("2026-10-08", calendar, "closed-class"), false);
  assert.equal(academyAttendanceDateOpen("2026-10-08", calendar, "other-class"), true);
  assert.equal(academyAttendanceDateOpen("2026-10-08", [{ date: "2026-10-08", type: "special_class" }]), true);
});

test("name suggestions are editable and unfamiliar names are not guessed", async () => {
  const { academyAttendanceGroup } = await import("../src/academy");
  assert.equal(academyAttendanceGroup({ name: "Abdullah Example" }), "boys");
  assert.equal(academyAttendanceGroup({ name: "Muaadh Example" }), "boys");
  assert.equal(academyAttendanceGroup({ name: "Tasmia Example" }), "girls");
  assert.equal(academyAttendanceGroup({ name: "Mysha Example" }), "girls");
  assert.equal(academyAttendanceGroup({ name: "Unknown name" }), "unassigned");
  assert.equal(academyAttendanceGroup({ name: "Abdullah Example", attendanceGroup: "girls" }), "girls");
});

test("Wednesday attendance follows the expanded calendar without backfilling earlier weeks", () => {
  assert.equal(academyAttendanceDateOpen("2026-12-09"), false);
  assert.equal(academyAttendanceDateOpen("2026-12-16"), true);
  assert.equal(academyAttendanceDateOpen("2026-12-16", [{date:"2026-12-16", type:"no_class"}]), false);
  assert.equal(academyAttendanceDateOpen("2027-02-03"), false);
  assert.deepEqual(academyRecurringClasses("2026-12-09", 9).map(c => c.date),
    ["2026-12-10", "2026-12-14", "2026-12-16", "2026-12-17"]);
});
