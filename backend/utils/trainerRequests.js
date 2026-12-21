// Trainer request workflow (single place for every state change):
//
//   user picks trainer -> request(pending) -> trainer accepts -> accepted
//                                          \-> trainer rejects -> rejected  (user may pick another trainer, any time)
//                                          \-> user withdraws  -> none      (user may pick another trainer)
//
// The trainer request is INDEPENDENT of registration and payment: a pending or rejected request never blocks
// plan selection or payment, and none of these transitions ever touches paymentStatus, accountStatus, the plan or
// the session credits. A user keeps everything they paid for while they look for a trainer who accepts them.
//
// The live state sits on the User (assignedTrainerId + trainerAssignmentStatus) so every dashboard reads one
// source of truth; the TrainerRequest collection records the history. Every transition is a conditional,
// atomic update, so double clicks / concurrent requests can neither create duplicates nor skip a step.
// The collections are injected so the rules can be tested without a database (see test/requests.test.js).

// Effective state of a user's trainer relationship: none | pending | accepted | rejected.
// A rejected user has NO assigned trainer (so trainers never list them as a client) but keeps the "rejected"
// marker until they choose again. Legacy users who were assigned before the status field existed have a
// trainer and status "none": they are accepted.
export const requestState = (u) => {
  if (!u) return "none";
  if (!u.assignedTrainerId) return u.trainerAssignmentStatus === "rejected" ? "rejected" : "none";
  return u.trainerAssignmentStatus === "pending" ? "pending" : "accepted";
};

// The three independent statuses every dashboard shows. They are derived from separate stored fields
// (trainerAssignmentStatus, accountStatus, paymentStatus), so changing one never changes another.
//   trainerRequestStatus : none | pending | accepted | rejected
//   registrationStatus   : registered (saved, awaiting first payment) | active (paid, dashboard unlocked) | suspended
//   paymentStatus        : none | pending | successful | failed
export const statusSnapshot = (u) => ({
  trainerRequestStatus: requestState(u),
  registrationStatus: u?.accountStatus === "active" ? "active" : u?.accountStatus === "suspended" ? "suspended" : "registered",
  paymentStatus: u?.paymentStatus || "none",
});

export const createTrainerRequests = ({ Users, Requests }) => {
  const closeOpen = (userId, set) => Requests.findOneAndUpdate({ userId, open: true }, { $set: set }, { new: true });

  // User (or Admin, as a fallback) asks `trainer` to take the user on. Works for a user with no trainer yet and for a
  // user whose previous request was rejected or withdrawn: the SAME user record is updated (no new registration), the
  // old row stays in the history and a new pending row is opened for the new trainer.
  const request = async (userId, trainer, now = new Date()) => {
    const claimed = await Users.findOneAndUpdate(
      { _id: userId, assignedTrainerId: null },
      {
        $set: { assignedTrainerId: trainer._id, trainerAssignmentStatus: "pending", trainerAssignedAt: now, modality: trainer.modality },
        $unset: { trainerAcceptedAt: 1 },
      },
      { new: true }
    );
    if (!claimed) return { ok: false, code: "ALREADY_REQUESTED" };
    try {
      await Requests.create({ userId, trainerId: trainer._id, modality: trainer.modality, status: "pending", open: true, requestedAt: now });
    } catch (e) {
      if (e.code !== 11000) throw e;
      // A stale open row already exists for this user: reuse it instead of creating a duplicate.
      await closeOpen(userId, { trainerId: trainer._id, modality: trainer.modality, status: "pending", requestedAt: now, respondedAt: null, reason: "" });
    }
    return { ok: true, user: claimed };
  };

  // Trainer accepts a pending request.
  const accept = async (trainerId, userId, now = new Date()) => {
    const user = await Users.findOneAndUpdate(
      { _id: userId, assignedTrainerId: trainerId, trainerAssignmentStatus: "pending" },
      { $set: { trainerAssignmentStatus: "accepted", trainerAcceptedAt: now } },
      { new: true }
    );
    if (!user) {
      const already = await Users.findOne({ _id: userId, assignedTrainerId: trainerId, trainerAssignmentStatus: "accepted" });
      return already ? { ok: true, already: true, user: already } : { ok: false, code: "NOT_FOUND" };
    }
    const row = await closeOpen(userId, { trainerId, status: "accepted", open: true, respondedAt: now });
    if (!row) await Requests.create({ userId, trainerId, modality: user.modality, status: "accepted", open: true, requestedAt: user.trainerAssignedAt || now, respondedAt: now });
    return { ok: true, user };
  };

  // Trainer rejects a pending request. The user is released (and flagged "rejected" so their dashboard can tell them)
  // and can choose someone else. Payment, plan and credits are not touched.
  const reject = async (trainerId, userId, reason = "", now = new Date()) => {
    const before = await Users.findOneAndUpdate(
      { _id: userId, assignedTrainerId: trainerId, trainerAssignmentStatus: "pending" },
      { $set: { assignedTrainerId: null, trainerAssignmentStatus: "rejected" }, $unset: { trainerAssignedAt: 1, trainerAcceptedAt: 1 } },
      { new: false }
    );
    if (!before) return { ok: false, code: "NOT_FOUND" };
    const row = await Requests.findOneAndUpdate(
      { userId, trainerId, open: true },
      { $set: { status: "rejected", open: false, respondedAt: now, reason } },
      { new: true }
    );
    if (!row) await Requests.create({ userId, trainerId, modality: before.modality, status: "rejected", open: false, requestedAt: before.trainerAssignedAt || now, respondedAt: now, reason });
    return { ok: true, user: before };
  };

  // User withdraws their own pending request.
  const withdraw = async (userId, now = new Date()) => {
    const before = await Users.findOneAndUpdate(
      { _id: userId, trainerAssignmentStatus: "pending", assignedTrainerId: { $ne: null } },
      { $set: { assignedTrainerId: null, trainerAssignmentStatus: "none" }, $unset: { trainerAssignedAt: 1, trainerAcceptedAt: 1 } },
      { new: false }
    );
    if (!before) return { ok: false, code: "NOT_PENDING" };
    await closeOpen(userId, { status: "cancelled", open: false, respondedAt: now });
    return { ok: true, user: before };
  };

  return { request, accept, reject, withdraw };
};
