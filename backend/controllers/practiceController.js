import Practice from "../models/Practice.js";
import PracticeAssignment from "../models/PracticeAssignment.js";
import Session from "../models/Session.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import Trainer from "../models/Trainer.js";

const verifyRelationship = async (trainerId, userId) => {
  const exists = await Session.exists({ trainerId, userId });
  return !!exists;
};

// Resolves the modality that scopes what this requester is allowed to see.
// Returns null for admins (unscoped) or if the profile can't be found.
const getRequesterModality = async (reqUser) => {
  if (reqUser.role === "user") {
    const user = await User.findById(reqUser.id).select("modality");
    return user?.modality || null;
  }
  if (reqUser.role === "trainer") {
    const trainer = await Trainer.findById(reqUser.id).select("modality");
    return trainer?.modality || null;
  }
  return null; // admin sees everything
};

// Library - visible to trainers & users, always scoped to their own modality.
// This is enforced server-side (not just filtered on the frontend) so a
// crafted request can't retrieve another modality's practices.
export const getLibrary = async (req, res) => {
  const modality = await getRequesterModality(req.user);
  const filter = { status: "active" };
  if (modality) filter.category = modality;
  const practices = await Practice.find(filter).sort({ category: 1, name: 1 });
  res.json(practices);
};

// TRAINER: create a practice (added to shared library).
// The category is always forced to the trainer's own modality, regardless
// of what the client sends, so a trainer can never seed another modality's
// library via the API.
export const createPractice = async (req, res) => {
  try {
    const trainer = await Trainer.findById(req.user.id).select("modality");
    if (!trainer) return res.status(404).json({ message: "Trainer not found" });

    const { name, description, duration, difficulty, instructions } = req.body;
    const practice = await Practice.create({
      name,
      category: trainer.modality,
      description,
      duration,
      difficulty,
      instructions,
      createdByTrainerId: req.user.id,
    });
    res.status(201).json(practice);
  } catch (err) {
    res.status(500).json({ message: "Could not create practice", error: err.message });
  }
};

export const getMyCreatedPractices = async (req, res) => {
  const practices = await Practice.find({ createdByTrainerId: req.user.id }).sort({ createdAt: -1 });
  res.json(practices);
};

// TRAINER: assign practice to an authorized client
export const assignPractice = async (req, res) => {
  try {
    const { userId, practiceId, frequency, startDate, dueDate, instructions } = req.body;
    const authorized = await verifyRelationship(req.user.id, userId);
    if (!authorized) return res.status(403).json({ message: "This client is not assigned to you" });

    const [trainer, user, practice] = await Promise.all([
      Trainer.findById(req.user.id).select("modality"),
      User.findById(userId).select("modality"),
      Practice.findById(practiceId).select("category"),
    ]);
    if (!practice) return res.status(404).json({ message: "Practice not found" });
    if (!trainer || !user || practice.category !== trainer.modality || user.modality !== trainer.modality) {
      return res.status(403).json({ message: "This practice is not available for this client's modality" });
    }

    const assignment = await PracticeAssignment.create({
      userId,
      trainerId: req.user.id,
      practiceId,
      frequency,
      startDate,
      dueDate: dueDate || "",
      instructions,
    });

    await Notification.create({
      recipientId: userId,
      recipientRole: "user",
      title: "New Practice Assigned",
      message: "Your trainer has assigned you a new practice.",
      type: "practice_assigned",
    });

    res.status(201).json(assignment);
  } catch (err) {
    res.status(500).json({ message: "Could not assign practice", error: err.message });
  }
};

// TRAINER: view a client's assigned practices (relationship checked)
export const getAssignmentsForUser = async (req, res) => {
  const { userId } = req.params;
  const authorized = await verifyRelationship(req.user.id, userId);
  if (!authorized) return res.status(403).json({ message: "This client is not assigned to you" });
  const assignments = await PracticeAssignment.find({ userId, trainerId: req.user.id }).populate("practiceId");
  res.json(assignments);
};

// TRAINER: all assignments made by this trainer (for dashboard + progress views)
export const getTrainerAssignments = async (req, res) => {
  const assignments = await PracticeAssignment.find({ trainerId: req.user.id })
    .populate("practiceId")
    .populate("userId", "fullName email")
    .sort({ createdAt: -1 });
  res.json(assignments);
};

// USER: own assignments
export const getMyAssignments = async (req, res) => {
  const assignments = await PracticeAssignment.find({ userId: req.user.id })
    .populate("practiceId")
    .populate("trainerId", "fullName")
    .sort({ createdAt: -1 });
  res.json(assignments);
};

// USER: mark today's practice complete
export const completeAssignment = async (req, res) => {
  const assignment = await PracticeAssignment.findById(req.params.id);
  if (!assignment) return res.status(404).json({ message: "Assignment not found" });
  if (String(assignment.userId) !== req.user.id) {
    return res.status(403).json({ message: "Not your assignment" });
  }
  const today = new Date().toISOString().split("T")[0];
  if (!assignment.completions.includes(today)) {
    assignment.completions.push(today);
  }
  assignment.status = assignment.status === "Not Started" ? "In Progress" : assignment.status;
  await assignment.save();
  res.json(assignment);
};
