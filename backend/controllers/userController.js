import User from "../models/User.js";
import Session from "../models/Session.js";
import Trainer from "../models/Trainer.js";
import Notification from "../models/Notification.js";
import TrainerRequest from "../models/TrainerRequest.js";
import { getCreditSummary } from "../utils/credits.js";
import { MODALITIES, isValidModality } from "../utils/modalities.js";
import { requestState, statusSnapshot } from "../utils/trainerRequests.js";
import { trainerRequests, sendTrainerRequest } from "../utils/trainerRequestsService.js";
import { TRAINER_PROFILE_FIELDS, publicTrainer, listSelectableTrainers, checkTrainerEligibility } from "../utils/trainerCatalog.js";

// TRAINER: view an authorized client's basic profile + goals
export const getClientForTrainer = async (req, res) => {
  const { id } = req.params;
  const authorized =
    (await Session.exists({ trainerId: req.user.id, userId: id })) ||
    (await User.exists({ _id: id, assignedTrainerId: req.user.id }));
  if (!authorized) return res.status(403).json({ message: "This client is not assigned to you" });
  const user = await User.findById(id).select("-passwordHash").populate("activePlanId");
  if (!user) return res.status(404).json({ message: "Client not found" });

  // Defense in depth: even if a session relationship exists, never expose a
  // client whose modality no longer matches this trainer's modality.
  const trainer = await Trainer.findById(req.user.id).select("modality");
  if (!trainer || trainer.modality !== user.modality) {
    return res.status(403).json({ message: "This client is not in your modality" });
  }

  res.json(user);
};

// TRAINER: list clients assigned to them, for booking a new session.
// A trainer can never list another trainer's clients by changing the
// :trainerId in the URL — only admins may query an arbitrary trainerId.
export const getAssignedClients = async (req, res) => {
  const { trainerId } = req.params;
  if (req.user.role === "trainer" && trainerId !== req.user.id) {
    return res.status(403).json({ message: "Forbidden: cannot access another trainer's clients" });
  }
  const trainer = await Trainer.findById(trainerId).select("modality");
  if (!trainer) return res.status(404).json({ message: "Trainer not found" });

  const users = await User.find({
    assignedTrainerId: trainerId,
    modality: trainer.modality,
    accountStatus: "active",
    trainerAssignmentStatus: { $ne: "pending" }, // accepted clients only
  }).select("fullName email mobile modality sessionsIncluded sessionsUsed");

  res.json(users);
};

// If the current subscription has expired and a next one was purchased, roll it over.
const rolloverPlan = async (userId) => {
  const u = await User.findById(userId);
  if (u && u.nextPlanId && u.planValidTill && new Date(u.planValidTill) <= new Date()) {
    u.activePlanId = u.nextPlanId;
    u.planPurchaseDate = u.nextPlanStartDate || new Date();
    u.planValidTill = u.nextPlanValidTill;
    u.sessionsIncluded = u.nextSessionsIncluded;
    u.sessionsUsed = 0;
    u.nextPlanId = null;
    u.nextPlanStartDate = undefined;
    u.nextPlanValidTill = undefined;
    u.nextSessionsIncluded = 0;
    await u.save();
  }
};

// USER: modalities + trainers for a modality. Offered while the user has no live request: right after a first
// registration without a trainer, after a withdrawal, and after a rejection ("Select Another Trainer").
// Trainers who already declined this user are not offered again, and a user who has paid keeps their modality.
export const getAvailableTrainers = async (req, res) => {
  const user = await User.findById(req.user.id).select("modality accountStatus assignedTrainerId trainerAssignmentStatus");
  if (!user) return res.status(404).json({ message: "User not found" });
  const state = requestState(user);
  if (state === "pending" || state === "accepted") return res.json({ modality: user.modality, modalities: MODALITIES, state, alreadySelected: true, trainers: [] });

  // Trainers are always limited to the modality chosen at registration (enforced here and again in selectTrainer).
  const modality = user.modality;
  const trainers = await listSelectableTrainers(modality, user._id);
  res.json({
    modality, modalities: [user.modality],
    state, alreadySelected: false, trainers: trainers.map(publicTrainer),
  });
};

