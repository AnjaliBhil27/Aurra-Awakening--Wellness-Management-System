import express from "express";
import { protect } from "../middleware/auth.js";
import {
  createPaymentOrder,
  verifyPayment,
  cancelPayment,
  getMyPayments,
  getAllPayments,
} from "../controllers/paymentController.js";

const router = express.Router();

router.post("/create-order", protect(["user"]), createPaymentOrder);
router.post("/cancel", protect(["user"]), cancelPayment);
router.post("/verify", protect(["user"]), verifyPayment);
router.get("/my", protect(["user"]), getMyPayments);
router.get("/all", protect(["admin"]), getAllPayments);

export default router;
