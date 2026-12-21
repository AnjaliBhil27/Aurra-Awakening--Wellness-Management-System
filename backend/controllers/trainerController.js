import bcrypt from "bcryptjs";
import { computeMonthlySalaries, rateFor, currentMonth } from "../utils/salary.js";
import SessionEarning from "../models/SessionEarning.js";
import SalaryAdjustment from "../models/SalaryAdjustment.js";
import Trainer from "../models/Trainer.js";
import Notification from "../models/Notification.js";
import { generateTrainerId, generateTempPassword } from "./authController.js";
import { MODALITIES, isValidModality } from "../utils/modalities.js";
import Session from "../models/Session.js";
import { normalizeAvailability, validateSlots, DATE_RE, toMin, todayStr } from "../utils/availability.js";
import { ACTIVE_STATUSES } from "../utils/credits.js";
import { withLocks } from "../utils/locks.js";
import { resolveTz } from "../utils/time.js";
import { listPublicTeam } from "../utils/trainerCatalog.js";
import { saveTrainerPhoto, parseImageDataUrl, UploadError } from "../utils/uploads.js";

// ADMIN ONLY
export const addTrainer = async (req, res) => {
  try {
    const {
      fullName, email, mobile, gender, modality, specialization, experience, bio, profilePhotoData, qualifications, certifications, languages,
      password, confirmPassword, sessionRate,
    } = req.body;

    if (!fullName || !email || !mobile) {
      return res.status(400).json({ message: "Missing required fields" });
    }
    if (!gender || !specialization || !experience) {
      return res.status(400).json({ message: "Gender, specialization and experience are required" });
    }
    if (!modality || !isValidModality(modality)) {
      return res.status(400).json({ message: "Please select a valid modality", validModalities: MODALITIES });
    }
    const rateNum = Number(sessionRate);
    if (sessionRate === undefined || sessionRate === null || sessionRate === "" || !Number.isFinite(rateNum) || rateNum <= 0) {
      return res.status(400).json({ message: "Per session rate is required and must be a positive number" });
    }
    if (!password || !confirmPassword) {
      return res.status(400).json({ message: "Password and confirm password are required" });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ message: "Passwords do not match" });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const existing = await Trainer.findOne({ email: email?.toLowerCase() });
    if (existing) return res.status(409).json({ message: "Trainer email already exists" });

    // Validate the photo (type, signature, size) BEFORE anything is saved, so a bad file never leaves a half-created trainer.
    if (profilePhotoData) parseImageDataUrl(profilePhotoData);

    const passwordHash = await bcrypt.hash(password, 10);
    const trainerId = generateTrainerId();
    const profilePhoto = profilePhotoData ? await saveTrainerPhoto(profilePhotoData) : "";

    const trainer = await Trainer.create({
      trainerId,
      fullName,
      email,
      mobile,
      gender,
      modality,
      specialization,
      experience,
      bio,
      profilePhoto,
      qualifications: qualifications || "",
      certifications: certifications || "",
      languages: languages || "",
      sessionRate: rateNum,
      passwordHash,
      mustResetPassword: false,
    });

    const safeTrainer = trainer.toObject();
    delete safeTrainer.passwordHash;

    res.status(201).json({ trainer: safeTrainer });
  } catch (err) {
    if (err instanceof UploadError) return res.status(err.status).json({ message: err.message });
    if (err.name === "ValidationError" || err.name === "CastError") {
      return res.status(400).json({ message: err.message });
    }
    res.status(500).json({ message: "Could not add trainer", error: err.message });
  }
};

// PUBLIC: trainers shown in the website Team section.
export const getPublicTrainers = async (req, res) => {
  try {
    res.json(await listPublicTeam());
  } catch (err) {
    res.status(500).json({ message: "Could not load the team", error: err.message });
  }
};

