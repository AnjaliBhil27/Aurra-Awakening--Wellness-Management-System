import mongoose from "mongoose";

const practiceAssignmentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    trainerId: { type: mongoose.Schema.Types.ObjectId, ref: "Trainer", required: true },
    practiceId: { type: mongoose.Schema.Types.ObjectId, ref: "Practice", required: true },
    frequency: { type: String, default: "Daily" },
    startDate: { type: String, default: "" },
    dueDate: { type: String, default: "" },
    instructions: { type: String, default: "" },
    status: { type: String, enum: ["Not Started", "In Progress", "Completed"], default: "Not Started" },
    completions: [{ type: String }], // array of yyyy-mm-dd date strings
  },
  { timestamps: true }
);

export default mongoose.model("PracticeAssignment", practiceAssignmentSchema);
