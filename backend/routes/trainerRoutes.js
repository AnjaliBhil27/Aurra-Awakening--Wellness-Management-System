import express from "express";
import { protect } from "../middleware/auth.js";
import {
  addTrainer,
  getPublicTrainers,
  getAllTrainers,
  getTrainerById,
  updateTrainer,
  toggleTrainerStatus,
  resetTrainerCredentials,
  changeOwnPassword,
  updateMeetingPreference,
  getMyAvailability,
  updateMyAvailability,
  blockDate,
  unblockDate,
  getMySalary,
} from "../controllers/trainerController.js";

const router = express.Router();

router.get("/public", getPublicTrainers); // public: website Team section
router.post("/", protect(["admin"]), addTrainer);
router.get("/", protect(["admin"]), getAllTrainers);
router.get("/me/salary", protect(["trainer"]), getMySalary);
router.get("/:id", protect(["admin", "trainer"]), getTrainerById);
router.put("/:id", protect(["admin"]), updateTrainer);
router.patch("/:id/status", protect(["admin"]), toggleTrainerStatus);
router.post("/:id/reset-credentials", protect(["admin"]), resetTrainerCredentials);
router.post("/me/change-password", protect(["trainer"]), changeOwnPassword);
router.put("/me/profile", protect(["trainer"]), updateMeetingPreference);
router.get("/me/availability", protect(["trainer"]), getMyAvailability);
router.put("/me/availability", protect(["trainer"]), updateMyAvailability);
router.post("/me/blocked-dates", protect(["trainer"]), blockDate);
router.delete("/me/blocked-dates/:date", protect(["trainer"]), unblockDate);

export default router;
