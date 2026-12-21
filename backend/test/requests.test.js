import { test } from "node:test";
import assert from "node:assert/strict";
import { Collection } from "./fakeStore.js";
import { createTrainerRequests, requestState, statusSnapshot } from "../utils/trainerRequests.js";

// In-memory stand-ins for User / TrainerRequest. Proves the workflow rules (not the MongoDB driver).
const makeEnv = () => {
  const users = new Collection();
  const reqRows = new Collection();
  const Users = { findOneAndUpdate: (...a) => users.findOneAndUpdate(...a), findOne: (f) => users.findOne(f) };
  const Requests = {
    create: async (d) => {
      // mimics the partial unique index: one open request per user
      if (d.open && reqRows.docs.some((x) => x.userId === d.userId && x.open)) { const e = new Error("E11000"); e.code = 11000; throw e; }
      return reqRows.insert(d);
    },
    findOneAndUpdate: (...a) => reqRows.findOneAndUpdate(...a),
  };
  const svc = createTrainerRequests({ Users, Requests });
  users.insert({ _id: "u1", modality: "Meditation", assignedTrainerId: null, trainerAssignmentStatus: "none", accountStatus: "pending_payment" });
  users.insert({ _id: "u2", modality: "Meditation", assignedTrainerId: null, trainerAssignmentStatus: "none", accountStatus: "pending_payment" });
  return { users, reqRows, svc };
};
const T1 = { _id: "t1", modality: "Meditation" };
const T2 = { _id: "t2", modality: "Meditation" };
const u = (env, id) => env.users.findById(id);

test("choosing a trainer creates a PENDING request: the user is not yet an accepted client", async () => {
  const env = makeEnv();
  const r = await env.svc.request("u1", T1);
  assert.equal(r.ok, true);
  const user = await u(env, "u1");
  assert.equal(user.assignedTrainerId, "t1");
  assert.equal(requestState(user), "pending");
  assert.equal(env.reqRows.docs.length, 1);
  assert.equal(env.reqRows.docs[0].status, "pending");
});

test("a second request (double click / another trainer) is refused and creates no duplicate", async () => {
  const env = makeEnv();
  await env.svc.request("u1", T1);
  assert.equal((await env.svc.request("u1", T1)).ok, false);
  assert.equal((await env.svc.request("u1", T2)).ok, false);
  assert.equal(env.reqRows.docs.length, 1);
  assert.equal((await u(env, "u1")).assignedTrainerId, "t1");
});

test("only the requested trainer can accept; acceptance moves the user to accepted and is idempotent", async () => {
  const env = makeEnv();
  await env.svc.request("u1", T1);
  assert.equal((await env.svc.accept("t2", "u1")).ok, false, "a different trainer cannot accept");
  assert.equal(requestState(await u(env, "u1")), "pending");
  const a = await env.svc.accept("t1", "u1");
  assert.equal(a.ok, true);
  assert.equal(requestState(await u(env, "u1")), "accepted");
  assert.equal(env.reqRows.docs[0].status, "accepted");
  const again = await env.svc.accept("t1", "u1");
  assert.equal(again.ok, true); assert.equal(again.already, true);
  assert.equal(env.reqRows.docs.length, 1);
});

test("rejection releases the user (not an active client), keeps history, and lets them pick another trainer", async () => {
  const env = makeEnv();
  await env.svc.request("u1", T1);
  const rej = await env.svc.reject("t1", "u1", "Fully booked");
  assert.equal(rej.ok, true);
  const user = await u(env, "u1");
  assert.equal(requestState(user), "rejected", "the user is told their request was rejected");
  assert.equal(user.assignedTrainerId, null, "a rejected user is never listed as the trainer's client");
  assert.equal(env.reqRows.docs[0].status, "rejected");
  assert.equal(env.reqRows.docs[0].open, false);
  assert.equal(env.reqRows.docs[0].reason, "Fully booked");
  assert.equal((await env.svc.reject("t1", "u1")).ok, false, "cannot reject twice");
  assert.equal((await env.svc.accept("t1", "u1")).ok, false, "a rejected request can no longer be accepted");

  assert.equal((await env.svc.request("u1", T2)).ok, true, "free to choose another trainer");
  assert.equal(requestState(await u(env, "u1")), "pending");
  assert.equal(env.reqRows.docs.length, 2);
  assert.deepEqual(env.reqRows.docs.map((d) => d.status), ["rejected", "pending"]);
  assert.equal(env.users.docs.length, 2, "no duplicate user is ever created");
});

test("the user can be rejected repeatedly and keep choosing until a trainer accepts", async () => {
  const env = makeEnv();
  const T3 = { _id: "t3", modality: "Meditation" };
  await env.svc.request("u1", T1); await env.svc.reject("t1", "u1");
  await env.svc.request("u1", T2); await env.svc.reject("t2", "u1", "On leave");
  assert.equal(requestState(await u(env, "u1")), "rejected");
  await env.svc.request("u1", T3);
  assert.equal((await env.svc.accept("t3", "u1")).ok, true);
  const user = await u(env, "u1");
  assert.equal(requestState(user), "accepted");
  assert.equal(user.assignedTrainerId, "t3");
  assert.deepEqual(env.reqRows.docs.map((d) => d.status), ["rejected", "rejected", "accepted"]);
  assert.equal(env.reqRows.docs.filter((d) => d.open).length, 1, "only one live request at any time");
});

