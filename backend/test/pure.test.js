import { test } from "node:test";
import assert from "node:assert/strict";
import { zonedToUtc, nowInTz } from "../utils/time.js";
import { computeSchedule, joinState, decideOutcome } from "../utils/attendanceRules.js";
import { windowsFor, buildDay, isWithinAvailability } from "../utils/availability.js";
import { buildRow } from "../utils/payrollMath.js";
import { at } from "./helpers.js";

test("timezone maths uses the SESSION's zone, including DST", () => {
  assert.equal(zonedToUtc("2026-10-14", "11:00", "Asia/Kolkata").toISOString(), "2026-10-14T05:30:00.000Z");
  assert.equal(zonedToUtc("2026-07-01", "11:00", "America/New_York").toISOString(), "2026-07-01T15:00:00.000Z"); // EDT
  assert.equal(zonedToUtc("2026-12-01", "11:00", "America/New_York").toISOString(), "2026-12-01T16:00:00.000Z"); // EST
  assert.equal(nowInTz("Asia/Kolkata", new Date("2026-10-13T20:00:00Z")).date, "2026-10-14"); // already tomorrow in India
  const s = computeSchedule({ date: "2026-10-14", time: "11:00", timezone: "Asia/Kolkata", durationMinutes: 45 });
  assert.equal(s.trainerDeadlineAt.toISOString(), "2026-10-14T05:45:00.000Z");   // 11:15 IST
  assert.equal(s.scheduledEndAt.toISOString(), "2026-10-14T06:15:00.000Z");       // 11:45 IST
  assert.equal(computeSchedule({ date: "2026-10-14", time: "11:00", timezone: "Not/AZone" }).timezone.length > 0, true);
});

const sess = (o = {}) => ({ status: "Scheduled", meetingLink: "x", ...computeSchedule({ date: "2026-10-14", time: "11:00", timezone: "Asia/Kolkata", durationMinutes: 45 }), ...o });

test("decideOutcome matrix", () => {
  assert.equal(decideOutcome(sess(), at("11:15")), "none");
  assert.equal(decideOutcome(sess(), at("11:15", 1)), "trainer_no_show");
  assert.equal(decideOutcome(sess({ trainerJoinedAt: at("11:01") }), at("11:30")), "none");
  assert.equal(decideOutcome(sess({ trainerJoinedAt: at("11:01") }), at("11:46")), "client_no_show");
  assert.equal(decideOutcome(sess({ trainerJoinedAt: at("11:01"), clientJoinedAt: at("11:40") }), at("11:46")), "completed");
  // Legacy status from the removed postponement feature: now evaluated like any other scheduled session.
  assert.equal(decideOutcome(sess({ status: "Postponement Requested" }), at("11:15", 1)), "trainer_no_show");
  assert.equal(decideOutcome(sess({ status: "Cancelled" }), at("13:00")), "none");
  assert.equal(decideOutcome(sess({ attendanceProcessedAt: new Date() }), at("13:00")), "none");
});

test("joinState mirrors the server rules the UI button relies on", () => {
  assert.equal(joinState(sess(), "trainer", at("10:49")).code, "TOO_EARLY");
  assert.equal(joinState(sess(), "trainer", at("10:50")).canJoin, true);
  assert.equal(joinState(sess(), "trainer", at("11:15", 1)).code, "DEADLINE_PASSED");
  assert.equal(joinState(sess({ trainerJoinedAt: at("11:01") }), "user", at("11:44")).canJoin, true);
  assert.equal(joinState(sess(), "user", at("11:20")).code, "TRAINER_ABSENT");
  assert.equal(joinState(sess({ trainerJoinedAt: at("11:01") }), "user", at("11:46")).code, "ENDED");
});

test("blocked date: no slots, booking window check fails, other days unaffected", () => {
  const av = { slotsConfigured: true, slots: [{ day: "Wed", start: "09:00", end: "13:00" }], blockedDates: ["2026-10-14"] };
  assert.equal(windowsFor(av, "2026-10-14").blocked, true);
  assert.equal(buildDay(av, "2026-10-14", []).slots.length, 0);
  assert.equal(isWithinAvailability(av, "2026-10-14", "10:00").reason, "blocked");
  assert.equal(buildDay(av, "2026-10-21", []).slots.length, 4, "next Wednesday still bookable");
  // un-blocking restores slots only where free: an existing booking stays booked
  const open = { ...av, blockedDates: [] };
  const day = buildDay(open, "2026-10-14", [{ time: "10:00", status: "Confirmed" }]);
  assert.deepEqual(day.slots.map((x) => x.status), ["free", "booked", "free", "free"]);
});

test("payroll rows: paid client no-shows count as earnings, attendance deductions are separate and never negative", () => {
  const tr = { _id: "t", trainerId: "T1", fullName: "T", modality: "Yoga", sessionRate: 500 };
  const e = (type) => ({ earning: 500, sessionRate: 500, earningType: type });
  const row = buildRow(tr, "2026-10", [e("completed"), e("completed"), e("client_no_show")], { status: "PENDING", bonus: 100, deduction: 50 }, [{ amount: 500, status: "active" }, { amount: 500, status: "waived" }]);
  assert.equal(row.completedSessions, 2); assert.equal(row.clientNoShowSessions, 1);
  assert.equal(row.earnedSalary, 1500); assert.equal(row.attendanceDeduction, 500); assert.equal(row.manualDeduction, 50);
  assert.equal(row.deduction, 550); assert.equal(row.netSalary, 1500 + 100 - 550);
  const frozen = buildRow(tr, "2026-10", [], { status: "APPROVED", bonus: 0, deduction: 0, snapshot: { completedSessions: 3, clientNoShowSessions: 0, sessionEarnings: 1500, attendanceDeductions: 500 } }, []);
  assert.equal(frozen.netSalary, 1000, "approved payroll uses its frozen snapshot");
  assert.equal(buildRow(tr, "2026-10", [], null, [{ amount: 500, status: "active" }]).netSalary, 0, "floor at zero, as before");
});
