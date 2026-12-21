import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import connectDB from "../config/db.js";
import Plan from "../models/Plan.js";
import Trainer from "../models/Trainer.js";
import Practice from "../models/Practice.js";
import { generateTrainerId } from "../controllers/authController.js";

dotenv.config();

const run = async () => {
  await connectDB();

  // Day-based packages: N session days (credits) the user can spend on any dates they choose.
  // Safe to run repeatedly and on an existing database: plans are only inserted when a plan
  // with the same name does not exist, and nothing is ever deleted or modified.
  const dayPlans = [
    {
      name: "7-Day Plan",
      description: "Seven guided session days to use whenever it suits you. Days are not consecutive and do not expire by calendar date.",
      price: 4999,
      features: ["7 session days", "Use them on any dates you choose", "Online 1-on-1 sessions with your chosen trainer"],
      sessionCount: 7, modality: "All", validityDays: null, duration: "45-60 mins", status: "active",
    },
    {
      name: "10-Day Plan",
      description: "Ten guided session days to use at your own pace. Days are not consecutive and do not expire by calendar date.",
      price: 6999,
      features: ["10 session days", "Use them on any dates you choose", "Online 1-on-1 sessions with your chosen trainer"],
      sessionCount: 10, modality: "All", validityDays: null, duration: "45-60 mins", status: "active",
    },
  ];
  for (const plan of dayPlans) {
    if (!(await Plan.exists({ name: plan.name }))) {
      await Plan.create(plan);
      console.log(`Added plan: ${plan.name}`);
    }
  }

  const existingTrainer = await Trainer.countDocuments();
  if (existingTrainer === 0) {
    const passwordHash = await bcrypt.hash("Trainer@123", 10);
    await Trainer.insertMany([
      {
        trainerId: generateTrainerId(),
        sessionRate: 500,
        fullName: "Ananya Sharma",
        email: "ananya@aurraawakening.com",
        mobile: "9000000001",
        gender: "female",
        modality: "Meditation",
        specialization: "Meditation & Pranayama",
        experience: "8 years",
        bio: "Certified meditation and breathwork guide helping people find calm and clarity.",
        passwordHash,
        status: "active",
        mustResetPassword: false,
      },
      {
        trainerId: generateTrainerId(),
        sessionRate: 500,
        fullName: "Rohan Mehta",
        email: "rohan@aurraawakening.com",
        mobile: "9000000002",
        gender: "male",
        modality: "NLP Coaching",
        specialization: "NLP Coaching & Hypnotherapy",
        experience: "10 years",
        bio: "Clinical hypnotherapist and NLP practitioner focused on emotional wellness.",
        passwordHash,
        status: "active",
        mustResetPassword: false,
      },
    ]);
    console.log("Seeded demo trainers (password: Trainer@123)");
  }

  const existingPractices = await Practice.countDocuments();
  if (existingPractices === 0) {
    await Practice.insertMany([
      { name: "Morning Pranayama Flow", category: "Dynamic Yoga & Pranayama", description: "Gentle breathwork sequence to energize your morning.", duration: "15 mins", difficulty: "Beginner" },
      { name: "Sun Salutation Sequence", category: "Dynamic Yoga & Pranayama", description: "Classic flowing sequence to build strength and flexibility.", duration: "20 mins", difficulty: "Intermediate" },
      { name: "Guided Body Scan Meditation", category: "Meditation", description: "A calming practice to release tension and build awareness.", duration: "10 mins", difficulty: "Beginner" },
      { name: "Loving-Kindness Meditation", category: "Meditation", description: "Cultivate compassion for yourself and others.", duration: "15 mins", difficulty: "Beginner" },
      { name: "Anchoring Positive States", category: "NLP Coaching", description: "NLP technique to access confident, resourceful states on demand.", duration: "20 mins", difficulty: "Intermediate" },
      { name: "Reframing Limiting Beliefs", category: "NLP Coaching", description: "Shift unhelpful thought patterns into empowering ones.", duration: "25 mins", difficulty: "Intermediate" },
      { name: "Deep Relaxation Induction", category: "Clinical Hypnotherapy", description: "A guided induction to reach a deeply relaxed, receptive state.", duration: "20 mins", difficulty: "Beginner" },
      { name: "Reiki Self-Healing Session", category: "Reiki Healing", description: "Channel healing energy through simple self-Reiki hand positions.", duration: "20 mins", difficulty: "Beginner" },
      { name: "Ho'oponopono Forgiveness Practice", category: "Ho'oponopono", description: "The four sacred phrases to release, forgive and find peace.", duration: "10 mins", difficulty: "Beginner" },
    ]);
    console.log("Seeded demo practice library");
  }

  console.log("Seeding complete. Admin login uses ADMIN_EMAIL/ADMIN_PASSWORD from .env");
  process.exit(0);
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
