import mongoose from "mongoose";

// Immutable salary-adjustment ledger. One record per (session, type): the unique index is what makes a
// trainer no-show deduction idempotent, so refreshes, retries or two server instances can never deduct twice.
// A deduction is only ever "waived" (reversed by Admin) - never edited or deleted - so history stays auditable.
const salaryAdjustmentSchema = new mongoose.Schema(
  {
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: "Session", required: true },
    trainerId: { type: mongoose.Schema.Types.ObjectId, ref: "Trainer", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    clientName: { type: String, default: "" },
    type: { type: String, enum: ["trainer_no_show_deduction"], required: true },
    sessionDate: { type: String, required: true },   // "YYYY-MM-DD"
    time: { type: String, default: "" },
    sessionMonth: { type: String, required: true },  // month the session belonged to
    appliedMonth: { type: String, required: true, index: true }, // payroll month the deduction counts in
    originalAmount: { type: Number, required: true, min: 0 },    // the session rate that would have been paid
    amount: { type: Number, required: true, min: 0 },            // amount deducted
    reason: { type: String, default: "" },
    outcome: { type: String, default: "Cancelled - Trainer No Show" },
    status: { type: String, enum: ["active", "waived"], default: "active" },
    waivedAt: { type: Date, default: null },
    waivedBy: { type: String, default: "" },
    waiveNote: { type: String, default: "" },
  },
  { timestamps: true }
);
salaryAdjustmentSchema.index({ sessionId: 1, type: 1 }, { unique: true });

export default mongoose.model("SalaryAdjustment", salaryAdjustmentSchema);
