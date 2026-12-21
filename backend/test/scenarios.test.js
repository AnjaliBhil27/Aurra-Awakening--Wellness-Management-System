// Scenario tests for the 11 required cases, run against the REAL attendanceCore + attendanceRules
// with an in-memory store (see fakeStore.js for what that does and does not prove).
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeEnv, at, RATE } from "./helpers.js";

const trainerActor = { id: "t1", role: "trainer" };
const userActor = { id: "u1", role: "user" };

const join = (svc, id, actor, when) => svc.joinSession({ sessionId: id, actor, now: when });
const get = (env, id) => env.sessions.findById(id);

test("1. trainer does not join by 11:15 -> Cancelled - Trainer No Show, salary deducted, client credit untouched", async () => {
  const env = makeEnv(); const svc = env.svc();
  const s = env.addSession();
  await svc.sweep(at("11:15", 0)); // exactly at the deadline: still allowed
  assert.equal((await get(env, s._id)).status, "Scheduled");
  await svc.sweep(at("11:15", 1));
  const r = await get(env, s._id);
  assert.equal(r.status, "Cancelled - Trainer No Show");
  assert.equal(r.cancellationType, "trainer_no_show");
  assert.match(r.cancellationReason, /Trainer did not join within 15 minutes/);
  assert.equal(r.cancelledBy, "system");
  assert.equal(r.slotActive, false);
  assert.deepEqual(r.salaryAdjustment, { action: "deducted", amount: RATE, originalAmount: RATE });
  assert.deepEqual(r.creditAdjustment, { action: "none", amount: 0 });
  assert.equal(env.adjustments.docs.length, 1);
  assert.equal(env.earnings.docs.length, 0, "trainer earns nothing");
  assert.equal((await env.users.findById("u1")).sessionsUsed, 0, "client NOT penalised");
  assert.ok(env.notes.some((n) => n.recipientRole === "user" && /No session day was deducted/.test(n.message)));
});

test("2/3/4. client joins at 11:10, 11:35 or 11:40 -> session is NOT cancelled, completes at the end, normal pay + 1 credit", async () => {
  for (const clientAt of ["11:10", "11:35", "11:40"]) {
    const env = makeEnv(); const svc = env.svc();
    const s = env.addSession();
    assert.equal((await join(svc, s._id, trainerActor, at("11:02"))).status, 200);
    assert.equal((await join(svc, s._id, userActor, at(clientAt))).status, 200, `client join ${clientAt}`);
    await svc.sweep(at("11:16")); // trainer deadline passes: trainer joined, so nothing happens
    await svc.sweep(at("11:44"));
    assert.equal((await get(env, s._id)).status, "Scheduled", "still running");
    await svc.sweep(at("11:45", 1));
    const r = await get(env, s._id);
    assert.equal(r.status, "Completed");
    assert.equal(r.completedBy, "attendance");
    assert.equal(r.salaryAdjustment.action, "paid");
    assert.equal(r.creditAdjustment.action, "deducted");
    assert.equal(env.earnings.docs.length, 1);
    assert.equal((await env.users.findById("u1")).sessionsUsed, 1);
  }
});

test("4b. client cannot join after the scheduled end", async () => {
  const env = makeEnv(); const svc = env.svc();
  const s = env.addSession();
  await join(svc, s._id, trainerActor, at("11:01"));
  const r = await join(svc, s._id, userActor, at("11:46"));
  assert.equal(r.status, 409);
  assert.equal(r.body.code, "ENDED");
  assert.equal((await get(env, s._id)).status, "Cancelled - Client No Show"); // settled immediately, not left dangling
});

