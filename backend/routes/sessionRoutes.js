import express from "express";
import { protect, requireActiveUser } from "../middleware/auth.js";
import {
  bookMySession,
  getBookingAvailability,
  getBookingSlots,
  getMySessions,
  getTrainerSessions,
  getTrainerUsers,
  addMeetingLink,
  getAllSessions,
  markCompleted,
  cancelSession,
  getSessionById,
  updateSessionNotes,
  getTrainerDaySlots,
  getAvailabilityOverview,
  joinSession,
  reviewSession,
  runSweepNow,
} from "../controllers/sessionController.js";

const router = express.Router();

// Users book their own sessions with their permanently assigned trainer.
// (The old trainer-side "book-for-client" endpoint has been removed.)
router.get("/booking/availability", protect(["user"]), requireActiveUser, getBookingAvailability);
router.get("/booking/slots", protect(["user"]), requireActiveUser, getBookingSlots);
router.post("/book", protect(["user"]), requireActiveUser, bookMySession);
router.get("/my", protect(["user"]), requireActiveUser, getMySessions);

router.get("/:sessionId/detail", protect(["trainer", "user", "admin"]), requireActiveUser, getSessionById);
router.patch("/:sessionId/notes", protect(["trainer"]), updateSessionNotes);

router.get("/trainer/:trainerId", protect(["trainer", "admin"]), getTrainerSessions);
router.get("/trainer/:trainerId/slots", protect(["trainer", "admin"]), getTrainerDaySlots);
router.get("/availability-overview", protect(["admin"]), getAvailabilityOverview);
router.get("/trainer/:trainerId/users", protect(["trainer", "admin"]), getTrainerUsers);
router.patch("/:sessionId/meeting-link", protect(["trainer"]), addMeetingLink);
router.post("/:sessionId/join", protect(["trainer", "user"]), requireActiveUser, joinSession);
router.patch("/:sessionId/review", protect(["admin"]), reviewSession);
router.post("/attendance/run", protect(["admin"]), runSweepNow);
router.patch("/:sessionId/complete", protect(["trainer", "admin"]), markCompleted);
router.patch("/:sessionId/cancel", protect(["trainer"]), cancelSession);

router.get("/all", protect(["admin"]), getAllSessions);

export default router;
