import mongoose from "mongoose";
import { MODALITIES } from "../utils/modalities.js";

const planSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    description: { type: String, default: "" },
    price: { type: Number, required: true },
    features: [{ type: String }],
    // Day-based package: number of session days (credits) included. Used whenever the user
    // chooses - the days are NOT consecutive calendar days.
    sessionCount: { type: Number, required: true, default: 1, min: 1 },
    // Which modality this package is for. "All" (or missing on legacy plans) = every modality.
    modality: { type: String, enum: [...MODALITIES, "All"], default: "All" },
    // OPTIONAL expiry window. null = the credits never expire (default for day-based packages).
    validityDays: { type: Number, default: null, min: 1 },
    duration: { type: String, default: "45-60 mins" },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
  },
  { timestamps: true }
);

export default mongoose.model("Plan", planSchema);
