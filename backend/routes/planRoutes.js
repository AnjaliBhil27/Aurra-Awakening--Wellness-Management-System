import express from "express";
import { protect } from "../middleware/auth.js";
import {
  getActivePlans,
  getAllPlans,
  getPlanById,
  createPlan,
  updatePlan,
  deactivatePlan,
  deletePlan,
} from "../controllers/planController.js";

const router = express.Router();

router.get("/", getActivePlans); // public
router.get("/all", protect(["admin"]), getAllPlans);
router.get("/:id", getPlanById);
router.post("/", protect(["admin"]), createPlan);
router.put("/:id", protect(["admin"]), updatePlan);
router.patch("/:id/status", protect(["admin"]), deactivatePlan);
router.delete("/:id", protect(["admin"]), deletePlan);

export default router;