// USER: ask a trainer to take them on (first choice, or "Select Another Trainer" after a rejection / withdrawal).
// This only creates a PENDING request on the same user record: it never touches the registration, the selected plan,
// the payment or the session credits, so choosing again never means registering or paying again. The conditional
// update inside trainerRequests.request is atomic, so repeated / concurrent clicks can never create a second
// request or assign a second trainer.
export const selectTrainer = async (req, res) => {
  try {
    const { trainerId } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    const state = requestState(user);
    if (state === "pending") return res.status(409).json({ message: "You already have a request waiting for your trainer's reply." });
    if (state === "accepted") return res.status(409).json({ message: "You already have a trainer. This choice is permanent and cannot be changed." });

    const check = await checkTrainerEligibility(user, trainerId);
    if (!check.ok) return res.status(check.status).json({ message: check.message });

    const result = await sendTrainerRequest(user, check.trainer);
    if (!result.ok) return res.status(409).json({ message: "You already have a trainer request in progress." });
    res.status(201).json({
      message: "Your trainer request has been sent successfully!", trainer: publicTrainer(check.trainer), assignedTrainerId: check.trainer._id,
      status: "pending", trainerRequestStatus: "pending",
    });
  } catch (err) {
    res.status(500).json({ message: "Could not send your request", error: err.message });
  }
};

// USER: where am I in "trainer request / plan / payment"? Read from the database every time. The three statuses are
// independent: a pending or rejected trainer request never changes what the user can do about payment.
export const getMyTrainerRequest = async (req, res) => {
  const user = await User.findById(req.user.id)
    .select("modality accountStatus paymentStatus assignedTrainerId trainerAssignmentStatus trainerAssignedAt trainerAcceptedAt")
    .populate("assignedTrainerId", TRAINER_PROFILE_FIELDS);
  if (!user) return res.status(404).json({ message: "User not found" });
  const rejections = await TrainerRequest.find({ userId: user._id, status: "rejected" })
    .sort({ respondedAt: -1 }).limit(5).populate("trainerId", "fullName").lean();
  const state = requestState(user);
  const last = rejections[0];
  res.json({
    status: state, // kept for existing callers; same value as trainerRequestStatus
    ...statusSnapshot(user),
    modality: user.modality,
    accountStatus: user.accountStatus,
    trainer: user.assignedTrainerId ? publicTrainer(user.assignedTrainerId) : null,
    requestedAt: user.trainerAssignedAt || null,
    acceptedAt: user.trainerAcceptedAt || null,
    canPay: user.accountStatus !== "suspended", // payment never waits for the trainer
    canSelectTrainer: state === "none" || state === "rejected",
    lastRejection: state === "rejected" && last ? { trainerName: last.trainerId?.fullName || "Your trainer", reason: last.reason || "", respondedAt: last.respondedAt } : null,
    rejections: rejections.map((r) => ({ trainerName: r.trainerId?.fullName || "Your trainer", reason: r.reason || "", respondedAt: r.respondedAt })),
  });
};

// USER: withdraw a pending request (e.g. the trainer is slow to reply) and pick someone else.
export const cancelMyTrainerRequest = async (req, res) => {
  const result = await trainerRequests.withdraw(req.user.id);
  if (!result.ok) return res.status(409).json({ message: "There is no pending request to withdraw." });
  res.json({ message: "Request withdrawn. You can choose another trainer." });
};

// USER: plan / credit summary, computed from live data on every request.
export const getMyPlanSummary = async (req, res) => {
  const user = await User.findById(req.user.id).populate("activePlanId", "name description price sessionCount modality validityDays duration")
    .populate("assignedTrainerId", "fullName modality");
  if (!user) return res.status(404).json({ message: "User not found" });
  const credits = await getCreditSummary(user);
  res.json({
    plan: user.activePlanId || null,
    modality: user.modality,
    trainer: user.assignedTrainerId ? { _id: user.assignedTrainerId._id, fullName: user.assignedTrainerId.fullName } : null,
    paymentStatus: user.paymentStatus,
    planPurchaseDate: user.planPurchaseDate || null,
    planValidTill: user.planValidTill || null, // optional expiry (legacy / admin-configured only)
    ...credits,
  });
};

export const getMyProfile = async (req, res) => {
  await rolloverPlan(req.user.id);
  const user = await User.findById(req.user.id)
    .select("-passwordHash")
    .populate("activePlanId")
    .populate("nextPlanId")
    .populate("assignedTrainerId", TRAINER_PROFILE_FIELDS);
  if (!user) return res.status(404).json({ message: "User not found" });
  const out = { ...user.toObject(), ...statusSnapshot(user) };
  const t = user.assignedTrainerId;
  if (t) {
    // Saved trainer assignment, returned with real profile data and a normalised weekly schedule.
    out.assignedTrainerId = publicTrainer(t);
  }
  res.json(out);
};

