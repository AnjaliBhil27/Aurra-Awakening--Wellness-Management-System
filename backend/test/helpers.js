import { Collection } from "./fakeStore.js";
import { createAttendance } from "../utils/attendanceCore.js";
import { computeSchedule } from "../utils/attendanceRules.js";

export const RATE = 500;
// Wall-clock time on 2026-10-14 in Asia/Kolkata -> absolute Date
export const at = (hhmm, sec = 0, date = "2026-10-14") => {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(new Date(`${date}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+05:30`).getTime() + sec * 1000);
};

export const makeEnv = () => {
  const sessions = new Collection();
  const earnings = new Collection([["sessionId"]]);
  const adjustments = new Collection([["sessionId", "type"]]);
  const users = new Collection();
  const notes = [];
  const log = { earningCalls: 0, deductionCalls: 0, creditCalls: 0 };
  users.insert({ _id: "u1", sessionsIncluded: 10, sessionsUsed: 0 });
  const trainer = { _id: "t1", sessionRate: RATE };

  // Replicas of the real idempotent helpers (salary.js / credits.js) over the fake collections.
  const recordEarning = async (s, _t, type) => {
    log.earningCalls++;
    const ex = await earnings.findOne({ sessionId: s._id });
    if (ex) return ex;
    return earnings.insert({ sessionId: s._id, sessionRate: RATE, earning: RATE, earningType: type });
  };
  const recordDeduction = async (s) => {
    log.deductionCalls++;
    const ex = await adjustments.findOne({ sessionId: s._id, type: "trainer_no_show_deduction" });
    if (ex) return ex;
    return adjustments.insert({ sessionId: s._id, type: "trainer_no_show_deduction", originalAmount: RATE, amount: RATE, status: "active" });
  };
  const consumeCreditOnce = async (s) => {
    log.creditCalls++;
    if (s.bookedVia !== "user") return { consumed: false, reason: "legacy_already_deducted" };
    const claimed = await sessions.updateOne({ _id: s._id, creditConsumed: { $ne: true } }, { $set: { creditConsumed: true } });
    if (!claimed.modifiedCount) return { consumed: false, reason: "already_consumed" };
    const u = await users.findById(s.userId);
    if (u.sessionsUsed >= u.sessionsIncluded) { await sessions.updateOne({ _id: s._id }, { $set: { creditConsumed: false } }); return { consumed: false, reason: "no_credits" }; }
    await users.updateOne({ _id: s.userId }, { $inc: { sessionsUsed: 1 } });
    return { consumed: true };
  };

  const svc = () => createAttendance({
    Session: sessions, getTrainer: async () => trainer, recordEarning, recordDeduction, consumeCreditOnce,
    notify: async (n) => { notes.push(n); },
  });

  // A confirmed session at 11:00 IST, 45 minutes, with a meeting link.
  const addSession = (over = {}) => {
    const base = { userId: "u1", trainerId: "t1", status: "Scheduled", date: "2026-10-14", time: "11:00", durationMinutes: 45, bookedVia: "user", meetingLink: "https://meet.example/x", creditConsumed: false, trainerAttendance: "pending", clientAttendance: "pending", ...over };
    return sessions.insert({ ...base, ...computeSchedule({ date: base.date, time: base.time, timezone: "Asia/Kolkata", durationMinutes: base.durationMinutes }) });
  };
  return { sessions, earnings, adjustments, users, notes, log, svc, addSession, trainer };
};
