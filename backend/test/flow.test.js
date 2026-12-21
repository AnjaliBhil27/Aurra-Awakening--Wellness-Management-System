import { test } from "node:test";
import assert from "node:assert/strict";
process.env.JWT_SECRET = "test-secret";
import { Collection } from "./fakeStore.js";
import User from "../models/User.js";
import Trainer from "../models/Trainer.js";
import TrainerRequest from "../models/TrainerRequest.js";
import Notification from "../models/Notification.js";
import Plan from "../models/Plan.js";
import Payment from "../models/Payment.js";
import { registerUser, listTrainersForRegistration } from "../controllers/authController.js";
import { selectTrainer, getMyTrainerRequest, rejectClient, acceptClient, getAvailableTrainers } from "../controllers/userController.js";
import { createPaymentOrder } from "../controllers/paymentController.js";

// End-to-end run of the real controllers against in-memory stand-ins for the Mongoose models (no database needed).
// It proves the request/response wiring and business rules, not the MongoDB driver.
// Query stand-in: chainable, and populate(path) swaps the id at `path` for the matching trainer document.
let TRAINERS = null;
const withTrainer = (row, path) => (row && row[path] && TRAINERS.docs.find((t) => t._id === row[path]) ? { ...row, [path]: TRAINERS.docs.find((t) => t._id === row[path]) } : row);
const pop = (v, path) => (Array.isArray(v) ? v.map((r) => withTrainer(r, path)) : withTrainer(v, path));
const qp = (v) => { const p = Promise.resolve(v); for (const m of ["select", "sort", "limit", "lean"]) p[m] = () => qp(v); p.populate = (path) => qp(Promise.resolve(v).then((x) => pop(x, path))); return p; };
const q = (v) => { const p = Promise.resolve(v); for (const m of ["select", "populate", "sort", "limit", "lean"]) p[m] = () => q(v); return p; };
const hex = (n) => String(n).padStart(24, "0");
const avail = { workingDays: ["Mon", "Tue", "Wed", "Thu", "Fri"], startTime: "09:00", endTime: "18:00", breakStart: "13:00", breakEnd: "14:00", blockedDates: [], slots: [], slotsConfigured: false };

const setup = () => {
  const users = new Collection(), trainers = new Collection(), reqs = new Collection(), notes = new Collection(), plans = new Collection(), pays = new Collection();
  const mk = (id, name, modality, status = "active") => trainers.insert({ _id: hex(id), fullName: name, modality, status, bio: "", profilePhoto: "", availability: avail });
  mk(1, "Ananya", "Meditation"); mk(2, "Rohan", "Meditation"); mk(3, "Inactive Ira", "Meditation", "inactive"); mk(4, "Yogi Yash", "Dynamic Yoga & Pranayama");
  plans.insert({ _id: hex(90), name: "7-Day", price: 4999, sessionCount: 7, modality: "All", status: "active" });

  TRAINERS = trainers;
  Object.assign(User, {
    findOne: (f) => q(users.findOne(f)),
    create: async (d) => users.insert({ trainerAssignmentStatus: "none", paymentStatus: "none", ...d, _id: hex(100 + users.docs.length) }),
    findById: (id) => qp(users.findById(id)),
    findOneAndUpdate: (...a) => users.findOneAndUpdate(...a),
    findByIdAndUpdate: async (id, u) => users.findOneAndUpdate({ _id: id }, { $set: u }),
  });
  Object.assign(Trainer, {
    findById: (id) => q(trainers.findById(id)),
    find: (f) => q(trainers.docs.filter((t) => t.modality === f.modality && t.status === f.status && !(f._id?.$nin || []).includes(t._id))),
  });
  Object.assign(TrainerRequest, {
    create: async (d) => {
      if (d.open && reqs.docs.some((x) => x.userId === d.userId && x.open)) { const e = new Error("dup"); e.code = 11000; throw e; }
      return reqs.insert(d);
    },
    findOneAndUpdate: (...a) => reqs.findOneAndUpdate(...a),
    find: (f) => qp(reqs.docs.filter((r) => r.userId === f.userId && (!f.status || r.status === f.status))),
    exists: async (f) => reqs.docs.some((r) => r.userId === f.userId && r.trainerId === f.trainerId && r.status === f.status) || null,
  });
  Object.assign(Notification, { create: async (d) => notes.insert(d) });
  Object.assign(Plan, { findById: async (id) => plans.findById(id) });
  Object.assign(Payment, { findOne: async () => null, create: async (d) => pays.insert(d) });
  return { users, trainers, reqs, notes, pays };
};
const call = async (fn, { body = {}, query = {}, user, params = {} } = {}) => {
  const out = { status: 200, body: null };
  const res = { status(c) { out.status = c; return this; }, json(b) { out.body = b; return this; } };
  await fn({ body, query, user, params }, res);
  return out;
};
const form = (trainerId) => ({ ...base, trainerId });
const base = ({ fullName: "Asha", email: "asha@x.com", mobile: "+91 98765 43210", modality: "Meditation", password: "secret1", confirmPassword: "secret1" });

