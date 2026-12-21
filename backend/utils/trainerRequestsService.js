import User from "../models/User.js";
import Notification from "../models/Notification.js";
import TrainerRequest from "../models/TrainerRequest.js";
import { createTrainerRequests } from "./trainerRequests.js";

// The real, database-backed service used by the controllers.
export const trainerRequests = createTrainerRequests({ Users: User, Requests: TrainerRequest });

// Sends the assignment request AND both notifications (trainer: new request, user: request sent). Used for the
// first request at registration and for every "Select Another Trainer" after a rejection, so the wording and the
// duplicate protection are identical everywhere. Returns the result of trainerRequests.request.
export const sendTrainerRequest = async (user, trainer) => {
  const result = await trainerRequests.request(user._id, trainer);
  if (!result.ok) return result;
  await Notification.create({
    recipientId: trainer._id, recipientRole: "trainer", title: "New Client Request",
    message: `${user.fullName} has requested you as their ${trainer.modality} trainer. Open My Clients > Client Requests to accept or reject.`, type: "client_request",
  });
  await Notification.create({
    recipientId: user._id, recipientRole: "user", title: "Request Sent",
    message: `Your request was sent to ${trainer.fullName}. You can choose your plan and pay without waiting for their reply.`, type: "trainer_requested",
  });
  return result;
};

// Adds a history row for trainer relationships that existed before requests were tracked (pending or accepted).
// Purely additive and idempotent: it only creates missing rows and never edits or deletes a user.
export const backfillTrainerRequests = async () => {
  const users = await User.find({ assignedTrainerId: { $ne: null } }).select("assignedTrainerId trainerAssignmentStatus trainerAssignedAt trainerAcceptedAt modality createdAt").lean();
  let created = 0;
  for (const u of users) {
    if (await TrainerRequest.exists({ userId: u._id, open: true })) continue;
    const pending = u.trainerAssignmentStatus === "pending";
    try {
      await TrainerRequest.create({
        userId: u._id, trainerId: u.assignedTrainerId, modality: u.modality,
        status: pending ? "pending" : "accepted", open: true,
        requestedAt: u.trainerAssignedAt || u.createdAt, respondedAt: pending ? null : (u.trainerAcceptedAt || u.trainerAssignedAt || u.createdAt),
      });
      created++;
    } catch (e) { if (e.code !== 11000) throw e; }
  }
  return created;
};
