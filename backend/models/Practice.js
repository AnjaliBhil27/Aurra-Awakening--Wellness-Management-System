import mongoose from "mongoose";
import { MODALITIES } from "../utils/modalities.js";

const practiceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    // category always matches a modality name so practices can be filtered
    // per user/trainer modality.
    category: {
      type: String,
      enum: MODALITIES,
      required: true,
    },
    description: { type: String, default: "" },
    duration: { type: String, default: "15 mins" },
    difficulty: { type: String, enum: ["Beginner", "Intermediate", "Advanced", ""], default: "" },
    instructions: { type: String, default: "" },
    createdByTrainerId: { type: mongoose.Schema.Types.ObjectId, ref: "Trainer", default: null },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
  },
  { timestamps: true }
);

export default mongoose.model("Practice", practiceSchema);
