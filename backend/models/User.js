import mongoose from "mongoose";
import { MODALITIES } from "../utils/modalities.js";

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    dob: { type: Date },
    gender: { type: String, enum: ["male", "female", "other", ""], default: "" },
    city: { type: String, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["user"], default: "user" },
    modality: { type: String, enum: MODALITIES, required: true },
    assignedTrainerId: { type: mongoose.Schema.Types.ObjectId, ref: "Trainer", default: null },
    accountStatus: {
      type: String,
      enum: ["pending_payment", "active", "suspended"],
      default: "pending_payment",
    },
    paymentStatus: {
      type: String,
      enum: ["none", "pending", "successful", "failed"],
      default: "none",
    },
    activePlanId: { type: mongoose.Schema.Types.ObjectId, ref: "Plan", default: null },
    sessionsIncluded: { type: Number, default: 0 },
    sessionsUsed: { type: Number, default: 0 },
    planPurchaseDate: { type: Date },
    planValidTill: { type: Date },
    registrationDate: { type: Date, default: Date.now },
    // Queued renewal (next subscription) - activates when the current one expires
    nextPlanId: { type: mongoose.Schema.Types.ObjectId, ref: "Plan", default: null },
    nextPlanStartDate: { type: Date },
    nextPlanValidTill: { type: Date },
    nextSessionsIncluded: { type: Number, default: 0 },
    // Trainer <-> client relationship state (the "trainerRequestStatus" shown in the dashboards). Independent of
    // accountStatus / paymentStatus. "rejected" = the trainer declined and the user has not chosen again yet.
    trainerAssignmentStatus: { type: String, enum: ["none", "pending", "accepted", "rejected"], default: "none" },
    trainerAssignedAt: { type: Date },
    trainerAcceptedAt: { type: Date },
    goals: [
      {
        title: { type: String, required: true },
        description: { type: String, default: "" },
        progress: { type: Number, default: 0 },
        status: { type: String, enum: ["Not Started", "In Progress", "Completed"], default: "Not Started" },
        targetDate: { type: String, default: "" },
      },
    ],
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
