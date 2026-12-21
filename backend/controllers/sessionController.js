import Session from "../models/Session.js";
import User from "../models/User.js";
import Trainer from "../models/Trainer.js";
import Notification from "../models/Notification.js";
import { waiveDeduction } from "../utils/salary.js";
import { overlaps, buildDay, normalizeAvailability, DATE_RE, todayStr, toMin } from "../utils/availability.js";
import { ACTIVE_STATUSES as ACTIVE, getCreditSummary } from "../utils/credits.js";
import { withLocks } from "../utils/locks.js";
import { attendance, runAttendanceSweep } from "../utils/attendance.js";
import { toUserView, toTrainerView } from "../utils/attendanceRules.js";
import { TRAINER_NO_SHOW, isCancelledStatus } from "../utils/sessionStatus.js";
import { resolveTz, minutesNowIn } from "../utils/time.js";

const notify = async (data) => { try { await Notification.create(data); } catch (e) { /* non-fatal */ } };

const localDate = (d) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const tzOf = (trainer) => resolveTz(trainer?.timezone);
const nowMinutes = (tz) => minutesNowIn(tz);
export const BLOCKED_MESSAGE = "Trainer unavailable on this date";
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY_STATUSES_LIVE = [...ACTIVE, "Completed"];

// Loads the authenticated user's assigned trainer. The trainer ALWAYS comes from the saved
// assignment on the user's record — never from the request — so a user can never book (or
// even view slots of) a different trainer by tampering with the request.
const loadUserAndTrainer = async (userId) => {
  const user = await User.findById(userId);
  if (!user) return { status: 404, message: "User not found" };
  if (user.accountStatus !== "active") return { status: 403, message: "Your account is not active. Please complete your plan payment." };
  if (!user.assignedTrainerId) return { status: 403, code: "NO_TRAINER", message: "Please choose your trainer before booking a session." };
  if (user.trainerAssignmentStatus === "pending") {
    return { status: 403, message: "Your trainer has not accepted your request yet. You can book once they accept." };
  }
  const trainer = await Trainer.findById(user.assignedTrainerId);
  if (!trainer || trainer.status !== "active") return { status: 403, message: "Your trainer is currently unavailable. Please contact support." };
  if (trainer.modality !== user.modality) return { status: 403, message: "Your trainer does not match your modality. Please contact support." };
  return { user, trainer };
};

// Free / booked / mine / past status of each slot on a date, for the assigned trainer.
const slotsForUser = async (trainer, userId, date) => {
  const sessions = await Session.find({ trainerId: trainer._id, date, status: { $in: DAY_STATUSES_LIVE } }).select("time status userId");
  const day = buildDay(trainer.availability, date, sessions);
  const tz = tzOf(trainer);
  const isToday = date === todayStr(tz);
  const slots = day.slots.map((sl) => {
    let status = sl.status; // free | booked
    if (status === "booked" && sessions.some((s) => String(s.userId) === String(userId) && overlaps(s.time, sl.time))) status = "mine";
    if (status === "free" && isToday && toMin(sl.time) <= nowMinutes(tz)) status = "past";
    return { time: sl.time, status };
  });
  return { day, slots };
};