export const updateMyProfile = async (req, res) => {
  try {
    // Only these fields are user-editable; everything else is system-controlled.
    const allowed = ["fullName", "mobile", "city", "gender", "dob"];
    const updates = {};
    allowed.forEach((k) => {
      if (req.body[k] !== undefined) updates[k] = typeof req.body[k] === "string" ? req.body[k].trim() : req.body[k];
    });
    if (updates.fullName !== undefined && updates.fullName.length < 2) {
      return res.status(400).json({ message: "Please enter a valid name" });
    }
    if (updates.mobile !== undefined && !/^[+\d][\d\s-]{6,17}$/.test(updates.mobile)) {
      return res.status(400).json({ message: "Please enter a valid mobile number" });
    }
    if (updates.gender !== undefined && !["male", "female", "other", ""].includes(updates.gender)) {
      return res.status(400).json({ message: "Invalid gender value" });
    }
    if (updates.dob !== undefined) {
      if (updates.dob === "") updates.dob = undefined;
      else if (isNaN(new Date(updates.dob)) || new Date(updates.dob) > new Date()) {
        return res.status(400).json({ message: "Please enter a valid date of birth" });
      }
    }
    const user = await User.findByIdAndUpdate(req.user.id, updates, { new: true, runValidators: true }).select("-passwordHash");
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: "Could not update profile" });
  }
};

// TRAINER: All Clients = clients whose request this trainer has ACCEPTED. Pending requests are
// listed separately (getMyClientRequests) and rejected ones are unassigned, so neither appears here.
export const getMyClients = async (req, res) => {
  const users = await User.find({ assignedTrainerId: req.user.id, trainerAssignmentStatus: { $ne: "pending" } })
    .select("fullName email mobile gender dob city modality accountStatus paymentStatus sessionsIncluded sessionsUsed trainerAssignmentStatus trainerAssignedAt trainerAcceptedAt planValidTill")
    .populate("activePlanId", "name")
    .sort({ trainerAcceptedAt: -1, trainerAssignedAt: -1 });
  res.json(users);
};

// TRAINER: Client Requests = users who chose this trainer and are waiting for a reply.
export const getMyClientRequests = async (req, res) => {
  const users = await User.find({ assignedTrainerId: req.user.id, trainerAssignmentStatus: "pending" })
    .select("fullName email mobile gender city modality trainerAssignmentStatus trainerAssignedAt")
    .sort({ trainerAssignedAt: -1 });
  res.json(users);
};

// TRAINER: accept a pending client request. The client's payment never depends on this; acceptance confirms the assignment.
export const acceptClient = async (req, res) => {
  const result = await trainerRequests.accept(req.user.id, req.params.id);
  if (!result.ok) return res.status(404).json({ message: "Client request not found" });
  const user = result.user;
  if (!result.already) {
    const trainer = await Trainer.findById(req.user.id).select("fullName");
    await Notification.create({
      recipientId: user._id,
      recipientRole: "user",
      title: "Trainer Accepted",
      message: `${trainer?.fullName || "Your trainer"} has accepted your request and is now your trainer.`,
      type: "trainer_accepted",
    });
  }
  res.json({ _id: user._id, trainerAssignmentStatus: user.trainerAssignmentStatus, trainerAcceptedAt: user.trainerAcceptedAt });
};

// TRAINER: reject a pending client request. The client is released and notified in their dashboard, where they can
// select another trainer; the rejected request never shows up as an active client and nothing they paid is touched.
export const rejectClient = async (req, res) => {
  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 300) : "";
  const result = await trainerRequests.reject(req.user.id, req.params.id, reason);
  if (!result.ok) return res.status(404).json({ message: "Client request not found" });
  const trainer = await Trainer.findById(req.user.id).select("fullName");
  await Notification.create({
    recipientId: result.user._id,
    recipientRole: "user",
    title: "Trainer Request Declined",
    message: `${trainer?.fullName || "The trainer"} is unable to take you on right now. Please select another trainer from your dashboard. Your registration, plan and payment are not affected.`,
    type: "trainer_rejected",
  });
  res.json({ _id: result.user._id, status: "rejected" });
};