export const getAllTrainers = async (req, res) => {
  const filter = {};
  if (req.query.modality && isValidModality(req.query.modality)) {
    filter.modality = req.query.modality;
  }
  const trainers = await Trainer.find(filter).select("-passwordHash").sort({ createdAt: -1 });
  res.json(trainers);
};

export const getTrainerById = async (req, res) => {
  if (req.user.role === "trainer" && String(req.user.id) !== String(req.params.id)) {
    return res.status(403).json({ message: "Not allowed" });
  }
  const trainer = await Trainer.findById(req.params.id).select("-passwordHash");
  if (!trainer) return res.status(404).json({ message: "Trainer not found" });
  res.json(trainer);
};

export const updateTrainer = async (req, res) => {
  delete req.body.salary;
  if (req.body.sessionRate !== undefined) {
    const n = Number(req.body.sessionRate);
    if (!Number.isFinite(n) || n <= 0) return res.status(400).json({ message: "Session rate must be a positive number" });
    req.body.sessionRate = n; // applies to future completed sessions only (history keeps its own rate)
  }
  const trainer = await Trainer.findByIdAndUpdate(req.params.id, req.body, { new: true }).select(
    "-passwordHash"
  );
  res.json(trainer);
};

export const toggleTrainerStatus = async (req, res) => {
  const trainer = await Trainer.findById(req.params.id);
  if (!trainer) return res.status(404).json({ message: "Trainer not found" });
  trainer.status = trainer.status === "active" ? "inactive" : "active";
  await trainer.save();
  res.json(trainer);
};

export const resetTrainerCredentials = async (req, res) => {
  const trainer = await Trainer.findById(req.params.id);
  if (!trainer) return res.status(404).json({ message: "Trainer not found" });

  const tempPassword = generateTempPassword();
  trainer.passwordHash = await bcrypt.hash(tempPassword, 10);
  trainer.mustResetPassword = true;
  await trainer.save();

  res.json({ message: "Credentials reset", tempPassword });
};

// TRAINER self-service
export const changeOwnPassword = async (req, res) => {
  const trainer = await Trainer.findById(req.user.id);
  if (!trainer) return res.status(404).json({ message: "Trainer not found" });
  const { newPassword, currentPassword } = req.body;
  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ message: "Password must be at least 6 characters" });
  }
  // A temporary password issued by the admin can be replaced without it; otherwise verify the current one.
  if (!trainer.mustResetPassword) {
    const ok = currentPassword && (await bcrypt.compare(currentPassword, trainer.passwordHash));
    if (!ok) return res.status(400).json({ message: "Current password is incorrect" });
  }
  trainer.passwordHash = await bcrypt.hash(newPassword, 10);
  trainer.mustResetPassword = false;
  await trainer.save();
  res.json({ message: "Password updated" });
};

export const updateMeetingPreference = async (req, res) => {
  // trainer profile self-edit (bio, photo, qualifications, etc.)
  const allowed = [
    "bio",
    "profilePhoto",
    "experience",
    "qualifications",
    "certifications",
    "languages",
    "modalities",
    "mobile",
  ];
  const updates = {};
  allowed.forEach((k) => {
    if (req.body[k] !== undefined) updates[k] = req.body[k];
  });
  const trainer = await Trainer.findByIdAndUpdate(req.user.id, updates, { new: true }).select(
    "-passwordHash"
  );
  res.json(trainer);
};

export const getMyAvailability = async (req, res) => {
  const trainer = await Trainer.findById(req.user.id).select("availability");
  res.json(normalizeAvailability(trainer?.availability));
};

const isRealDate = (d) => DATE_RE.test(d) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;

// Open (not completed / not cancelled) sessions on the given dates. These must never be silently invalidated.
const sessionsOnDates = (trainerId, dates) =>
  dates.length
    ? Session.find({ trainerId, date: { $in: dates }, status: { $in: ACTIVE_STATUSES } }).populate("userId", "fullName").sort({ date: 1, time: 1 })
    : Promise.resolve([]);

