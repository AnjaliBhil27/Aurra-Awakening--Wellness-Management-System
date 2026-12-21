import Trainer from "../models/Trainer.js";
import TrainerRequest from "../models/TrainerRequest.js";
import { normalizeAvailability } from "./availability.js";

// Trainer information shown to users is deliberately basic: name, photo, modality and a short introduction.
// No availability, time slots, contact details, rate or any scheduling data is ever sent to a client.
export const TRAINER_PROFILE_FIELDS = "fullName modality bio profilePhoto status availability specialization experience qualifications certifications languages";

export const publicTrainer = (t) => ({
  _id: t._id,
  fullName: t.fullName,
  profilePhoto: t.profilePhoto || "",
  modality: t.modality,
  bio: t.bio || "",
  specialization: t.specialization || "",
  experience: t.experience || "",
  qualifications: t.qualifications || "",
  certifications: t.certifications || "",
  languages: t.languages || "",
});

// Active trainers for the public website Team section (same safe public fields; no contact, rate or schedule).
export const listPublicTeam = async () => {
  const trainers = await Trainer.find({ status: "active" }).select(TRAINER_PROFILE_FIELDS).sort({ fullName: 1 });
  return trainers.map(publicTrainer);
};

// Availability is only used server-side to hide trainers who could never take a booking; it is not exposed.
export const isBookable = (t) => t.status === "active" && normalizeAvailability(t.availability).slots.length > 0;

// Trainers a user may be offered for `modality`: active, bookable, and not one who already declined this user.
// `userId` is optional (registration has no user yet).
export const listSelectableTrainers = async (modality, userId = null) => {
  let declinedIds = [];
  if (userId) {
    const declined = await TrainerRequest.find({ userId, status: "rejected" }).select("trainerId").lean();
    declinedIds = declined.map((r) => r.trainerId);
  }
  const trainers = await Trainer.find({ modality, status: "active", _id: { $nin: declinedIds } })
    .select(TRAINER_PROFILE_FIELDS).sort({ fullName: 1 });
  return trainers.filter(isBookable);
};

// Single eligibility check used for registration, "select another trainer" and the admin fallback.
// `user` is { _id?, modality, accountStatus? } - for registration pass { modality } only.
// `lockModality`: the trainer must belong to user.modality. Defaults to true once the user has paid (a paid user keeps
// their modality); registration passes true because the trainer must match the modality chosen on the form.
// Returns { ok: true, trainer } or { ok: false, status, message }.
export const checkTrainerEligibility = async (user, trainerId, { lockModality = true } = {}) => {
  if (!trainerId || !/^[a-f\d]{24}$/i.test(String(trainerId))) return { ok: false, status: 400, message: "Please choose a trainer" };
  const trainer = await Trainer.findById(trainerId);
  if (!trainer || trainer.status !== "active") return { ok: false, status: 404, message: "This trainer is not available" };
  // A trainer must always belong to the modality chosen at registration.
  if (lockModality && trainer.modality !== user.modality) {
    return { ok: false, status: 400, message: `Please choose a trainer from your modality (${user.modality})` };
  }
  if (!isBookable(trainer)) return { ok: false, status: 400, message: "This trainer is not accepting new clients right now" };
  if (user._id && await TrainerRequest.exists({ userId: user._id, trainerId: trainer._id, status: "rejected" })) {
    return { ok: false, status: 409, message: "This trainer has declined your request. Please choose another trainer." };
  }
  return { ok: true, trainer };
};
