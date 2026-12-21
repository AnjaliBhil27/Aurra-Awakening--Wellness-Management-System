import express from "express";
import { protect, requireActiveUser } from "../middleware/auth.js";
import {
  getTrainerConversations,
  getMyTrainer,
  getConversation,
  sendMessage,
} from "../controllers/messageController.js";

const router = express.Router();

router.get("/conversations", protect(["trainer"]), getTrainerConversations);
router.get("/my-trainer", protect(["user"]), requireActiveUser, getMyTrainer);
router.get("/:otherId", protect(["trainer", "user"]), requireActiveUser, getConversation);
router.post("/:otherId", protect(["trainer", "user"]), requireActiveUser, sendMessage);

export default router;