// USER: month calendar for the assigned trainer.
// date status: available | full | blocked | unavailable (trainer not working) | past | beyond_plan
export const getBookingAvailability = async (req, res) => {
  try {
    const ctx = await loadUserAndTrainer(req.user.id);
    const month = req.query.month || todayStr(tzOf(ctx.trainer)).slice(0, 7);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return res.status(400).json({ message: "A valid month (YYYY-MM) is required" });
    if (!ctx.user) return res.status(ctx.status).json({ message: ctx.message, code: ctx.code });
    const { user, trainer } = ctx;

    const [y, m] = month.split("-").map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const first = `${month}-01`;
    const last = `${month}-${String(daysInMonth).padStart(2, "0")}`;
    const sessions = await Session.find({ trainerId: trainer._id, date: { $gte: first, $lte: last }, status: { $in: DAY_STATUSES_LIVE } }).select("date time status userId");
    const tz = tzOf(trainer);
    const today = todayStr(tz);
    const validTill = user.planValidTill ? localDate(new Date(user.planValidTill)) : null;

    const days = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const date = `${month}-${String(d).padStart(2, "0")}`;
      const onDay = sessions.filter((s) => s.date === date);
      const mine = onDay.filter((s) => String(s.userId) === String(user._id) && s.status !== "Completed").length;
      if (date < today) { days.push({ date, status: "past", freeCount: 0, mine }); continue; }
      if (validTill && date > validTill) { days.push({ date, status: "beyond_plan", freeCount: 0, mine }); continue; }
      const day = buildDay(trainer.availability, date, onDay);
      let status = "available";
      let free = day.slots.filter((sl) => sl.status === "free");
      if (date === today) free = free.filter((sl) => toMin(sl.time) > nowMinutes(tz));
      if (day.blocked) status = "blocked";
      else if (day.windows.length === 0) status = "unavailable";
      else if (free.length === 0) status = "full";
      days.push({ date, status, freeCount: status === "available" ? free.length : 0, totalSlots: day.slots.length, mine, ...(status === "blocked" ? { label: "Unavailable", message: BLOCKED_MESSAGE } : {}) });
    }
    const credits = await getCreditSummary(user);
    res.json({ month, today, trainer: { _id: trainer._id, fullName: trainer.fullName, modality: trainer.modality }, days, credits });
  } catch (err) {
    res.status(500).json({ message: "Could not load availability", error: err.message });
  }
};

// USER: all slots for one date with their status.
export const getBookingSlots = async (req, res) => {
  try {
    const { date } = req.query;
    if (!DATE_RE.test(date || "")) return res.status(400).json({ message: "A valid date (YYYY-MM-DD) is required" });
    const ctx = await loadUserAndTrainer(req.user.id);
    if (!ctx.user) return res.status(ctx.status).json({ message: ctx.message, code: ctx.code });
    const { trainer, user } = ctx;
    const { day, slots } = await slotsForUser(trainer, user._id, date);
    const today = todayStr(tzOf(trainer));
    res.json({
      date, blocked: day.blocked, windows: day.windows, slots,
      ...(day.blocked ? { message: BLOCKED_MESSAGE, label: "Unavailable" } : {}),
      past: date < today,
      freeCount: date < today ? 0 : slots.filter((s) => s.status === "free").length,
    });
  } catch (err) {
    res.status(500).json({ message: "Could not load slots", error: err.message });
  }
};

