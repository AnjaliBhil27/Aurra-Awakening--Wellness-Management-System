import express from "express";
import { protect, requireActiveUser } from "../middleware/auth.js";
import {
  getLibrary,
  createPractice,
  getMyCreatedPractices,
  assignPractice,
  getAssignmentsForUser,
  getTrainerAssignments,
  getMyAssignments,
  completeAssignment,
} from "../controllers/practiceController.js";

const router = express.Router();

router.get("/", protect(["trainer", "user"]), requireActiveUser, getLibrary);
router.post("/", protect(["trainer"]), createPractice);
router.get("/mine", protect(["trainer"]), getMyCreatedPractices);
router.post("/assign", protect(["trainer"]), assignPractice);
router.get("/assignments/user/:userId", protect(["trainer"]), getAssignmentsForUser);
router.get("/assignments/trainer", protect(["trainer"]), getTrainerAssignments);
router.get("/assignments/my", protect(["user"]), requireActiveUser, getMyAssignments);
router.patch("/assignments/:id/complete", protect(["user"]), requireActiveUser, completeAssignment);

export default router;
