import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import { UPLOAD_ROOT } from "./utils/uploads.js";
import morgan from "morgan";
import connectDB from "./config/db.js";

import authRoutes from "./routes/authRoutes.js";
import planRoutes from "./routes/planRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import sessionRoutes from "./routes/sessionRoutes.js";
import trainerRoutes from "./routes/trainerRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import practiceRoutes from "./routes/practiceRoutes.js";
import messageRoutes from "./routes/messageRoutes.js";
import userRoutes from "./routes/userRoutes.js";

import { generatePayroll } from "./utils/salary.js";
import { startAttendanceScheduler } from "./utils/attendance.js";
import { backfillTrainerRequests } from "./utils/trainerRequestsService.js";

dotenv.config();
connectDB();

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || "*", credentials: true }));
app.use(express.json({ limit: "4mb" })); // trainer photo (<= 2 MB) arrives base64-encoded
app.use("/uploads", express.static(UPLOAD_ROOT, { maxAge: "7d", setHeaders: (res) => res.setHeader("X-Content-Type-Options", "nosniff") }));
app.use(morgan("dev"));

app.get("/api/health", (req, res) => res.json({ status: "ok", app: "AURRA Awakening API" }));

app.use("/api/auth", authRoutes);
app.use("/api/plans", planRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/sessions", sessionRoutes);
app.use("/api/trainers", trainerRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/practices", practiceRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/users", userRoutes);

app.use((req, res) => res.status(404).json({ message: "Route not found" }));

app.use((err, req, res, next) => {
  if (err.type === "entity.too.large") return res.status(413).json({ message: "The uploaded file is too large." });
  console.error(err.stack);
  res.status(500).json({ message: "Server error", error: err.message });
});

// Month-end payroll: generate on boot and then every 6 hours (idempotent)
const runPayroll = () => generatePayroll().catch((e) => console.error("Payroll generation failed:", e.message));
setTimeout(runPayroll, 5000);
setInterval(runPayroll, 6 * 60 * 60 * 1000);

// One-time, additive history rows for trainer relationships that pre-date request tracking (idempotent).
setTimeout(() => backfillTrainerRequests().catch((e) => console.error("Trainer request backfill failed:", e.message)), 6000);

// Attendance: trainer no-show / client no-show / auto-completion, evaluated server-side every minute
startAttendanceScheduler();

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`AURRA Awakening API running on port ${PORT}`));
