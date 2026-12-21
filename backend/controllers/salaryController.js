import Trainer from "../models/Trainer.js";
import SalaryPayment from "../models/SalaryPayment.js";
import SessionEarning from "../models/SessionEarning.js";
import SalaryAdjustment from "../models/SalaryAdjustment.js";
import Notification from "../models/Notification.js";
import { computeMonthlySalaries, generatePayroll } from "../utils/salary.js";

// ADMIN: payroll rows for all trainers (earnings come from the ledger)
export const getSalaryOverview = async (req, res) => {
  try {
    await generatePayroll();
    const trainers = await Trainer.find().sort({ fullName: 1 });
    const rows = [];
    for (const t of trainers) rows.push(...(await computeMonthlySalaries(t, req.query.month)));
    rows.sort((a, b) => b.month.localeCompare(a.month) || a.trainerName.localeCompare(b.trainerName));
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: "Could not load payroll", error: err.message });
  }
};

// ADMIN: review the completed sessions behind one trainer-month
export const getMonthSessions = async (req, res) => {
  const { trainerId, month } = req.params;
  const list = await SessionEarning.find({ trainerId, month }).sort({ sessionDate: 1, time: 1 });
  res.json(list);
};

// ADMIN: automatic attendance adjustments (trainer no-show deductions) that count in one trainer-month.
export const getMonthAdjustments = async (req, res) => {
  const { trainerId, month } = req.params;
  const list = await SalaryAdjustment.find({ trainerId, appliedMonth: month }).sort({ sessionDate: 1, time: 1 });
  res.json(list);
};

// ADMIN: change rate. Affects FUTURE completed sessions only; ledger entries keep their saved rate.
export const setSessionRate = async (req, res) => {
  try {
    const rate = Number(req.body.sessionRate);
    if (!Number.isFinite(rate) || rate < 0) return res.status(400).json({ message: "Session rate must be a non-negative number" });
    const trainer = await Trainer.findByIdAndUpdate(req.params.trainerId, { sessionRate: rate }, { new: true });
    if (!trainer) return res.status(404).json({ message: "Trainer not found" });
    res.json({ message: "Session rate updated for future sessions", sessionRate: rate });
  } catch (err) {
    res.status(500).json({ message: "Could not update rate", error: err.message });
  }
};

const ORDER = { PENDING: 0, APPROVED: 1, PAID: 2 };

// ADMIN: bonus/deduction + status flow Pending -> Approved -> Paid
export const updateMonthlyPayment = async (req, res) => {
  try {
    const { trainerId, month } = req.params;
    if (!/^\d{4}-\d{2}$/.test(month)) return res.status(400).json({ message: "Invalid month" });
    const trainer = await Trainer.findById(trainerId);
    if (!trainer) return res.status(404).json({ message: "Trainer not found" });

    const p = (await SalaryPayment.findOne({ trainerId, month })) || new SalaryPayment({ trainerId, month });
    const { status = p.status, bonus, deduction, paymentDate, paymentMethod, transactionId, remarks } = req.body;
    if (!(status in ORDER)) return res.status(400).json({ message: "Invalid status" });
    if (p.status === "PAID") return res.status(400).json({ message: "Paid payroll is locked" });
    if (ORDER[status] < ORDER[p.status]) return res.status(400).json({ message: "Status cannot move backwards" });
    if (ORDER[status] - ORDER[p.status] > 1) return res.status(400).json({ message: "Approve payroll before marking it Paid" });

    if (p.status === "PENDING") { // bonus/deduction editable until approved
      const b = Number(bonus ?? p.bonus), d = Number(deduction ?? p.deduction);
      if (!Number.isFinite(b) || b < 0 || !Number.isFinite(d) || d < 0) {
        return res.status(400).json({ message: "Bonus and deduction must be non-negative numbers" });
      }
      p.bonus = b; p.deduction = d;
    }
    if (remarks !== undefined) p.remarks = remarks;

    const ev = await SessionEarning.find({ trainerId, month });
    const earned = ev.reduce((a, e) => a + e.earning, 0);
    const attendanceDeductions = (await SalaryAdjustment.find({ trainerId, appliedMonth: month, status: "active" })).reduce((a, x) => a + x.amount, 0);
    if (status === "APPROVED" && p.status === "PENDING") {
      p.snapshot = {
        completedSessions: ev.filter((e) => e.earningType !== "client_no_show").length,
        clientNoShowSessions: ev.filter((e) => e.earningType === "client_no_show").length,
        sessionEarnings: earned, attendanceDeductions,
        netPayable: Math.max(0, earned + p.bonus - p.deduction - attendanceDeductions),
      };
      p.status = "APPROVED"; p.approvedAt = new Date();
      p.history.push({ action: "Approved", by: "admin", note: `Net ₹${p.snapshot.netPayable}${attendanceDeductions ? ` (incl. attendance deductions ₹${attendanceDeductions})` : ""}` });
    } else if (status === "PAID" && p.status === "APPROVED") {
      if (!paymentDate || !paymentMethod || !transactionId) {
        return res.status(400).json({ message: "Payment date, method and transaction ID are required to mark as Paid" });
      }
      p.status = "PAID"; p.paymentDate = new Date(paymentDate);
      p.paymentMethod = paymentMethod; p.transactionId = transactionId;
      p.history.push({ action: "Paid", by: "admin", note: `${paymentMethod} ${transactionId}` });
      await Notification.create({
        recipientId: trainer._id, recipientRole: "trainer", title: "Salary Paid",
        message: `Your payout for ${month} has been marked as paid.`, type: "salary",
      });
    } else {
      p.history.push({ action: "Updated", by: "admin", note: `bonus ${p.bonus}, deduction ${p.deduction}` });
    }
    await p.save();
    const [row] = await computeMonthlySalaries(trainer, month);
    res.json(row);
  } catch (err) {
    res.status(500).json({ message: "Could not update payroll", error: err.message });
  }
};
