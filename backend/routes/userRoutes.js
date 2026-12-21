import express from "express";
import { protect, requireActiveUser } from "../middleware/auth.js";
import {
  getMyProfile, updateMyProfile, getClientForTrainer, getAssignedClients, getMyClients, getMyClientRequests,
  acceptClient, rejectClient, getAvailableTrainers, selectTrainer, getMyTrainerRequest, cancelMyTrainerRequest, getMyPlanSummary,
} from "../controllers/userController.js";

const router = express.Router();

router.get("/my-clients", protect(["trainer"]), getMyClients);
router.get("/my-requests", protect(["trainer"]), getMyClientRequests);
router.patch("/client/:id/accept", protect(["trainer"]), acceptClient);
router.patch("/client/:id/reject", protect(["trainer"]), rejectClient);
router.get("/client/:id", protect(["trainer"]), getClientForTrainer);
router.get("/trainer/:trainerId/assigned", protect(["trainer", "admin"]), getAssignedClients);
router.get("/me", protect(["user"]), getMyProfile);
router.get("/me/plan-summary", protect(["user"]), requireActiveUser, getMyPlanSummary);
router.get("/trainers/available", protect(["user"]), getAvailableTrainers);
router.post("/me/select-trainer", protect(["user"]), selectTrainer);
router.get("/me/trainer-request", protect(["user"]), getMyTrainerRequest);
router.post("/me/trainer-request/cancel", protect(["user"]), cancelMyTrainerRequest);
router.put("/me", protect(["user"]), updateMyProfile);

export default router;