// USER: book a session with the assigned trainer.
// Everything is re-validated here on the server; nothing the browser shows is trusted.
//  - trainer = the user's saved assignment (request body can't override it)
//  - slot must be a real, free slot generated from the trainer's availability
//  - a credit must be free (remaining credits minus credits already reserved by open bookings)
//  - serialised per trainer + per user, and backed by a unique DB index on the active slot
export const bookMySession = async (req, res) => {
  try {
    const userId = req.user.id;
    const { date, time } = req.body || {};
    if (!DATE_RE.test(date || "") || !TIME_RE.test(time || "")) {
      return res.status(400).json({ message: "Please choose a valid date and time slot" });
    }
    const pre = await loadUserAndTrainer(userId);
    if (!pre.user) return res.status(pre.status).json({ message: pre.message, code: pre.code });

    const result = await withLocks([`trainer:${pre.trainer._id}`, `user:${userId}`], async () => {
      // Reload inside the lock so credit / assignment checks use the freshest data.
      const ctx = await loadUserAndTrainer(userId);
      if (!ctx.user) return { status: ctx.status, body: { message: ctx.message, code: ctx.code } };
      const { user, trainer } = ctx;

      if (!user.activePlanId) return { status: 403, body: { message: "You need an active plan to book sessions." } };
      const tz = tzOf(trainer);
      if (date < todayStr(tz)) return { status: 400, body: { message: "You cannot book a session in the past." } };
      // Blocked dates are enforced here on the server (inside the trainer lock, against freshly loaded data),
      // so no UI trick or direct API call can create a session on a date the trainer has blocked.
      if (normalizeAvailability(trainer.availability).blockedDates.includes(date)) {
        return { status: 409, body: { code: "TRAINER_UNAVAILABLE", message: BLOCKED_MESSAGE } };
      }
      if (date === todayStr(tz) && toMin(time) <= nowMinutes(tz)) return { status: 400, body: { message: "That time has already passed. Please choose a later slot." } };
      if (user.planValidTill && date > localDate(new Date(user.planValidTill))) {
        return { status: 400, body: { message: "That date is after your plan's validity. Please choose an earlier date or renew your plan." } };
      }

      // Credits: reserved (booked, not yet completed) + used must stay within what was purchased.
      const credits = await getCreditSummary(user);
      if (credits.bookable <= 0) {
        return { status: 400, body: { message: credits.remaining <= 0
          ? "You have no session days remaining. Please purchase a plan to book more sessions."
          : "All your remaining session days are already booked. Complete or cancel an upcoming session to book another." } };
      }

      // The slot must exist in the trainer's real availability and still be free.
      const { day, slots } = await slotsForUser(trainer, user._id, date);
      if (day.blocked) return { status: 409, body: { code: "TRAINER_UNAVAILABLE", message: BLOCKED_MESSAGE } };
      const slot = slots.find((s) => s.time === time);
      if (!slot) return { status: 400, body: { message: "That time is not an available slot for your trainer." } };
      if (slot.status === "mine") return { status: 409, body: { message: "You already have a session at this time." } };
      if (slot.status === "booked") return { status: 409, body: { message: "Sorry, that slot has just been booked. Please pick another one." } };
      if (slot.status === "past") return { status: 400, body: { message: "That time has already passed. Please choose a later slot." } };

      // The user may not hold two overlapping sessions (even with different trainers in legacy data).
      const mineThatDay = await Session.find({ userId, date, status: { $in: ACTIVE } }).select("time");
      if (mineThatDay.some((s) => overlaps(s.time, time))) {
        return { status: 409, body: { message: "You already have a session that overlaps with this time." } };
      }

      let session;
      try {
        session = await Session.create({
          userId, trainerId: trainer._id, planId: user.activePlanId, modality: user.modality,
          date, time, status: "Confirmed", bookedVia: "user", timezone: tz,
        });
      } catch (e) {
        if (e.code === 11000) return { status: 409, body: { message: "Sorry, that slot has just been booked. Please pick another one." } };
        throw e;
      }
      await notify({
        recipientId: userId, recipientRole: "user", title: "Session Booked",
        message: `Your ${user.modality} session with ${trainer.fullName} is booked for ${date} at ${time}.`,
        type: "booking", relatedSessionId: session._id,
      });
      await notify({
        recipientId: trainer._id, recipientRole: "trainer", title: "New Session Booked",
        message: `${user.fullName} booked a ${user.modality} session on ${date} at ${time}.`,
        type: "booking", relatedSessionId: session._id,
      });
      const after = await getCreditSummary(user);
      return { status: 201, body: { session, credits: after } };
    });
    res.status(result.status).json(result.body);
  } catch (err) {
    res.status(500).json({ message: "Booking failed. Please try again.", error: err.message });
  }
};

export const getMySessions = async (req, res) => {
  const sessions = await Session.find({ userId: req.user.id })
    .populate("trainerId", "fullName specialization")
    .sort({ createdAt: -1 });
  const now = new Date();
  res.json(sessions.map((s) => toUserView(s, now))); // meeting link withheld: it is only issued by the join endpoint
};

// TRAINER: only their own sessions. A trainer can never read another
// trainer's sessions by changing the :trainerId in the URL — only admins
// may query an arbitrary trainerId.
export const getTrainerSessions = async (req, res) => {
  if (req.user.role === "trainer" && req.params.trainerId !== req.user.id) {
    return res.status(403).json({ message: "Forbidden: cannot access another trainer's sessions" });
  }
  const sessions = await Session.find({ trainerId: req.params.trainerId })
    .populate("userId", "fullName email mobile")
    .sort({ date: 1 });
  const now = new Date();
  res.json(sessions.map((s) => toTrainerView(s, now)));
};

export const getTrainerUsers = async (req, res) => {
  if (req.user.role === "trainer" && req.params.trainerId !== req.user.id) {
    return res.status(403).json({ message: "Forbidden: cannot access another trainer's clients" });
  }
  const sessions = await Session.find({ trainerId: req.params.trainerId }).populate(
    "userId",
    "fullName email mobile modality"
  );
  const usersMap = {};
  sessions.forEach((s) => {
    if (s.userId) usersMap[s.userId._id] = s.userId;
  });
  res.json(Object.values(usersMap));
};

