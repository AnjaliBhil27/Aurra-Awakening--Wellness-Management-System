import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { nanoid } from "nanoid";
import User from "../models/User.js";
import Trainer from "../models/Trainer.js";
import AdminProfile from "../models/AdminProfile.js";
import Notification from "../models/Notification.js";
import { MODALITIES, isValidModality } from "../utils/modalities.js";
import { requestState, statusSnapshot } from "../utils/trainerRequests.js";
import { publicTrainer, listSelectableTrainers } from "../utils/trainerCatalog.js";

const signToken = (id, role) =>
  jwt.sign({ id, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

// ---------- USER ----------
// Shape returned to the browser at register / login. The three statuses are independent of each other.
const userPayload = (user) => ({
  id: user._id,
  fullName: user.fullName,
  email: user.email,
  accountStatus: user.accountStatus,
  modality: user.modality,
  assignedTrainerId: user.assignedTrainerId,
  trainerAssignmentStatus: requestState(user),
  ...statusSnapshot(user),
  role: "user",
});

// PUBLIC (registration form): trainers a new user can pick for a modality. Same basic profile fields the logged-in
// trainer picker shows (name, photo, modality, short bio); never availability, contact details or rates.
export const listTrainersForRegistration = async (req, res) => {
  try {
    const { modality } = req.query;
    if (!modality || !isValidModality(modality)) return res.status(400).json({ message: "Please select a valid modality", validModalities: MODALITIES });
    const trainers = await listSelectableTrainers(modality);
    res.json({ modality, trainers: trainers.map(publicTrainer) });
  } catch (err) {
    res.status(500).json({ message: "Could not load trainers", error: err.message });
  }
};

// Step 1 of the journey: saves the registration (account stays "pending_payment" - no dashboard access yet) and
// signs the user in so they can continue to Trainer Selection -> Plan Selection -> Payment. Trainer choice is NOT part
// of this form: any trainerId in the body is ignored. A paid, active account only exists after verified payment.
export const registerUser = async (req, res) => {
  try {
    const { fullName, email, mobile, dob, gender, city, modality, password, confirmPassword } = req.body;

    if (!fullName || !email || !mobile || !password || !confirmPassword) {
      return res.status(400).json({ message: "Missing required fields" });
    }
    if (!modality || !isValidModality(modality)) {
      return res.status(400).json({ message: "Please select a valid modality", validModalities: MODALITIES });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ message: "Passwords do not match" });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return res.status(409).json({ message: "Email already registered" });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      fullName,
      email,
      mobile,
      dob: dob ? new Date(dob) : undefined,
      registrationDate: new Date(), // always server date; client value is ignored
      gender: gender || "",
      city,
      modality,
      passwordHash,
      accountStatus: "pending_payment",
      paymentStatus: "none",
    });

    await Notification.create({
      recipientId: user._id,
      recipientRole: "user",
      title: "Welcome to AURRA Awakening",
      message: "Registration successful. Next, choose your trainer and plan, then complete your payment to activate your dashboard.",
      type: "registration",
    });

    const token = signToken(user._id, "user");
    res.status(201).json({
      token,
      user: userPayload(user),
      trainerRequest: { sent: false },
      message: "Registration successful",
      redirectTo: "/select-trainer",
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: "Email already registered" });
    }
    if (err.name === "ValidationError" || err.name === "CastError") {
      return res.status(400).json({ message: err.message });
    }
    res.status(500).json({ message: "Registration failed", error: err.message });
  }
};

export const loginUser = async (req, res) => {
  try {
    const { password } = req.body;
    const email = req.body.email?.trim().toLowerCase();
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }
    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) return res.status(401).json({ message: "Invalid credentials" });

    const token = signToken(user._id, "user");
    res.json({ token, user: userPayload(user) });
  } catch (err) {
    res.status(500).json({ message: "Login failed", error: err.message });
  }
};

// ---------- TRAINER ----------
export const loginTrainer = async (req, res) => {
  try {
    const { password } = req.body;
    const email = req.body.email?.trim().toLowerCase();
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }
    const trainer = await Trainer.findOne({ email });
    if (!trainer) return res.status(401).json({ message: "Invalid credentials" });
    if (trainer.status !== "active") return res.status(403).json({ message: "Trainer account inactive" });

    const match = await bcrypt.compare(password, trainer.passwordHash);
    if (!match) return res.status(401).json({ message: "Invalid credentials" });

    const token = signToken(trainer._id, "trainer");
    res.json({
      token,
      trainer: {
        id: trainer._id,
        trainerId: trainer.trainerId,
        fullName: trainer.fullName,
        email: trainer.email,
        modality: trainer.modality,
        mustResetPassword: trainer.mustResetPassword,
        role: "trainer",
      },
    });
  } catch (err) {
    res.status(500).json({ message: "Login failed", error: err.message });
  }
};

// ---------- ADMIN ----------
// Single admin account. Seeded via seed/seed.js. Login only, no self-registration.
export const loginAdmin = async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;

    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD?.trim();

    if (!adminEmail || !adminPassword) {
      return res.status(500).json({
        message: "Admin login is not configured. Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env and restart the server.",
      });
    }

    // If the admin changed their password from Settings, that hash takes over from .env
    const adminDoc = await AdminProfile.findOne({ key: "admin-singleton" });
    const passwordOk = adminDoc?.passwordHash
      ? await bcrypt.compare(password || "", adminDoc.passwordHash)
      : password === adminPassword;

    if (email === adminEmail && passwordOk) {
      const token = signToken("admin-singleton", "admin");
      return res.json({ token, admin: { role: "admin", email, fullName: adminDoc?.fullName || "Admin" } });
    }
    return res.status(401).json({ message: "Invalid admin credentials" });
  } catch (err) {
    res.status(500).json({ message: "Login failed", error: err.message });
  }
};

export const generateTrainerId = () => `TRN-${nanoid(6).toUpperCase()}`;
export const generateTempPassword = () => nanoid(10);
