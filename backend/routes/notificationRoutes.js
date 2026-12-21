import express from "express";
import { protect } from "../middleware/auth.js";
import { getMyNotifications, markAsRead, getAdminNotifications } from "../controllers/notificationController.js";

const router = express.Router();

router.get("/my", protect(["user", "trainer"]), getMyNotifications);
router.patch("/:id/read", protect(["user", "trainer"]), markAsRead);
router.get("/admin", protect(["admin"]), getAdminNotifications);

export default router;
