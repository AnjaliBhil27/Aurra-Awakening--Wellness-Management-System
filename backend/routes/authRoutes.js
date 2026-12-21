import express from "express";
import { registerUser, loginUser, loginTrainer, loginAdmin, listTrainersForRegistration } from "../controllers/authController.js";

const router = express.Router();

router.get("/user/trainers", listTrainersForRegistration); // public: trainers shown on the registration form
router.post("/user/register", registerUser);
router.post("/user/login", loginUser);
router.post("/trainer/login", loginTrainer);
router.post("/admin/login", loginAdmin);

export default router;
