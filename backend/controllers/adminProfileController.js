import bcrypt from "bcryptjs";
import AdminProfile from "../models/AdminProfile.js";

const getDoc = async () =>
  (await AdminProfile.findOne({ key: "admin-singleton" })) || (await AdminProfile.create({ key: "admin-singleton" }));

const shape = (doc) => ({
  fullName: doc.fullName || "Admin",
  email: process.env.ADMIN_EMAIL?.trim().toLowerCase() || "",
  mobile: doc.mobile || "",
  city: doc.city || "",
  role: "admin",
  createdAt: doc.createdAt,
});

export const getAdminProfile = async (req, res) => {
  try {
    res.json(shape(await getDoc()));
  } catch (err) {
    res.status(500).json({ message: "Could not load profile", error: err.message });
  }
};

export const updateAdminProfile = async (req, res) => {
  try {
    const { fullName, mobile, city } = req.body;
    if (!fullName || fullName.trim().length < 2) return res.status(400).json({ message: "Please enter your full name." });
    if (mobile && !/^[+\d][\d\s-]{6,17}$/.test(mobile.trim())) return res.status(400).json({ message: "Please enter a valid mobile number." });
    const doc = await getDoc();
    doc.fullName = fullName.trim();
    doc.mobile = (mobile || "").trim();
    doc.city = (city || "").trim();
    await doc.save();
    res.json(shape(doc));
  } catch (err) {
    res.status(500).json({ message: "Could not update profile", error: err.message });
  }
};

export const changeAdminPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) return res.status(400).json({ message: "Current and new password are required." });
    if (newPassword.length < 6) return res.status(400).json({ message: "Password must be at least 6 characters." });
    const doc = await getDoc();
    const ok = doc.passwordHash
      ? await bcrypt.compare(currentPassword, doc.passwordHash)
      : currentPassword === process.env.ADMIN_PASSWORD?.trim();
    if (!ok) return res.status(400).json({ message: "Current password is incorrect." });
    doc.passwordHash = await bcrypt.hash(newPassword, 10);
    await doc.save();
    res.json({ message: "Password updated" });
  } catch (err) {
    res.status(500).json({ message: "Could not update password", error: err.message });
  }
};
