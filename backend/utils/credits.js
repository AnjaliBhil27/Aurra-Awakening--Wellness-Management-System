import Session from "../models/Session.js";
import User from "../models/User.js";
import { CANCELLED_STATUSES, TRAINER_NO_SHOW, CLIENT_NO_SHOW } from "./sessionStatus.js";

// Statuses that hold a slot / reserve a package credit but have NOT consumed it yet.
// (The last three are legacy values from the removed postponement feature, kept so old records still count.)
export const ACTIVE_STATUSES = [
  "Pending", "Confirmed", "Scheduled", "Rescheduled", "Postponement Requested", "Postponement Approved",
];

/*
 * PACKAGE CREDIT RULES (single source of truth)
 *  - A plan is a package of N session credits. It does not expire by calendar days.
 *  - user.sessionsIncluded = credits purchased, user.sessionsUsed = credits consumed.
 *  - Booking RESERVES a credit (it must fit inside remaining credits) but consumes nothing.
 *  - A credit is CONSUMED exactly once, when the session becomes Completed.
 *  - Cancelled sessions never consume a credit; their reservation is released automatically.
 *  - EXCEPT "Cancelled - Client No Show": the trainer attended and the client did not, so ONE credit is
 *    consumed (through the same once-only consumeCreditOnce path as a completion).
 *  - "Cancelled - Trainer No Show" never touches the client's credits.
 *  - Legacy sessions (bookedVia !== "user") were deducted when the trainer booked them,
 *    so completing them never deducts again.
 */
export const getCreditSummary = async (user) => {
  const uid = user._id;
  const [reserved, upcoming, completed, cancelled, trainerNoShows, clientNoShows] = await Promise.all([
    Session.countDocuments({ userId: uid, bookedVia: "user", status: { $in: ACTIVE_STATUSES } }),
    Session.countDocuments({ userId: uid, status: { $in: ACTIVE_STATUSES } }),
    Session.countDocuments({ userId: uid, status: "Completed" }),
    Session.countDocuments({ userId: uid, status: { $in: CANCELLED_STATUSES } }),
    Session.countDocuments({ userId: uid, status: TRAINER_NO_SHOW }),
    Session.countDocuments({ userId: uid, status: CLIENT_NO_SHOW }),
  ]);
  const total = user.sessionsIncluded || 0;
  const used = user.sessionsUsed || 0;
  const remaining = Math.max(total - used, 0);
  return {
    total, used, remaining,
    reserved,                                  // booked, not yet completed
    bookable: Math.max(remaining - reserved, 0), // credits still free to book
    upcoming, completed, cancelled, trainerNoShows, clientNoShows,
  };
};

// Consume the credit for a completed session — at most once per session, ever.
// 1) atomically flip session.creditConsumed false->true (only one caller can win)
// 2) $inc the user's sessionsUsed with a guard so it can never exceed sessionsIncluded.
export const consumeCreditOnce = async (session) => {
  if (session.bookedVia !== "user") return { consumed: false, reason: "legacy_already_deducted" };
  const claimed = await Session.updateOne(
    { _id: session._id, creditConsumed: { $ne: true } },
    { $set: { creditConsumed: true } }
  );
  if (!claimed.modifiedCount) return { consumed: false, reason: "already_consumed" };
  // Guarded increment: applies only if the balance is unchanged since we read it and a credit is
  // actually left, so sessionsUsed can never exceed sessionsIncluded. Retried on conflict.
  let deducted = false;
  for (let attempt = 0; attempt < 5 && !deducted; attempt++) {
    const cur = await User.findById(session.userId).select("sessionsIncluded sessionsUsed");
    if (!cur || (cur.sessionsUsed || 0) >= (cur.sessionsIncluded || 0)) break;
    const upd = await User.updateOne(
      { _id: session.userId, sessionsUsed: cur.sessionsUsed, sessionsIncluded: cur.sessionsIncluded },
      { $inc: { sessionsUsed: 1 } }
    );
    deducted = upd.modifiedCount === 1;
  }
  if (!deducted) {
    await Session.updateOne({ _id: session._id }, { $set: { creditConsumed: false } });
    console.warn(`Credit not deducted for session ${session._id}: user has no credits left`);
    return { consumed: false, reason: "no_credits" };
  }
  return { consumed: true };
};