test("5. trainer attends, client never joins -> Client No Show, trainer paid, exactly one credit deducted", async () => {
  const env = makeEnv(); const svc = env.svc();
  const s = env.addSession();
  await join(svc, s._id, trainerActor, at("10:58"));
  await svc.sweep(at("11:45", 1));
  const r = await get(env, s._id);
  assert.equal(r.status, "Cancelled - Client No Show");
  assert.equal(r.cancellationType, "client_no_show");
  assert.equal(r.clientAttendance, "absent");
  assert.deepEqual(r.salaryAdjustment, { action: "paid", amount: RATE, originalAmount: RATE });
  assert.deepEqual(r.creditAdjustment, { action: "deducted", amount: 1 });
  assert.equal(env.earnings.docs[0].earningType, "client_no_show");
  assert.equal(env.adjustments.docs.length, 0, "not classified as a trainer no-show");
  assert.equal((await env.users.findById("u1")).sessionsUsed, 1);
});

test("6. both attend -> Completed with normal salary and credit processing", async () => {
  const env = makeEnv(); const svc = env.svc();
  const s = env.addSession();
  await join(svc, s._id, trainerActor, at("11:00")); await join(svc, s._id, userActor, at("11:01"));
  await svc.sweep(at("11:50"));
  const r = await get(env, s._id);
  assert.equal(r.status, "Completed"); assert.equal(r.earning, RATE); assert.equal(r.sessionRate, RATE);
  assert.equal((await env.users.findById("u1")).sessionsUsed, 1);
});

test("7. repeated, overlapping and restarted sweeps never duplicate a deduction, payment or credit", async () => {
  const env = makeEnv();
  const a = env.addSession({ time: "11:00" }), b = env.addSession({ time: "13:00" }), c = env.addSession({ time: "15:00" });
  const svc = env.svc();
  await join(svc, b._id, trainerActor, at("13:00")); // b: trainer only -> client no-show
  await join(svc, c._id, trainerActor, at("15:00")); await join(svc, c._id, userActor, at("15:05")); // c: completes
  const late = at("16:00");
  await Promise.all([svc.sweep(late), svc.sweep(late), env.svc().sweep(late)]); // concurrent, incl. a "second server"
  for (let i = 0; i < 3; i++) await env.svc().sweep(at("16:00", 60 * i));       // dashboard-refresh / restart equivalents
  assert.equal((await get(env, a._id)).status, "Cancelled - Trainer No Show");
  assert.equal((await get(env, b._id)).status, "Cancelled - Client No Show");
  assert.equal((await get(env, c._id)).status, "Completed");
  assert.equal(env.adjustments.docs.length, 1);
  assert.equal(env.earnings.docs.length, 2);
  assert.equal((await env.users.findById("u1")).sessionsUsed, 2);
  assert.equal(env.notes.filter((n) => /Trainer Absent/.test(n.title)).length, 1, "one notification, not one per sweep");
});

test("10. legacy postponement statuses (feature removed) are evaluated like any other scheduled session", async () => {
  const env = makeEnv(); const svc = env.svc();
  const legacy = env.addSession({ status: "Postponement Requested" });
  const rescheduled = env.addSession({ status: "Rescheduled", time: "14:00" });
  await svc.sweep(at("11:10")); // inside the trainer's grace window: nothing happens yet
  assert.equal((await get(env, legacy._id)).status, "Postponement Requested");
  await svc.sweep(at("11:16")); // deadline passed with no trainer: normal trainer no-show, no special "awaiting admin" limbo
  assert.equal((await get(env, legacy._id)).status, "Cancelled - Trainer No Show");
  assert.equal((await get(env, rescheduled._id)).status, "Rescheduled", "a later legacy session is untouched until its own deadline");
  await svc.sweep(at("14:16"));
  assert.equal((await get(env, rescheduled._id)).status, "Cancelled - Trainer No Show");
});

test("late trainer join: deadline is enforced by the join endpoint itself, attempt recorded, client-present case flagged for Admin", async () => {
  const env = makeEnv(); const svc = env.svc();
  const s = env.addSession();
  assert.equal((await join(svc, s._id, userActor, at("11:10"))).status, 200); // client waiting
  const r = await join(svc, s._id, trainerActor, at("11:16"));
  assert.equal(r.status, 409); assert.equal(r.body.code, "TRAINER_NO_SHOW");
  const x = await get(env, s._id);
  assert.equal(x.status, "Cancelled - Trainer No Show");
  assert.ok(x.trainerLateJoinAttemptAt);
  assert.equal(x.needsAdminReview, true);
  assert.equal(x.clientAttendance, "joined");
  assert.equal(env.adjustments.docs.length, 1, "a single deduction - no conflicting double deduction");
  assert.equal((await env.users.findById("u1")).sessionsUsed, 0);
  // exactly at 11:15:00 is still on time
  const s2 = env.addSession({ time: "14:00" });
  assert.equal((await join(svc, s2._id, trainerActor, at("14:15", 0))).status, 200);
});

