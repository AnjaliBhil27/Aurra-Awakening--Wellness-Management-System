import mongoose from "mongoose";

// One payroll record per trainer per month. Session counts / earnings are always
// derived from the SessionEarning ledger; once a month is Approved/Paid a snapshot is frozen here.
const salaryPaymentSchema = new mongoose.Schema(
  {
    trainerId: { type: mongoose.Schema.Types.ObjectId, ref: "Trainer", required: true },
    month: { type: String, required: true }, // "YYYY-MM"
    status: { type: String, enum: ["PENDING", "APPROVED", "PAID"], default: "PENDING" },
    bonus: { type: Number, default: 0, min: 0 },
    deduction: { type: Number, default: 0, min: 0 },
    approvedAt: { type: Date, default: null },
    paymentDate: { type: Date, default: null },
    paymentMethod: { type: String, default: "" },
    transactionId: { type: String, default: "" },
    remarks: { type: String, default: "" },
    generatedAt: { type: Date, default: null }, // set by month-end payroll generation
    snapshot: {
      completedSessions: { type: Number, default: 0 },
      sessionEarnings: { type: Number, default: 0 },
      clientNoShowSessions: { type: Number, default: 0 },
      attendanceDeductions: { type: Number, default: 0 },
      netPayable: { type: Number, default: 0 },
    },
    history: [{ action: String, by: String, at: { type: Date, default: Date.now }, note: String }],
  },
  { timestamps: true }
);
salaryPaymentSchema.index({ trainerId: 1, month: 1 }, { unique: true });

export default mongoose.model("SalaryPayment", salaryPaymentSchema);
