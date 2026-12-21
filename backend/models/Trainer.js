import mongoose from "mongoose";
import { MODALITIES } from "../utils/modalities.js";

const trainerSchema = new mongoose.Schema(
  {
    trainerId: { type: String, required: true, unique: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    gender: { type: String, enum: ["male", "female", "other", ""], default: "" },
    // Canonical modality this trainer serves. Drives all client/session/practice filtering.
    modality: { type: String, enum: MODALITIES, required: true },
    specialization: { type: String, required: true },
    experience: { type: String },
    bio: { type: String },
    profilePhoto: { type: String, default: "" },
    sessionRate: { type: Number, min: 0, default: null }, // INR per completed session, set by Admin at registration
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["trainer"], default: "trainer" },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    timezone: { type: String, default: "" }, // IANA zone for this trainer's sessions; empty = application default
    mustResetPassword: { type: Boolean, default: true },
    qualifications: { type: String, default: "" },
    certifications: { type: String, default: "" },
    languages: { type: String, default: "" },
    modalities: [{ type: String }],
    availability: {
      workingDays: { type: [String], default: ["Mon", "Tue", "Wed", "Thu", "Fri"] },
      startTime: { type: String, default: "09:00" },
      endTime: { type: String, default: "18:00" },
      breakStart: { type: String, default: "13:00" },
      breakEnd: { type: String, default: "14:00" },
      blockedDates: { type: [String], default: [] },
      // Per-day time slots. Authoritative once slotsConfigured is true; before that the
      // legacy workingDays/startTime/endTime/break fields are converted on the fly.
      slots: { type: [{ day: String, start: String, end: String, _id: false }], default: [] },
      slotsConfigured: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

export default mongoose.model("Trainer", trainerSchema);