export const addMeetingLink = async (req, res) => {
  const { sessionId } = req.params;
  const { meetingLink } = req.body;

  const session = await Session.findById(sessionId);
  if (!session) return res.status(404).json({ message: "Session not found" });
  if (String(session.trainerId) !== req.user.id) {
    return res.status(403).json({ message: "Not your session" });
  }
  if (isCancelledStatus(session.status) || session.status === "Completed") {
    return res.status(400).json({ message: `Cannot change the link of a ${session.status.toLowerCase()} session` });
  }

  session.meetingLink = (meetingLink || "").trim();
  if (session.meetingLink && ["Pending", "Confirmed"].includes(session.status)) session.status = "Scheduled";
  await session.save();

  await notify({
    recipientId: session.userId,
    recipientRole: "user",
    title: "Meeting Link Added",
    message: "Your trainer has added the meeting link for your upcoming session.",
    type: "meeting_link",
    relatedSessionId: session._id,
  });

  res.json(session);
};

export const getAllSessions = async (req, res) => {
  const sessions = await Session.find()
    .populate("userId", "fullName email")
    .populate("trainerId", "fullName specialization")
    .sort({ date: -1, time: -1 });
  res.json(sessions);
};

// Complete a session manually (trainer: only when BOTH parties joined; admin: override).
// Normally sessions complete automatically at their scheduled end (see utils/attendance.js).
// Duplicate / concurrent requests are safe: one atomic status claim, one earning per session, one credit per session.
export const markCompleted = async (req, res) => {
  try {
    const r = await attendance.completeManually({ sessionId: req.params.sessionId, actor: { id: req.user.id, role: req.user.role } });
    res.status(r.status).json(r.body);
  } catch (err) {
    res.status(500).json({ message: "Could not complete the session", error: err.message });
  }
};

// USER / TRAINER: join the session. This is the authenticated attendance event: the server stamps the
// time, validates the window, and only then hands out the meeting link.
export const joinSession = async (req, res) => {
  try {
    const r = await attendance.joinSession({ sessionId: req.params.sessionId, actor: { id: req.user.id, role: req.user.role } });
    if (r.body?.session) r.body.session = req.user.role === "user" ? toUserView(r.body.session) : toTrainerView(r.body.session);
    res.status(r.status).json(r.body);
  } catch (err) {
    res.status(500).json({ message: "Could not join the session", error: err.message });
  }
};

// ADMIN: resolve a flagged attendance case. "waive_deduction" reverses a trainer no-show salary deduction
// (the cancellation stands, the client's credits are untouched; the ledger keeps the record as "waived").
export const reviewSession = async (req, res) => {
  try {
    const { action, note } = req.body || {};
    const session = await Session.findById(req.params.sessionId);
    if (!session) return res.status(404).json({ message: "Session not found" });
    if (action === "waive_deduction") {
      if (session.status !== TRAINER_NO_SHOW) return res.status(400).json({ message: "Only a trainer no-show has a deduction to waive" });
      const ok = await waiveDeduction(session._id, "admin", note);
      if (!ok) return res.status(409).json({ message: "No active deduction found for this session (already waived?)" });
      await Session.updateOne({ _id: session._id }, { $set: { "salaryAdjustment.action": "waived", "salaryAdjustment.amount": 0, needsAdminReview: false, reviewResolvedAt: new Date(), reviewNote: note || "Deduction waived by Admin" } });
    } else if (action === "dismiss") {
      await Session.updateOne({ _id: session._id }, { $set: { needsAdminReview: false, reviewResolvedAt: new Date(), reviewNote: note || "Reviewed by Admin" } });
    } else {
      return res.status(400).json({ message: "action must be 'waive_deduction' or 'dismiss'" });
    }
    res.json(await Session.findById(session._id));
  } catch (err) {
    res.status(500).json({ message: "Could not update the review", error: err.message });
  }
};

// ADMIN: run the attendance evaluation now (the server also does this every minute). Idempotent.
export const runSweepNow = async (req, res) => {
  const out = await runAttendanceSweep();
  res.json(out || { message: "A sweep is already running" });
};

