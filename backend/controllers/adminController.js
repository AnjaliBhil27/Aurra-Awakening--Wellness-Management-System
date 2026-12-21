import User from "../models/User.js";
import Trainer from "../models/Trainer.js";
import Payment from "../models/Payment.js";
import Session from "../models/Session.js";
import Plan from "../models/Plan.js";
import Notification from "../models/Notification.js";
import TrainerRequest from "../models/TrainerRequest.js";
import { requestState, statusSnapshot } from "../utils/trainerRequests.js";
import { trainerRequests } from "../utils/trainerRequestsService.js";
import { listSelectableTrainers } from "../utils/trainerCatalog.js";
import { CANCELLED_STATUSES, TRAINER_NO_SHOW, CLIENT_NO_SHOW } from "../utils/sessionStatus.js";

export const getDashboardOverview = async (req, res) => {
  const [totalUsers, totalTrainers, successfulPayments, upcomingSessions, completedSessions, pendingBookings, activePlans] =
    await Promise.all([
      User.countDocuments(),
      Trainer.countDocuments(),
      Payment.countDocuments({ status: "successful" }),
      Session.countDocuments({ status: { $in: ["Scheduled", "Confirmed", "Rescheduled", "Postponement Approved", "Postponement Requested"] } }), // legacy statuses still count as upcoming
      Session.countDocuments({ status: "Completed" }),
      Session.countDocuments({ status: "Pending" }),
      Plan.countDocuments({ status: "active" }),
    ]);

  const [cancelledSessions, trainerNoShows, clientNoShows, needsReview, assignedUsers, pendingClientRequests, rejectedClientRequests, creditRows] = await Promise.all([
    Session.countDocuments({ status: { $in: CANCELLED_STATUSES } }),
    Session.countDocuments({ status: TRAINER_NO_SHOW }),
    Session.countDocuments({ status: CLIENT_NO_SHOW }),
    Session.countDocuments({ needsAdminReview: true }),
    User.countDocuments({ assignedTrainerId: { $ne: null }, trainerAssignmentStatus: { $ne: "pending" } }), // accepted only
    User.countDocuments({ assignedTrainerId: { $ne: null }, trainerAssignmentStatus: "pending" }),
    TrainerRequest.countDocuments({ status: "rejected" }),
    User.find().select("sessionsIncluded sessionsUsed").lean(),
  ]);
  const totalCredits = creditRows.reduce((a, u) => a + (u.sessionsIncluded || 0), 0);
  const usedCredits = creditRows.reduce((a, u) => a + (u.sessionsUsed || 0), 0);

  // Extra data for the Overview page: money collected, who still needs attention, and the latest activity.
  const [revenueRows, usersNeedingTrainer, usersAwaitingPayment, failedPayments, pendingRequests, recentPayments] = await Promise.all([
    Payment.aggregate([{ $match: { status: "successful" } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
    User.countDocuments({ assignedTrainerId: null, trainerAssignmentStatus: "rejected" }),
    User.countDocuments({ accountStatus: "pending_payment" }),
    Payment.countDocuments({ status: "failed" }),
    TrainerRequest.find({ status: "pending" }).sort({ requestedAt: -1 }).limit(5)
      .populate("userId", "fullName email modality paymentStatus accountStatus").populate("trainerId", "fullName trainerId").lean(),
    Payment.find().sort({ createdAt: -1 }).limit(5).populate("userId", "fullName email").populate("planId", "name").lean(),
  ]);

  res.json({
    revenue: revenueRows[0]?.total || 0,
    usersNeedingTrainer,
    usersAwaitingPayment,
    failedPayments,
    pendingRequests,
    recentPayments,
    cancelledSessions, trainerNoShows, clientNoShows, needsReview,
    assignedUsers,
    pendingClientRequests,
    rejectedClientRequests,
    totalCredits,
    usedCredits,
    remainingCredits: Math.max(totalCredits - usedCredits, 0),
    totalUsers,
    totalTrainers,
    successfulPayments,
    upcomingSessions,
    completedSessions,
    pendingBookings,
    activePlans,
  });
};

// Per-user credit + session breakdown, always computed from live data.
const sessionBreakdown = async (userIds) => {
  const rows = await Session.aggregate([
    { $match: { userId: { $in: userIds } } },
    { $group: { _id: { u: "$userId", s: "$status", v: "$bookedVia" }, n: { $sum: 1 } } },
  ]);
  const map = {};
  for (const r of rows) {
    const k = String(r._id.u);
    const m = (map[k] ||= { upcoming: 0, completed: 0, cancelled: 0, reserved: 0 });
    const st = r._id.s;
    if (st === "Completed") m.completed += r.n;
    else if (CANCELLED_STATUSES.includes(st)) m.cancelled += r.n;
    else {
      m.upcoming += r.n;
      if (r._id.v === "user") m.reserved += r.n;
    }
  }
  return map;
};
const withCredits = (u, map) => {
  const b = map[String(u._id)] || { upcoming: 0, completed: 0, cancelled: 0, reserved: 0 };
  const total = u.sessionsIncluded || 0, used = u.sessionsUsed || 0;
  return { ...u, credits: { total, used, remaining: Math.max(total - used, 0), ...b } };
};

export const getAllUsers = async (req, res) => {
  const users = await User.find()
    .select("-passwordHash")
    .populate("activePlanId")
    .populate("assignedTrainerId", "fullName email mobile gender modality specialization experience trainerId")
    .sort({ createdAt: -1 })
    .lean();
  const map = await sessionBreakdown(users.map((u) => u._id));
  const rejected = await TrainerRequest.find({ userId: { $in: users.map((u) => u._id) }, status: "rejected" })
    .sort({ respondedAt: -1 }).populate("trainerId", "fullName").lean();
  const lastRejection = {};
  for (const r of rejected) lastRejection[String(r.userId)] ||= { trainerName: r.trainerId?.fullName || "A trainer", reason: r.reason || "", respondedAt: r.respondedAt };
  // trainerRequestStatus / registrationStatus / paymentStatus are three independent fields (see statusSnapshot).
  res.json(users.map((u) => ({ ...withCredits(u, map), ...statusSnapshot(u), lastRejection: lastRejection[String(u._id)] || null })));
};

// ADMIN: every trainer request with its current status (pending / accepted / rejected / withdrawn).
// Read-only: the trainer decides; Admin sees the same state the user and trainer see.
export const getTrainerRequests = async (req, res) => {
  const filter = {};
  if (["pending", "accepted", "rejected", "cancelled"].includes(req.query.status)) filter.status = req.query.status;
  const rows = await TrainerRequest.find(filter)
    .sort({ requestedAt: -1 })
    .populate("userId", "fullName email modality accountStatus paymentStatus")
    .populate("trainerId", "fullName trainerId modality")
    .lean();
  res.json(rows);
};

export const getUserById = async (req, res) => {
  const user = await User.findById(req.params.id)
    .select("-passwordHash")
    .populate("activePlanId")
    .populate("assignedTrainerId", "fullName email mobile gender modality specialization experience trainerId");
  if (!user) return res.status(404).json({ message: "User not found" });
  const sessions = await Session.find({ userId: user._id }).populate("trainerId", "fullName");
  const payments = await Payment.find({ userId: user._id }).populate("planId");
  const map = await sessionBreakdown([user._id]);
  res.json({ user: { ...withCredits(user.toObject(), map), ...statusSnapshot(user) }, sessions, payments });
};

// ADMIN: list only trainers whose modality matches this user's selected modality.
// Used to populate the "Assign Trainer" dropdown so an incompatible trainer
// can never even be shown, let alone selected.
export const getEligibleTrainersForUser = async (req, res) => {
  const user = await User.findById(req.params.id).select("modality");
  if (!user) return res.status(404).json({ message: "User not found" });
  // Same rule the user sees: active, bookable, and not a trainer who already declined this user.
  const trainers = await listSelectableTrainers(user.modality, user._id);
  res.json({ modality: user.modality, trainers: trainers.map((t) => ({ _id: t._id, fullName: t.fullName, modality: t.modality })) });
};

// ADMIN: assign a trainer to a user. Re-validates modality compatibility
// server-side so this can never be bypassed via a direct API call.
export const assignTrainer = async (req, res) => {
  const { trainerId } = req.body;
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: "User not found" });
  if (!trainerId) return res.status(400).json({ message: "trainerId is required" });

  const trainer = await Trainer.findById(trainerId);
  if (!trainer) return res.status(404).json({ message: "Trainer not found" });

  if (trainer.modality !== user.modality) {
    return res.status(400).json({
      message: `Trainer modality (${trainer.modality}) does not match user's selected modality (${user.modality})`,
    });
  }
  if (trainer.status !== "active") {
    return res.status(400).json({ message: "Trainer is not active" });
  }

  // Trainer choice is made by the USER. Admin can only fill the gap for a user who has no live request (never chose, or
  // was rejected / withdrew); it creates a normal PENDING request (the trainer still has to accept) and a pending or
  // accepted request / assignment is never replaced. Payment and plan are untouched. A trainer who already declined
  // this user cannot be assigned again.
  const state = requestState(user);
  if (state === "pending" || state === "accepted") {
    return res.status(409).json({ message: "This user already has a trainer request or assignment and it cannot be changed." });
  }
  if (await TrainerRequest.exists({ userId: user._id, trainerId: trainer._id, status: "rejected" })) {
    return res.status(409).json({ message: "This trainer has already declined this user. Please choose another trainer." });
  }
  const claimed = await trainerRequests.request(user._id, trainer);
  if (!claimed.ok) return res.status(409).json({ message: "This user has just chosen a trainer. Assignment cannot be changed." });

  await Notification.create({
    recipientId: user._id,
    recipientRole: "user",
    title: "Trainer Request Sent",
    message: `${trainer.fullName} has been requested as your ${trainer.modality} trainer. Your payment does not depend on their reply.`,
    type: "trainer_assigned",
  });
  await Notification.create({
    recipientId: trainer._id,
    recipientRole: "trainer",
    title: "New Client Request",
    message: `${user.fullName} has been referred to you as a ${trainer.modality} client. Please accept or reject the request.`,
    type: "client_request",
  });

  const populated = await User.findById(user._id)
    .select("-passwordHash")
    .populate("assignedTrainerId", "fullName email mobile gender modality specialization experience trainerId");
  res.json(populated);
};
