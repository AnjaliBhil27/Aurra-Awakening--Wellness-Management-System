import mongoose from "mongoose";

// Single admin account (credentials seeded via .env). This additive collection only
// stores editable profile details and an optional password override set from Settings.
const adminProfileSchema = new mongoose.Schema(
  {
    key: { type: String, default: "admin-singleton", unique: true },
    fullName: { type: String, default: "Admin", trim: true },
    mobile: { type: String, default: "", trim: true },
    city: { type: String, default: "", trim: true },
    passwordHash: { type: String, default: "" },
  },
  { timestamps: true }
);

export default mongoose.model("AdminProfile", adminProfileSchema);