test("trainer request changes never touch registration, plan, payment or session credits", async () => {
  const env = makeEnv();
  // A user who has ALREADY PAID (plan, credits, active account) while their trainer request is still pending.
  env.users.insert({
    _id: "paid", modality: "Meditation", assignedTrainerId: null, trainerAssignmentStatus: "none",
    accountStatus: "active", paymentStatus: "successful", activePlanId: "plan7", sessionsIncluded: 7, sessionsUsed: 2,
  });
  const snapshot = async () => {
    const x = await u(env, "paid");
    return { accountStatus: x.accountStatus, paymentStatus: x.paymentStatus, activePlanId: x.activePlanId, sessionsIncluded: x.sessionsIncluded, sessionsUsed: x.sessionsUsed, modality: x.modality };
  };
  const before = await snapshot();

  await env.svc.request("paid", T1);                 // pending
  assert.deepEqual(await snapshot(), before);
  await env.svc.reject("t1", "paid", "Full");        // rejected
  assert.equal(requestState(await u(env, "paid")), "rejected");
  assert.deepEqual(await snapshot(), before, "rejection must not reset payment or the plan");
  await env.svc.request("paid", T2);                 // select another trainer
  assert.deepEqual(await snapshot(), before);
  await env.svc.accept("t2", "paid");                // accepted later
  assert.deepEqual(await snapshot(), before, "paid user keeps plan and credits through the whole cycle");
  assert.equal((await u(env, "paid")).assignedTrainerId, "t2");
});

test("an unpaid user's pending or rejected request leaves payment untouched (so payment is never blocked by it)", async () => {
  const env = makeEnv();
  await env.svc.request("u1", T1);
  let user = await u(env, "u1");
  assert.deepEqual(statusSnapshot(user), { trainerRequestStatus: "pending", registrationStatus: "registered", paymentStatus: "none" });
  await env.svc.reject("t1", "u1");
  user = await u(env, "u1");
  assert.deepEqual(statusSnapshot(user), { trainerRequestStatus: "rejected", registrationStatus: "registered", paymentStatus: "none" });
});

test("an accepted client can no longer be rejected or re-requested", async () => {
  const env = makeEnv();
  await env.svc.request("u1", T1); await env.svc.accept("t1", "u1");
  assert.equal((await env.svc.reject("t1", "u1")).ok, false);
  assert.equal((await env.svc.request("u1", T2)).ok, false);
  assert.equal((await env.svc.withdraw("u1")).ok, false);
  assert.equal(requestState(await u(env, "u1")), "accepted");
});

test("the user can withdraw a pending request and choose again", async () => {
  const env = makeEnv();
  await env.svc.request("u1", T1);
  assert.equal((await env.svc.withdraw("u1")).ok, true);
  assert.equal(requestState(await u(env, "u1")), "none");
  assert.equal(env.reqRows.docs[0].status, "cancelled");
  assert.equal((await env.svc.request("u1", T2)).ok, true);
});

test("requests of different users stay independent", async () => {
  const env = makeEnv();
  await env.svc.request("u1", T1); await env.svc.request("u2", T1);
  await env.svc.accept("t1", "u2");
  assert.equal(requestState(await u(env, "u1")), "pending");
  assert.equal(requestState(await u(env, "u2")), "accepted");
});

test("legacy users (trainer assigned before statuses existed) count as accepted", () => {
  assert.equal(requestState({ assignedTrainerId: "t1", trainerAssignmentStatus: "none" }), "accepted");
  assert.equal(requestState({ assignedTrainerId: "t1", trainerAssignmentStatus: "pending" }), "pending");
  assert.equal(requestState({ assignedTrainerId: null, trainerAssignmentStatus: "none" }), "none");
  assert.equal(requestState({ assignedTrainerId: null, trainerAssignmentStatus: "rejected" }), "rejected");
  assert.equal(requestState({ assignedTrainerId: "t1", trainerAssignmentStatus: "accepted" }), "accepted");
});

test("statusSnapshot keeps trainer request, registration and payment as three independent statuses", () => {
  const paidRejected = { assignedTrainerId: null, trainerAssignmentStatus: "rejected", accountStatus: "active", paymentStatus: "successful" };
  assert.deepEqual(statusSnapshot(paidRejected), { trainerRequestStatus: "rejected", registrationStatus: "active", paymentStatus: "successful" });
  const paidPending = { assignedTrainerId: "t1", trainerAssignmentStatus: "pending", accountStatus: "active", paymentStatus: "successful" };
  assert.deepEqual(statusSnapshot(paidPending), { trainerRequestStatus: "pending", registrationStatus: "active", paymentStatus: "successful" });
  assert.deepEqual(statusSnapshot({ accountStatus: "suspended", paymentStatus: "failed" }), { trainerRequestStatus: "none", registrationStatus: "suspended", paymentStatus: "failed" });
  assert.deepEqual(statusSnapshot(null), { trainerRequestStatus: "none", registrationStatus: "registered", paymentStatus: "none" });
});
