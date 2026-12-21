import express from "express";
import { protect } from "../middleware/auth.js";
import {
  getDashboardOverview,
  getAllUsers,
  getUserById,
  getEligibleTrainersForUser,
  assignTrainer,
  getTrainerRequests,
} from "../controllers/adminController.js";

import { getAdminProfile, updateAdminProfile, changeAdminPassword } from "../controllers/adminProfileController.js";
import { getMonthSessions, getMonthAdjustments, getSalaryOverview, setSessionRate, updateMonthlyPayment } from "../controllers/salaryController.js";

const router = express.Router();

router.get("/me", protect(["admin"]), getAdminProfile);
router.put("/me", protect(["admin"]), updateAdminProfile);
router.post("/me/change-password", protect(["admin"]), changeAdminPassword);

router.get("/overview", protect(["admin"]), getDashboardOverview);
router.get("/users", protect(["admin"]), getAllUsers);
router.get("/users/:id", protect(["admin"]), getUserById);
router.get("/users/:id/eligible-trainers", protect(["admin"]), getEligibleTrainersForUser);
router.patch("/users/:id/assign-trainer", protect(["admin"]), assignTrainer);

router.get("/trainer-requests", protect(["admin"]), getTrainerRequests);

router.get("/salary", protect(["admin"]), getSalaryOverview);
router.patch("/salary/:trainerId/rate", protect(["admin"]), setSessionRate);
router.get("/salary/:trainerId/:month/sessions", protect(["admin"]), getMonthSessions);
router.get("/salary/:trainerId/:month/adjustments", protect(["admin"]), getMonthAdjustments);
router.put("/salary/:trainerId/:month", protect(["admin"]), updateMonthlyPayment);

export default router;