// New journey: Register -> Choose Trainer -> Plan -> Payment. Registration no longer carries a trainer.
const regAndPick = async (trainerId) => {
  const r = await call(registerUser, { body: form() });
  const uid = r.body.user.id;
  const sel = await call(selectTrainer, { user: { id: uid }, body: { trainerId } });
  return { r, uid, sel };
};

test("registration only saves the user (unpaid, no trainer); trainer selection then plan order follow", async () => {
  const env = setup();
  const r = await call(registerUser, { body: form(hex(1)) }); // a trainerId in the body is ignored
  assert.equal(r.status, 201);
  assert.equal(r.body.redirectTo, "/select-trainer");
  assert.equal(r.body.trainerRequest.sent, false);
  assert.equal(r.body.user.accountStatus, "pending_payment", "no active dashboard before payment");
  assert.equal(r.body.user.paymentStatus, "none");
  assert.equal(env.users.docs.length, 1);
  assert.equal(env.reqs.docs.length, 0, "no trainer request until the user picks a trainer");

  const uid = env.users.docs[0]._id;
  const sel = await call(selectTrainer, { user: { id: uid }, body: { trainerId: hex(1) } });
  assert.equal(sel.status, 201);
  assert.equal(env.reqs.docs[0].status, "pending");
  assert.equal(env.users.docs[0].assignedTrainerId, hex(1), "selected trainer saved against the registration");
  assert.ok(env.notes.docs.some((n) => n.recipientRole === "trainer" && n.type === "client_request"), "trainer is notified");

  const st = await call(getMyTrainerRequest, { user: { id: uid, role: "user" } });
  assert.equal(st.body.trainerRequestStatus, "pending");
  assert.equal(st.body.canPay, true, "a pending request does not block payment");

  const order = await call(createPaymentOrder, { body: { planId: hex(90) }, user: { id: uid } });
  assert.equal(order.status, 201, "payment order is created while the trainer request is still pending");
  assert.equal(order.body.payment.status, "pending");
  assert.equal(order.body.payment.amount, 4999, "amount comes from the plan in the database");
});

test("trainer selection refuses ineligible trainers (inactive, other modality, missing) and saves nothing", async () => {
  const env = setup();
  const r = await call(registerUser, { body: form() });
  const uid = r.body.user.id;
  for (const id of [hex(3) /* inactive */, hex(4) /* other modality */, hex(77) /* missing */, "nope"]) {
    const x = await call(selectTrainer, { user: { id: uid }, body: { trainerId: id } });
    assert.ok(x.status >= 400 && x.status < 500, `trainer ${id} should be refused, got ${x.status}`);
  }
  assert.equal(env.reqs.docs.length, 0);
  assert.equal(env.users.docs[0].assignedTrainerId ?? null, null);
});

test("public registration list shows only active trainers of the modality, with no private fields", async () => {
  setup();
  const r = await call(listTrainersForRegistration, { query: { modality: "Meditation" } });
  assert.deepEqual(r.body.trainers.map((t) => t.fullName).sort(), ["Ananya", "Rohan"]);
  assert.deepEqual(Object.keys(r.body.trainers[0]).sort(), ["_id", "bio", "certifications", "experience", "fullName", "languages", "modality", "profilePhoto", "qualifications", "specialization"]);
  for (const k of ["email", "mobile", "sessionRate", "availability", "passwordHash"]) assert.equal(k in r.body.trainers[0], false, `${k} must not be public`);
  assert.equal((await call(listTrainersForRegistration, { query: { modality: "Nope" } })).status, 400);
});