export const getSessionById = async (req, res) => {
  const session = await Session.findById(req.params.sessionId)
    .populate("userId", "fullName email mobile")
    .populate("trainerId", "fullName specialization");
  if (!session) return res.status(404).json({ message: "Session not found" });

  const role = req.user.role;
  if (role === "user" && String(session.userId._id) !== req.user.id) {
    return res.status(403).json({ message: "Forbidden" });
  }
  if (role === "trainer" && String(session.trainerId?._id) !== req.user.id) {
    return res.status(403).json({ message: "Forbidden" });
  }
  if (role === "user") return res.json(toUserView(session));
  res.json(role === "trainer" ? toTrainerView(session) : session);
};

// TRAINER: update session notes / objective / follow-up
export const updateSessionNotes = async (req, res) => {
  const { sessionId } = req.params;
  const { objective, trainerNotes, followUpNote } = req.body;
  const session = await Session.findById(sessionId);
  if (!session) return res.status(404).json({ message: "Session not found" });
  if (String(session.trainerId) !== req.user.id) {
    return res.status(403).json({ message: "Not your session" });
  }
  if (objective !== undefined) session.objective = objective;
  if (trainerNotes !== undefined) session.trainerNotes = trainerNotes;
  if (followUpNote !== undefined) session.followUpNote = followUpNote;
  await session.save();
  res.json(session);
};

// TRAINER (own sessions) only.
export const cancelSession = async (req, res) => {
  const session = await Session.findById(req.params.sessionId);
  if (!session) return res.status(404).json({ message: "Session not found" });
  if (req.user.role !== "trainer") {
    return res.status(403).json({ message: "Only the trainer can cancel a session" });
  }
  if (String(session.trainerId) !== req.user.id) {
    return res.status(403).json({ message: "Not your session" });
  }
  if (isCancelledStatus(session.status) || session.status === "Completed") {
    return res.status(400).json({ message: `Session is already ${session.status}` });
  }
  // Once the session time has begun, a trainer cannot cancel their way out of the attendance rules.
  if (session.scheduledStartAt && Date.now() >= new Date(session.scheduledStartAt).getTime()) {
    return res.status(409).json({ message: "A session can only be cancelled before it starts. If you could not attend, it is handled automatically; contact Admin for exceptions." });
  }
  session.status = "Cancelled";
  session.cancelledAt = new Date();
  session.cancelledBy = req.user.role;
  session.cancellationReason = req.body?.reason || "";
  await session.save();

  await notify({
    recipientId: session.userId,
    recipientRole: "user",
    title: "Session Cancelled",
    message: `Your session on ${session.date} at ${session.time} has been cancelled.`,
    type: "cancelled",
    relatedSessionId: session._id,
  });
  res.json(session);
};

const DAY_STATUSES = [...ACTIVE, "Completed"];

// TRAINER (own) / ADMIN: availability windows, free/booked slots and conflicts for one date.
export const getTrainerDaySlots = async (req, res) => {
  const { trainerId } = req.params;
  const date = req.query.date;
  if (req.user.role === "trainer" && String(trainerId) !== String(req.user.id)) {
    return res.status(403).json({ message: "Forbidden: cannot access another trainer's availability" });
  }
  if (!DATE_RE.test(date || "")) return res.status(400).json({ message: "A valid date (YYYY-MM-DD) is required" });
  const trainer = await Trainer.findById(trainerId).select("fullName modality availability");
  if (!trainer) return res.status(404).json({ message: "Trainer not found" });
  const sessions = await Session.find({ trainerId, date, status: { $in: DAY_STATUSES } })
    .populate("userId", "fullName").sort({ time: 1 });
  res.json(buildDay(trainer.availability, date, sessions));
};

// ADMIN (read-only): every trainer's weekly availability plus the status of the chosen date.
export const getAvailabilityOverview = async (req, res) => {
  const date = req.query.date || todayStr();
  if (!DATE_RE.test(date)) return res.status(400).json({ message: "A valid date (YYYY-MM-DD) is required" });
  const trainers = await Trainer.find().select("trainerId fullName modality status availability").sort({ fullName: 1 });
  const sessions = await Session.find({ date, status: { $in: DAY_STATUSES } }).populate("userId", "fullName").sort({ time: 1 });
  res.json({
    date,
    trainers: trainers.map((t) => ({
      _id: t._id, trainerId: t.trainerId, fullName: t.fullName, modality: t.modality, status: t.status,
      weekly: normalizeAvailability(t.availability),
      day: buildDay(t.availability, date, sessions.filter((s) => String(s.trainerId) === String(t._id))),
    })),
  });
};
