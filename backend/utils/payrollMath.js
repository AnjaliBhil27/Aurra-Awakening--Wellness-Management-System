// PURE payroll arithmetic (no database). Kept separate so the numbers can be unit-tested.
export const DEFAULT_SESSION_RATE = Number(process.env.DEFAULT_SESSION_RATE || 500);
export const rateFor = (trainer) => (trainer?.sessionRate != null ? trainer.sessionRate : DEFAULT_SESSION_RATE);

export const sum = (list) => list.reduce((a, x) => a + x.amount, 0);

export const buildRow = (trainer, m, earnings, p, adjustments = []) => {
  const paidCompleted = earnings.filter((e) => e.earningType !== "client_no_show");
  const noShowPaid = earnings.filter((e) => e.earningType === "client_no_show");
  const completed = paidCompleted.length;
  const earned = earnings.reduce((a, e) => a + e.earning, 0); // completed + paid client no-shows
  const frozen = p && p.status !== "PENDING" && p.snapshot;
  const sessions = frozen ? p.snapshot.completedSessions : completed;
  const sessionEarnings = frozen ? p.snapshot.sessionEarnings : earned;
  const clientNoShowSessions = frozen ? p.snapshot.clientNoShowSessions || 0 : noShowPaid.length;
  const active = adjustments.filter((a) => a.status === "active");
  const attendanceDeduction = frozen ? p.snapshot.attendanceDeductions || 0 : sum(active);
  const bonus = p?.bonus || 0;
  const manualDeduction = p?.deduction || 0;
  const deduction = manualDeduction + attendanceDeduction;
  const rates = [...new Set(earnings.map((e) => e.sessionRate))];
  return {
    trainerId: trainer._id,
    trainerCode: trainer.trainerId,
    trainerName: trainer.fullName,
    modality: trainer.modality,
    month: m,
    completedSessions: sessions,
    clientNoShowSessions,
    trainerNoShowSessions: active.length,
    sessionRate: rates.length === 1 ? rates[0] : rates.length === 0 ? rateFor(trainer) : null, // null => mixed rates
    rates,
    earnedSalary: sessionEarnings,
    bonus,
    manualDeduction,
    attendanceDeduction,
    deduction, // total = manual + attendance (what the existing columns show)
    netSalary: Math.max(0, sessionEarnings + bonus - deduction),
    paymentStatus: p?.status || "PENDING",
    approvedAt: p?.approvedAt || null,
    paymentDate: p?.paymentDate || null,
    paymentMethod: p?.paymentMethod || "",
    transactionId: p?.transactionId || "",
    remarks: p?.remarks || "",
  };
};