const conflictBody = (list) => ({
  code: "BLOCK_CONFLICT",
  message: `You already have ${list.length} booked session${list.length === 1 ? "" : "s"} on ${[...new Set(list.map((s) => s.date))].join(", ")}. `
    + "Booked sessions are never cancelled silently: cancel or complete each one yourself before blocking the date.",
  conflicts: list.map((s) => ({ sessionId: s._id, date: s.date, time: s.time, status: s.status, client: s.userId?.fullName || "" })),
});

// TRAINER: block one full date. Atomic ($addToSet), serialised with bookings through the same per-trainer lock,
// so a client cannot book that date in the instant between the conflict check and the block.
export const blockDate = async (req, res) => {
  try {
    const date = String(req.body?.date || "");
    if (!isRealDate(date)) return res.status(400).json({ message: "Please choose a valid date" });
    const out = await withLocks([`trainer:${req.user.id}`], async () => {
      const trainer = await Trainer.findById(req.user.id);
      if (!trainer) return { status: 404, body: { message: "Trainer not found" } };
      if (date < todayStr(resolveTz(trainer.timezone))) return { status: 400, body: { message: "You can only block today or a future date" } };
      const current = normalizeAvailability(trainer.availability);
      if (!current.blockedDates.includes(date)) {
        const conflicts = await sessionsOnDates(trainer._id, [date]);
        if (conflicts.length) return { status: 409, body: conflictBody(conflicts) };
        await Trainer.updateOne({ _id: trainer._id }, { $addToSet: { "availability.blockedDates": date } });
      }
      const fresh = await Trainer.findById(trainer._id).select("availability");
      const av = normalizeAvailability(fresh.availability);
      return { status: 200, body: { ...av, blockedDates: [...av.blockedDates].sort() } };
    });
    res.status(out.status).json(out.body);
  } catch (err) {
    res.status(500).json({ message: "Could not block the date", error: err.message });
  }
};

// TRAINER: unblock a date. Slots are always derived live from availability + bookings, so they reappear
// only where they are genuinely free (existing sessions, working days and hours still apply).
export const unblockDate = async (req, res) => {
  try {
    const date = String(req.params.date || "");
    if (!isRealDate(date)) return res.status(400).json({ message: "Please choose a valid date" });
    const out = await withLocks([`trainer:${req.user.id}`], async () => {
      await Trainer.updateOne({ _id: req.user.id }, { $pull: { "availability.blockedDates": date } });
      const fresh = await Trainer.findById(req.user.id).select("availability");
      const av = normalizeAvailability(fresh?.availability);
      return { status: 200, body: { ...av, blockedDates: [...av.blockedDates].sort() } };
    });
    res.status(out.status).json(out.body);
  } catch (err) {
    res.status(500).json({ message: "Could not unblock the date", error: err.message });
  }
};

