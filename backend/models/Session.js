import mongoose from "mongoose";
import { CANCELLED_STATUSES, TRAINER_NO_SHOW, CLIENT_NO_SHOW, DEFAULT_DURATION_MINUTES } from "../utils/sessionStatus.js";
import { computeSchedule } from "../utils/attendanceRules.js";

const sessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    trainerId: { type: mongoose.Schema.Types.ObjectId, ref: "Trainer", default: null },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: "Plan", required: true },
    modality: { type: String, required: true },
    date: { type: String, required: true },
    time: { type: String, required: true },
    status: {
      type: String,
      enum: [
        "Pending",
        "Confirmed",
        "Scheduled",
        "Completed",
        // Legacy values from the removed postponement feature. New sessions never get them, but existing
        // records keep them so they still load, display and complete normally (no data is altered).
        "Postponement Requested",
        "Postponement Approved",
        "Rescheduled",
        "Cancelled",
        TRAINER_NO_SHOW,
        CLIENT_NO_SHOW,
      ],
      default: "Pending",
    },
    meetingLink: { type: String, default: "" },
    adminNote: { type: String, default: "" },
    objective: { type: String, default: "" },
    trainerNotes: { type: String, default: "" },
    followUpNote: { type: String, default: "" },
    isOnline: { type: Boolean, default: true },
    // Cancellation / completion
    cancelledAt: { type: Date, default: null },
    cancelledBy: { type: String, enum: ["", "trainer", "admin", "system"], default: "" },
    cancellationType: { type: String, enum: ["", "trainer_no_show", "client_no_show"], default: "" },
    cancellationReason: { type: String, default: "" },
    completedAt: { type: Date, default: null },
    // Booking / credit tracking
    bookedVia: { type: String, enum: ["user", "trainer"] }, // undefined => legacy trainer-booked
    creditConsumed: { type: Boolean, default: false },       // true once the package credit was deducted
    slotActive: { type: Boolean, default: false },           // true while the slot is held (not Cancelled)
    // Session-wise salary (always computed on the backend, one entry per session)
    sessionRate: { type: Number, default: null },
    earning: { type: Number, default: 0 },

    // ---- Attendance tracking (all derived from authenticated backend events) ----
    durationMinutes: { type: Number, default: DEFAULT_DURATION_MINUTES, min: 5 },
    timezone: { type: String, default: "" },                    // IANA zone the date/time are expressed in
    scheduledStartAt: { type: Date, default: null },            // absolute UTC instants, recomputed whenever date/time change
    scheduledEndAt: { type: Date, default: null },
    trainerDeadlineAt: { type: Date, default: null },           // start + grace period
    trainerJoinedAt: { type: Date, default: null },
    clientJoinedAt: { type: Date, default: null },
    trainerAttendance: { type: String, enum: ["pending", "joined", "absent"], default: "pending" },
    clientAttendance: { type: String, enum: ["pending", "joined", "absent", "not_applicable"], default: "pending" },
    attendanceOutcome: { type: String, enum: ["", "completed", "trainer_no_show", "client_no_show", "legacy_not_evaluated"], default: "" },
    attendanceProcessedAt: { type: Date, default: null },       // set exactly once by the atomic status claim
    financialsAppliedAt: { type: Date, default: null },         // set once salary + credit effects are recorded
    completedBy: { type: String, enum: ["", "attendance", "trainer", "admin"], default: "" },
    trainerLateJoinAttemptAt: { type: Date, default: null },    // trainer tried to join after the deadline
    // What the outcome did to money / credits (display + audit; the ledgers are the source of truth)
    creditAdjustment: {
      action: { type: String, enum: ["none", "deducted"], default: "none" },
      amount: { type: Number, default: 0 },
    },
    salaryAdjustment: {
      action: { type: String, enum: ["none", "paid", "deducted", "waived"], default: "none" },
      amount: { type: Number, default: 0 },
      originalAmount: { type: Number, default: 0 },
    },
    // Cases that need a human look (late trainer join with client present, legacy sessions)
    needsAdminReview: { type: Boolean, default: false },
    reviewReason: { type: String, default: "" },
    reviewResolvedAt: { type: Date, default: null },
    reviewNote: { type: String, default: "" },
  },
  { timestamps: true }
);

// Only Completed sessions earn; salary is aggregated from these per month.
sessionSchema.pre("save", function (next) {
  this.slotActive = !CANCELLED_STATUSES.includes(this.status);
  // Completed sessions and client no-shows (trainer attended) are paid; trainer no-shows earn nothing.
  this.earning = this.status === "Completed" || this.status === CLIENT_NO_SHOW ? this.sessionRate || 0 : 0;
  next();
});

// Absolute attendance deadlines are derived from the wall-clock date/time in the session's own timezone.
// They are recomputed whenever the schedule changes, and a changed schedule starts attendance afresh so a
// previous schedule can never trigger a cancellation.
sessionSchema.pre("validate", function (next) {
  const scheduleChanged = this.isNew || this.isModified("date") || this.isModified("time") || this.isModified("durationMinutes") || this.isModified("timezone");
  if (scheduleChanged || !this.scheduledStartAt) {
    Object.assign(this, computeSchedule({ date: this.date, time: this.time, timezone: this.timezone, durationMinutes: this.durationMinutes }));
    if (!this.isNew && (this.isModified("date") || this.isModified("time"))) {
      this.trainerJoinedAt = null; this.clientJoinedAt = null;
      this.trainerAttendance = "pending"; this.clientAttendance = "pending";
      this.attendanceProcessedAt = null; this.attendanceOutcome = ""; this.trainerLateJoinAttemptAt = null;
    }
  }
  next();
});

// Hard guarantee against double booking: one non-cancelled session per trainer/date/time,
// enforced by MongoDB itself (so concurrent requests cannot both succeed).
sessionSchema.index(
  { trainerId: 1, date: 1, time: 1 },
  { unique: true, partialFilterExpression: { slotActive: true } }
);
sessionSchema.index({ userId: 1, status: 1 });
// Used by the attendance sweeper
sessionSchema.index({ status: 1, trainerDeadlineAt: 1 });
sessionSchema.index({ status: 1, scheduledEndAt: 1 });

export default mongoose.model("Session", sessionSchema);
