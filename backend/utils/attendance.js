// Production wiring for the attendance service + the background scheduler.
import mongoose from "mongoose";
import Session from "../models/Session.js";
import Trainer from "../models/Trainer.js";
import Notification from "../models/Notification.js";
import { createAttendance } from "./attendanceCore.js";
import { recordEarning, recordDeduction } from "./salary.js";
import { consumeCreditOnce } from "./credits.js";
import { withLocks } from "./locks.js";
import { computeSchedule } from "./attendanceRules.js";
import { EVALUABLE_STATUSES, num } from "./sessionStatus.js";
import { resolveTz } from "./time.js";

const notify = async (data) => { try { await Notification.create(data); } catch (e) { /* non-fatal */ } };

export const attendance = createAttendance({
  Session,
  getTrainer: (id) => Trainer.findById(id),
  recordEarning, recordDeduction, consumeCreditOnce, notify,
  withLock: withLocks,
});

// Sessions created before attendance tracking have no absolute schedule. Give them one, but NEVER let the
// new rules retroactively cancel or deduct for sessions whose time had already passed: those are marked
// "legacy_not_evaluated" and flagged for Admin review instead. Idempotent (only touches docs lacking a schedule).
export const backfillSchedules = async (now = new Date()) => {
  const docs = await Session.find({ scheduledStartAt: null }, null, { limit: 5000 });
  let changed = 0;
  for (const s of docs) {
    const tz = resolveTz((await Trainer.findById(s.trainerId).select("timezone"))?.timezone);
    const sched = computeSchedule({ date: s.date, time: s.time, timezone: tz, durationMinutes: s.durationMinutes });
    const $set = { ...sched, durationMinutes: s.durationMinutes || Math.round((sched.scheduledEndAt - sched.scheduledStartAt) / 60000) };
    if (EVALUABLE_STATUSES.includes(s.status) && sched.scheduledEndAt < now) {
      Object.assign($set, {
        attendanceOutcome: "legacy_not_evaluated", needsAdminReview: true,
        reviewReason: "Session time passed before attendance tracking was enabled. Complete or cancel it manually.",
      });
    }
    await Session.updateOne({ _id: s._id, scheduledStartAt: null }, { $set });
    changed++;
  }
  return changed;
};

let running = false;
export const runAttendanceSweep = async () => {
  if (running) return null; // never overlap two sweeps in one process
  running = true;
  try { return await attendance.sweep(new Date()); } finally { running = false; }
};

export const startAttendanceScheduler = () => {
  const everyMs = Math.max(10, num(process.env.ATTENDANCE_SWEEP_SECONDS, 60)) * 1000;
  const tick = () => runAttendanceSweep().catch((e) => console.error("Attendance sweep failed:", e.message));
  const boot = async () => {
    try { const n = await backfillSchedules(); if (n) console.log(`Attendance: scheduled ${n} legacy session(s)`); } catch (e) { console.error("Attendance backfill failed:", e.message); }
    tick(); // catch-up after any downtime
    setInterval(tick, everyMs);
  };
  if (mongoose.connection.readyState === 1) boot();
  else mongoose.connection.once("open", boot);
};