export const updateMyAvailability = async (req, res) => {
  const { workingDays, startTime, endTime, breakStart, breakEnd, blockedDates, slots } = req.body;
  if (blockedDates !== undefined && (!Array.isArray(blockedDates) || blockedDates.some((d) => !isRealDate(d)))) {
    return res.status(400).json({ message: "Blocked dates must be valid dates" });
  }
  const slotErr = slots !== undefined ? validateSlots((Array.isArray(slots) ? slots : []).map(({ day, start, end }) => ({ day, start, end }))) : null;
  if (slotErr) return res.status(400).json({ message: slotErr });

  try {
    const out = await withLocks([`trainer:${req.user.id}`], async () => {
      const trainer = await Trainer.findById(req.user.id);
      if (!trainer) return { status: 404, body: { message: "Trainer not found" } };

      const prev = trainer.availability?.toObject ? trainer.availability.toObject() : trainer.availability || {};
      const prevBlocked = prev.blockedDates || [];
      if (blockedDates) {
        // The bulk path must obey the same rule as blockDate(): newly blocked dates may not hold booked sessions.
        const added = [...new Set(blockedDates)].filter((d) => !prevBlocked.includes(d));
        const conflicts = await sessionsOnDates(trainer._id, added);
        if (conflicts.length) return { status: 409, body: conflictBody(conflicts) };
      }
      const next = {
        ...prev,
        workingDays: workingDays ?? prev.workingDays,
        startTime: startTime ?? prev.startTime,
        endTime: endTime ?? prev.endTime,
        breakStart: breakStart ?? prev.breakStart,
        breakEnd: breakEnd ?? prev.breakEnd,
        blockedDates: blockedDates ? [...new Set(blockedDates)].sort() : prev.blockedDates,
      };
      if (slots !== undefined) {
        const clean = (Array.isArray(slots) ? slots : []).map(({ day, start, end }) => ({ day, start, end }));
        next.slots = clean;
        next.slotsConfigured = true;
        // keep legacy fields roughly in sync for anything still reading them
        next.workingDays = [...new Set(clean.map((s) => s.day))];
        if (clean.length) {
          next.startTime = clean.reduce((m, s) => (toMin(s.start) < toMin(m) ? s.start : m), clean[0].start);
          next.endTime = clean.reduce((m, s) => (toMin(s.end) > toMin(m) ? s.end : m), clean[0].end);
        }
      }
      trainer.availability = next;
      await trainer.save();
      return { status: 200, body: normalizeAvailability(trainer.availability) };
    });
    res.status(out.status).json(out.body);
  } catch (err) {
    res.status(500).json({ message: "Could not save availability", error: err.message });
  }
};

// TRAINER: own real-time earnings summary + month-wise payment history (read-only)
export const getMySalary = async (req, res) => {
  const trainer = await Trainer.findById(req.user.id);
  if (!trainer) return res.status(404).json({ message: "Trainer not found" });
  const rows = await computeMonthlySalaries(trainer);
  const cur = currentMonth();
  const curRow = rows.find((r) => r.month === cur);
  const unpaid = rows.filter((r) => r.paymentStatus !== "PAID");
  const paidRows = rows.filter((r) => r.paymentStatus === "PAID");
  const lastPaid = paidRows.sort((a, b) => new Date(b.paymentDate) - new Date(a.paymentDate))[0];
  const recent = await SessionEarning.find({ trainerId: trainer._id }).sort({ completedAt: -1 }).limit(20);
  const recentAdjustments = await SalaryAdjustment.find({ trainerId: trainer._id }).sort({ createdAt: -1 }).limit(20);
  res.json({
    trainerId: trainer.trainerId,
    fullName: trainer.fullName,
    sessionRate: rateFor(trainer),
    currentMonth: cur,
    completedThisMonth: curRow?.completedSessions || 0,
    currentMonthEarnings: curRow?.earnedSalary || 0,
    pendingPayout: unpaid.reduce((a, r) => a + r.netSalary, 0),
    totalPaid: paidRows.reduce((a, r) => a + r.netSalary, 0),
    lastPayment: lastPaid ? { month: lastPaid.month, amount: lastPaid.netSalary, date: lastPaid.paymentDate } : null,
    recentEarnings: recent,
    recentAdjustments,
    currentMonthAttendanceDeductions: curRow?.attendanceDeduction || 0,
    currentMonthClientNoShows: curRow?.clientNoShowSessions || 0,
    months: rows.map((r) => ({
      month: r.month, completedSessions: r.completedSessions, sessionRate: r.sessionRate,
      clientNoShowSessions: r.clientNoShowSessions, earnedSalary: r.earnedSalary, bonus: r.bonus, deduction: r.deduction,
      attendanceDeduction: r.attendanceDeduction, manualDeduction: r.manualDeduction, netSalary: r.netSalary,
      paymentStatus: r.paymentStatus, paymentDate: r.paymentDate,
    })),
  });
};
