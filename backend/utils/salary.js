import SessionEarning from "../models/SessionEarning.js";
import SalaryPayment from "../models/SalaryPayment.js";
import SalaryAdjustment from "../models/SalaryAdjustment.js";
import Trainer from "../models/Trainer.js";

import { rateFor, buildRow, sum } from "./payrollMath.js";
export { DEFAULT_SESSION_RATE, rateFor } from "./payrollMath.js";
export const monthOf = (dateStr) => String(dateStr || "").slice(0, 7);
export const currentMonth = () => new Date().toISOString().slice(0, 7);

// Called when a session becomes Completed. Idempotent: one earning per session, ever.
// The trainer's CURRENT rate is snapshotted, so rate changes only affect future sessions.
// `type` = "completed" (normal) or "client_no_show" (trainer attended, client never joined - still paid).
export async function recordEarning(session, trainer, type = "completed") {
  const existing = await SessionEarning.findOne({ sessionId: session._id });
  if (existing) return existing;
  const rate = rateFor(trainer);
  try {
    const User = (await import("../models/User.js")).default;
    const user = await User.findById(session.userId).select("fullName");
    return await SessionEarning.create({
      sessionId: session._id,
      trainerId: session.trainerId,
      userId: session.userId,
      clientName: user?.fullName || "",
      sessionDate: session.date,
      time: session.time,
      month: monthOf(session.date),
      sessionRate: rate,
      earning: rate,
      sessionStatus: type === "client_no_show" ? "Cancelled - Client No Show" : "Completed",
      earningType: type,
      completedAt: session.completedAt || session.cancelledAt || new Date(),
    });
  } catch (e) {
    if (e.code === 11000) return SessionEarning.findOne({ sessionId: session._id }); // race: already created
    throw e;
  }
}


// First payroll month (>= the session's month) that is still open. If the session's own month was already
// Approved/Paid (e.g. the server was down for days), the deduction is carried into the next open month rather
// than being silently lost against a frozen payroll.
export async function openPayrollMonth(trainerId, sessionMonth) {
  let m = sessionMonth;
  for (let i = 0; i < 36; i++) {
    const p = await SalaryPayment.findOne({ trainerId, month: m }).select("status");
    if (!p || p.status === "PENDING") return m;
    const [y, mo] = m.split("-").map(Number);
    m = new Date(Date.UTC(y, mo, 1)).toISOString().slice(0, 7);
  }
  return m;
}

// Called for a trainer no-show. Idempotent: one deduction per session, ever (unique sessionId+type).
export async function recordDeduction(session, trainer) {
  const existing = await SalaryAdjustment.findOne({ sessionId: session._id, type: "trainer_no_show_deduction" });
  if (existing) return existing;
  const rate = rateFor(trainer);
  const sessionMonth = monthOf(session.date);
  try {
    const User = (await import("../models/User.js")).default;
    const user = await User.findById(session.userId).select("fullName");
    return await SalaryAdjustment.create({
      sessionId: session._id, trainerId: session.trainerId, userId: session.userId, clientName: user?.fullName || "",
      type: "trainer_no_show_deduction", sessionDate: session.date, time: session.time,
      sessionMonth, appliedMonth: await openPayrollMonth(session.trainerId, sessionMonth),
      originalAmount: rate, amount: rate,
      reason: session.cancellationReason || "Trainer did not join within the allowed time", outcome: "Cancelled - Trainer No Show",
    });
  } catch (e) {
    if (e.code === 11000) return SalaryAdjustment.findOne({ sessionId: session._id, type: "trainer_no_show_deduction" });
    throw e;
  }
}

// ADMIN: reverse a deduction (kept in the ledger as "waived"; never deleted).
export async function waiveDeduction(sessionId, by, note) {
  const r = await SalaryAdjustment.updateOne(
    { sessionId, type: "trainer_no_show_deduction", status: "active" },
    { $set: { status: "waived", waivedAt: new Date(), waivedBy: by, waiveNote: note || "" } }
  );
  return r.modifiedCount === 1;
}

export async function computeMonthlySalaries(trainer, onlyMonth) {
  const [all, payments, adjustments] = await Promise.all([
    SessionEarning.find({ trainerId: trainer._id }),
    SalaryPayment.find({ trainerId: trainer._id }),
    SalaryAdjustment.find({ trainerId: trainer._id }),
  ]);
  const payMap = Object.fromEntries(payments.map((p) => [p.month, p]));
  const adjByMonth = {};
  for (const a of adjustments) (adjByMonth[a.appliedMonth] ||= []).push(a);
  const byMonth = {};
  for (const e of all) (byMonth[e.month] ||= []).push(e);
  for (const m of Object.keys(adjByMonth)) byMonth[m] ||= [];
  for (const m of Object.keys(payMap)) byMonth[m] ||= [];
  if (!onlyMonth) byMonth[currentMonth()] ||= [];
  return Object.keys(byMonth)
    .filter((m) => !onlyMonth || m === onlyMonth)
    .sort()
    .reverse()
    .map((m) => buildRow(trainer, m, byMonth[m], payMap[m], adjByMonth[m] || []));
}

// Month-end payroll generation: creates a PENDING payroll record (with snapshot) for every
// trainer that earned in a closed month. Safe to run repeatedly.
export async function generatePayroll() {
  const cur = currentMonth();
  const months = [...new Set([...(await SessionEarning.distinct("month")), ...(await SalaryAdjustment.distinct("appliedMonth"))])].filter((m) => m < cur);
  let created = 0;
  for (const m of months) {
    const trainerIds = [...new Set([
      ...(await SessionEarning.distinct("trainerId", { month: m })).map(String),
      ...(await SalaryAdjustment.distinct("trainerId", { appliedMonth: m })).map(String),
    ])];
    for (const tid of trainerIds) {
      const exists = await SalaryPayment.findOne({ trainerId: tid, month: m });
      if (exists?.generatedAt) continue;
      const ev = await SessionEarning.find({ trainerId: tid, month: m });
      const adj = (await SalaryAdjustment.find({ trainerId: tid, appliedMonth: m })).filter((a) => a.status === "active");
      const earned = ev.reduce((a, e) => a + e.earning, 0);
      const attendanceDeductions = sum(adj);
      const p = exists || new SalaryPayment({ trainerId: tid, month: m });
      p.generatedAt = new Date();
      if (p.status === "PENDING") {
        p.snapshot = {
          completedSessions: ev.filter((e) => e.earningType !== "client_no_show").length,
          clientNoShowSessions: ev.filter((e) => e.earningType === "client_no_show").length,
          sessionEarnings: earned, attendanceDeductions,
          netPayable: Math.max(0, earned + p.bonus - p.deduction - attendanceDeductions),
        };
      }
      p.history.push({ action: "Payroll generated", by: "system", note: `${ev.length} paid sessions, ₹${earned}${attendanceDeductions ? `, attendance deductions ₹${attendanceDeductions}` : ""}` });
      await p.save();
      created++;
    }
  }
  return created;
}

export { Trainer };
