import mongoose from "mongoose";

// One row per "user asked trainer X to take them on" request. It is the audit trail behind the
// live state kept on the User (assignedTrainerId + trainerAssignmentStatus), and it is what lets the
// Admin dashboard show rejected / withdrawn requests that no longer appear anywhere else.
//   pending   -> waiting for the trainer (the user can still choose a plan and pay meanwhile)
//   accepted  -> trainer agreed
//   rejected  -> trainer declined (user is free to choose another trainer; payment is untouched)
//   cancelled -> user withdrew a pending request
const trainerRequestSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    trainerId: { type: mongoose.Schema.Types.ObjectId, ref: "Trainer", required: true },
    modality: { type: String, required: true },
    status: { type: String, enum: ["pending", "accepted", "rejected", "cancelled"], default: "pending" },
    // true while the request is pending or accepted. A partial unique index on it guarantees a user can
    // never have two live requests, even if two requests arrive at the same instant.
    open: { type: Boolean, default: true },
    requestedAt: { type: Date, default: Date.now },
    respondedAt: { type: Date, default: null },
    reason: { type: String, default: "" },
  },
  { timestamps: true }
);

trainerRequestSchema.index({ userId: 1 }, { unique: true, partialFilterExpression: { open: true } });
trainerRequestSchema.index({ trainerId: 1, status: 1 });
trainerRequestSchema.index({ userId: 1, status: 1 });

export default mongoose.model("TrainerRequest", trainerRequestSchema);