test("join rules: too early, missing link, wrong owner, cancelled session, idempotent re-join", async () => {
  const env = makeEnv(); const svc = env.svc();
  const s = env.addSession();
  assert.equal((await join(svc, s._id, trainerActor, at("10:49"))).body.code, "TOO_EARLY");
  assert.equal((await join(svc, s._id, { id: "someone", role: "trainer" }, at("11:00"))).status, 403);
  const nolink = env.addSession({ time: "13:00", meetingLink: "" });
  assert.equal((await join(svc, nolink._id, userActor, at("13:00"))).body.code, "NO_LINK");
  const first = await join(svc, s._id, trainerActor, at("11:00", 5));
  const again = await join(svc, s._id, trainerActor, at("11:20"));
  assert.equal(again.status, 200);
  assert.equal(String(again.body.trainerJoinedAt), String(first.body.trainerJoinedAt), "first join time is kept");
  await svc.sweep(at("11:50")); // client never came
  assert.equal((await join(svc, s._id, userActor, at("11:52"))).body.code, "CANCELLED");
});

test("manual completion needs both attendances (admin may override); cannot double-complete", async () => {
  const env = makeEnv(); const svc = env.svc();
  const s = env.addSession();
  assert.equal((await svc.completeManually({ sessionId: s._id, actor: trainerActor, now: at("11:30") })).body.code, "ATTENDANCE_REQUIRED");
  await join(svc, s._id, trainerActor, at("11:00")); await join(svc, s._id, userActor, at("11:02"));
  const [a, b] = await Promise.all([svc.completeManually({ sessionId: s._id, actor: trainerActor, now: at("11:30") }), svc.completeManually({ sessionId: s._id, actor: trainerActor, now: at("11:30") })]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  assert.equal(env.earnings.docs.length, 1); assert.equal((await env.users.findById("u1")).sessionsUsed, 1);
});

test("11. outcomes live in the database: a fresh service instance (restart) changes nothing, and crash recovery re-applies missing effects", async () => {
  const env = makeEnv();
  const s = env.addSession();
  await env.svc().sweep(at("11:30"));
  const snapshot = JSON.stringify(env.sessions.docs);
  await env.svc().sweep(at("11:31"));
  assert.equal(JSON.stringify(env.sessions.docs), snapshot);
  // simulate a crash right after the claim: outcome set, effects missing
  const s2 = env.addSession({ time: "13:00", status: "Cancelled - Trainer No Show", attendanceOutcome: "trainer_no_show", attendanceProcessedAt: at("13:16"), trainerAttendance: "absent" });
  await env.svc().sweep(at("13:20"));
  assert.equal((await get(env, s2._id)).salaryAdjustment.action, "deducted");
  assert.equal(env.adjustments.docs.length, 2);
  await env.svc().sweep(at("13:30"));
  assert.equal(env.adjustments.docs.length, 2, "reconcile is idempotent");
});

test("legacy sessions from before tracking are never auto-cancelled or penalised", async () => {
  const env = makeEnv();
  const s = env.addSession({ attendanceOutcome: "legacy_not_evaluated", needsAdminReview: true });
  await env.svc().sweep(at("20:00"));
  assert.equal((await get(env, s._id)).status, "Scheduled");
  assert.equal(env.adjustments.docs.length, 0);
  // ...but can still be completed by hand as before
  assert.equal((await env.svc().completeManually({ sessionId: s._id, actor: trainerActor, now: at("20:00") })).status, 200);
});