test("rejection -> notice -> Select Another Trainer -> new request; same user, payment untouched; repeatable", async () => {
  const env = setup();
  const { uid } = await regAndPick(hex(1));
  // user pays while pending (simulate verified payment result on the user record)
  Object.assign(env.users.docs[0], { accountStatus: "active", paymentStatus: "successful", activePlanId: hex(90), sessionsIncluded: 7, sessionsUsed: 0 });
  const paid = { accountStatus: "active", paymentStatus: "successful", activePlanId: hex(90), sessionsIncluded: 7 };
  const stillPaid = () => { const u = env.users.docs[0]; for (const [k, v] of Object.entries(paid)) assert.equal(u[k], v, k); };

  // Trainer 1 rejects
  const rej = await call(rejectClient, { params: { id: uid }, body: { reason: "Fully booked" }, user: { id: hex(1), role: "trainer" } });
  assert.equal(rej.body.status, "rejected");
  let st = await call(getMyTrainerRequest, { user: { id: uid } });
  assert.equal(st.body.trainerRequestStatus, "rejected");
  assert.equal(st.body.lastRejection.trainerName, "Ananya");
  assert.equal(st.body.lastRejection.reason, "Fully booked");
  assert.equal(st.body.canSelectTrainer, true);
  assert.ok(env.notes.docs.some((n) => n.recipientRole === "user" && n.type === "trainer_rejected"), "rejection notification in user's dashboard");
  stillPaid();

  // Available list excludes the trainer who declined, inactive ones and other modalities
  const list = await call(getAvailableTrainers, { user: { id: uid }, query: {} });
  assert.deepEqual(list.body.trainers.map((t) => t.fullName), ["Rohan"]);
  // The declined trainer cannot be re-selected even by calling the API directly
  assert.equal((await call(selectTrainer, { user: { id: uid }, body: { trainerId: hex(1) } })).status, 409);
  assert.equal((await call(selectTrainer, { user: { id: uid }, body: { trainerId: hex(4) } })).status, 400, "other modality refused");

  // Select another trainer
  const sel = await call(selectTrainer, { user: { id: uid }, body: { trainerId: hex(2) } });
  assert.equal(sel.status, 201);
  assert.equal(sel.body.trainerRequestStatus, "pending");
  assert.equal(env.users.docs.length, 1, "no duplicate registration");
  assert.deepEqual(env.reqs.docs.map((r) => r.status), ["rejected", "pending"]);
  assert.equal((await call(selectTrainer, { user: { id: uid }, body: { trainerId: hex(2) } })).status, 409, "duplicate request refused");
  stillPaid();

  // Rejected again, then a later acceptance
  await call(rejectClient, { params: { id: uid }, body: {}, user: { id: hex(2), role: "trainer" } });
  assert.equal((await call(getMyTrainerRequest, { user: { id: uid } })).body.trainerRequestStatus, "rejected");
  assert.equal((await call(getAvailableTrainers, { user: { id: uid }, query: {} })).body.trainers.length, 0, "everyone declined: nobody left, nothing breaks");
  stillPaid();
});

test("accepted later: trainer assignment is updated and the pending payment flow is unaffected", async () => {
  const env = setup();
  const { uid } = await regAndPick(hex(2));
  const ok = await call(acceptClient, { params: { id: uid }, user: { id: hex(2), role: "trainer" } });
  assert.equal(ok.body.trainerAssignmentStatus, "accepted");
  const st = await call(getMyTrainerRequest, { user: { id: uid } });
  assert.equal(st.body.trainerRequestStatus, "accepted");
  assert.equal(st.body.trainer.fullName, "Rohan");
  assert.equal(st.body.canSelectTrainer, false, "an accepted trainer cannot be swapped");
  assert.equal((await call(selectTrainer, { user: { id: uid }, body: { trainerId: hex(1) } })).status, 409);
});
