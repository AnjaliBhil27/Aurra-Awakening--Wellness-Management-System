import mongoose from "mongoose";

// Immutable earning ledger: exactly ONE record per completed session (unique sessionId).
// The rate is a snapshot taken at completion time, so later rate changes never alter history.
const sessionEarningSchema = new mongoose.Schema(
  {
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: "Session", required: true, unique: true },
    trainerId: { type: mongoose.Schema.Types.ObjectId, ref: "Trainer", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    clientName: { type: String, default: "" },
    sessionDate: { type: String, required: true }, // "YYYY-MM-DD"
    time: { type: String, default: "" },
    month: { type: String, required: true, index: true }, // "YYYY-MM"
    sessionRate: { type: Number, required: true, min: 0 },
    earning: { type: Number, required: true, min: 0 },
    sessionStatus: { type: String, default: "Completed" },
    // "completed" = normal paid session; "client_no_show" = trainer attended, client never joined (still paid)
    earningType: { type: String, enum: ["completed", "client_no_show"], default: "completed" },
    completedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.model("SessionEarning", sessionEarningSchema);
