// Attendance orchestration. All persistence goes through the injected `deps`, so the exact same code
// runs against MongoDB in production (see attendance.js) and against an in-memory store in tests.
//
// Concurrency / duplicate-safety model (no multi-document transactions required):
//  1. A session's final outcome is decided by ONE atomic conditional update (the "claim"). The filter
//     contains attendanceProcessedAt:null, so only a single caller - across requests, sweeper ticks and
//     server instances - can ever win it.
//  2. The money / credit effects are idempotent on their own: SessionEarning.sessionId and
//     SalaryAdjustment(sessionId,type) are unique, and consumeCreditOnce flips session.creditConsumed atomically.
//  3. If the process dies between steps 1 and 2, the sweeper's reconcile pass re-applies the effects
//     (financialsAppliedAt is still null). Re-applying is harmless because of (2).
import {
  EVALUABLE_STATUSES, TRAINER_NO_SHOW, CLIENT_NO_SHOW, TRAINER_GRACE_MINUTES,
} from "./sessionStatus.js";
import { joinState } from "./attendanceRules.js";

const BATCH = 500;

export const createAttendance = (deps) => {
  const { Session, getTrainer, recordEarning, recordDeduction, consumeCreditOnce, notify = async () => {}, withLock = (_k, fn) => fn() } = deps;
  const fmtTime = (s) => `${s.date} ${s.time}`;

  // ---------- financial effects (idempotent) ----------
  const applyFinancials = async (session, now = new Date()) => {
    const outcome = session.attendanceOutcome;
    if (!["completed", "trainer_no_show", "client_no_show"].includes(outcome)) return;
    const trainer = await getTrainer(session.trainerId);
    const set = { financialsAppliedAt: now };

    if (outcome === "trainer_no_show") {
      // Trainer is penalised; the client is NOT (no credit change at all).
      const adj = await recordDeduction(session, trainer);
      set.salaryAdjustment = { action: adj.status === "waived" ? "waived" : "deducted", amount: adj.status === "waived" ? 0 : adj.amount, originalAmount: adj.originalAmount };
      set.creditAdjustment = { action: "none", amount: 0 };
    } else {
      const earning = await recordEarning(session, trainer, outcome === "completed" ? "completed" : "client_no_show");
      const credit = await consumeCreditOnce(session); // one credit, once per session, ever
      set.sessionRate = earning.sessionRate;
      set.earning = earning.earning;
      set.salaryAdjustment = { action: "paid", amount: earning.earning, originalAmount: earning.sessionRate };
      const deducted = credit.consumed || ["already_consumed", "legacy_already_deducted"].includes(credit.reason);
      set.creditAdjustment = { action: deducted ? "deducted" : "none", amount: deducted ? 1 : 0 };
    }
    await Session.updateOne({ _id: session._id }, { $set: set });
  };

  // ---------- trainer no-show ----------
  const claimTrainerNoShow = async (id, now) =>
    Session.findOneAndUpdate(
      { _id: id, status: { $in: EVALUABLE_STATUSES }, trainerJoinedAt: null, attendanceProcessedAt: null, attendanceOutcome: { $nin: ["legacy_not_evaluated"] }, trainerDeadlineAt: { $lt: now } },
      {
        $set: {
          status: TRAINER_NO_SHOW, slotActive: false, earning: 0, cancelledAt: now, cancelledBy: "system", cancellationType: "trainer_no_show",
          cancellationReason: `Trainer did not join within ${TRAINER_GRACE_MINUTES} minutes of the scheduled start time`,
          trainerAttendance: "absent", attendanceOutcome: "trainer_no_show", attendanceProcessedAt: now,
        },
      },
      { new: true }
    );

  const runTrainerNoShow = async (id, now) => {
    const s = await claimTrainerNoShow(id, now);
    if (!s) return null; // someone else already decided this session
    const clientPresent = !!s.clientJoinedAt;
    await Session.updateOne({ _id: s._id }, {
      $set: {
        clientAttendance: clientPresent ? "joined" : "not_applicable",
        ...(clientPresent ? { needsAdminReview: true, reviewReason: "Client had joined and was waiting when the trainer failed to join in time. Review and waive the trainer deduction if appropriate." } : {}),
      },
    });
    const fresh = (await Session.findById(s._id)) || s;
    await applyFinancials(fresh, now);
    const after = (await Session.findById(s._id)) || fresh;
    const amt = after.salaryAdjustment?.amount ?? 0;
    await notify({ recipientId: s.userId, recipientRole: "user", title: "Session Cancelled - Trainer Absent", type: "cancelled", relatedSessionId: s._id,
      message: `Your session on ${fmtTime(s)} was cancelled because your trainer did not join in time. No session day was deducted from your plan.` });
    if (s.trainerId) await notify({ recipientId: s.trainerId, recipientRole: "trainer", title: "Session Cancelled - You Did Not Join", type: "cancelled", relatedSessionId: s._id,
      message: `The session on ${fmtTime(s)} was cancelled because you did not join within ${TRAINER_GRACE_MINUTES} minutes of the start time. ₹${amt} was deducted from your salary.` });
    return after;
  };

  // ---------- end of scheduled time ----------
  const runEnd = async (cand, now) => {
    const base = { _id: cand._id, status: { $in: EVALUABLE_STATUSES }, attendanceProcessedAt: null, attendanceOutcome: { $nin: ["legacy_not_evaluated"] }, scheduledEndAt: { $lt: now }, trainerJoinedAt: { $ne: null } };
    if (!cand.trainerJoinedAt) return runTrainerNoShow(cand._id, now);

    if (!cand.clientJoinedAt) {
      const s = await Session.findOneAndUpdate({ ...base, clientJoinedAt: null }, {
        $set: {
          status: CLIENT_NO_SHOW, slotActive: false, cancelledAt: now, cancelledBy: "system", cancellationType: "client_no_show",
          cancellationReason: "Client did not join before the scheduled session end time (trainer attended)",
          clientAttendance: "absent", attendanceOutcome: "client_no_show", attendanceProcessedAt: now,
        },
      }, { new: true });
      if (!s) return null;
      await applyFinancials(s, now);
      const after = (await Session.findById(s._id)) || s;
      await notify({ recipientId: s.userId, recipientRole: "user", title: "Session Missed", type: "cancelled", relatedSessionId: s._id,
        message: `You did not join your session on ${fmtTime(s)}. As your trainer attended, 1 session day was deducted from your plan.` });
      await notify({ recipientId: s.trainerId, recipientRole: "trainer", title: "Client No-Show", type: "cancelled", relatedSessionId: s._id,
        message: `${fmtTime(s)}: the client did not join. You are paid for this session (₹${after.salaryAdjustment?.amount ?? 0}).` });
      return after;
    }
    const s = await Session.findOneAndUpdate({ ...base, clientJoinedAt: { $ne: null } }, {
      $set: { status: "Completed", completedAt: cand.scheduledEndAt, completedBy: "attendance", attendanceOutcome: "completed", attendanceProcessedAt: now },
    }, { new: true });
    if (!s) return null;
    await applyFinancials(s, now);
    return (await Session.findById(s._id)) || s;
  };

  // ---------- manual completion (trainer / admin) ----------
  const completeManually = async ({ sessionId, actor, now = new Date() }) =>
    withLock([`session:${sessionId}`], async () => {
      const existing = await Session.findById(sessionId);
      if (!existing) return { status: 404, body: { message: "Session not found" } };
      if (actor.role === "trainer" && String(existing.trainerId) !== String(actor.id)) return { status: 403, body: { message: "Not your session" } };
      if (!EVALUABLE_STATUSES.includes(existing.status)) return { status: 400, body: { message: `Cannot complete a session that is ${existing.status}` } };
      const legacy = existing.attendanceOutcome === "legacy_not_evaluated";
      if (actor.role === "trainer" && !legacy && !(existing.trainerJoinedAt && existing.clientJoinedAt)) {
        return { status: 409, body: { code: "ATTENDANCE_REQUIRED", message: "A session can only be completed once both the trainer and the client have joined it." } };
      }
      const s = await Session.findOneAndUpdate(
        { _id: existing._id, status: { $in: EVALUABLE_STATUSES }, attendanceProcessedAt: null },
        { $set: {
          status: "Completed", completedAt: now, completedBy: actor.role, attendanceOutcome: "completed", attendanceProcessedAt: now,
          ...(actor.role === "admin" && !(existing.trainerJoinedAt && existing.clientJoinedAt) ? { needsAdminReview: false, reviewNote: "Completed by Admin without both attendance records." } : {}),
        } },
        { new: true }
      );
      if (!s) return { status: 409, body: { message: "This session was already updated. Please refresh." } };
      if (!s.trainerId) return { status: 400, body: { message: "Session has no trainer assigned" } };
      await applyFinancials(s, now);
      return { status: 200, body: (await Session.findById(s._id)) || s };
    });

  // ---------- join (the authenticated attendance event) ----------
  const joinSession = async ({ sessionId, actor, now = new Date() }) =>
    withLock([`session:${sessionId}`], async () => {
      const s = await Session.findById(sessionId);
      if (!s) return { status: 404, body: { message: "Session not found" } };
      const isTrainer = actor.role === "trainer";
      if ((isTrainer && String(s.trainerId) !== String(actor.id)) || (!isTrainer && String(s.userId) !== String(actor.id))) {
        return { status: 403, body: { message: "This is not your session" } };
      }

      const st = joinState(s, actor.role, now);
      if (!st.canJoin) {
        // The deadline is evaluated HERE too, so the outcome never depends on how recently the sweeper ran.
        if (st.code === "DEADLINE_PASSED" || st.code === "TRAINER_ABSENT") {
          const after = await runTrainerNoShow(s._id, now);
          if (isTrainer) {
            await Session.updateOne({ _id: s._id, trainerLateJoinAttemptAt: null }, { $set: { trainerLateJoinAttemptAt: now } });
          }
          const cancelled = after || (await Session.findById(s._id));
          return { status: 409, body: { code: "TRAINER_NO_SHOW", message: isTrainer
            ? `You did not join within ${TRAINER_GRACE_MINUTES} minutes of the start time, so this session was cancelled. Please contact Admin if this is wrong.`
            : "Your trainer did not join in time, so this session was cancelled. No session day was deducted.", session: cancelled } };
        }
        if (st.code === "ENDED") {
          const cand = await Session.findById(s._id);
          if (cand) await runEnd(cand, now); // settle it now rather than waiting for the next sweep
        }
        const http = ["TOO_EARLY", "NO_LINK"].includes(st.code) ? 400 : 409;
        return { status: http, body: { code: st.code, message: st.message, joinState: st } };
      }

      const field = isTrainer ? "trainerJoinedAt" : "clientJoinedAt";
      if (!st.alreadyJoined) {
        const upd = await Session.updateOne(
          { _id: s._id, status: { $in: EVALUABLE_STATUSES }, [field]: null, attendanceProcessedAt: null },
          { $set: isTrainer ? { trainerJoinedAt: now, trainerAttendance: "joined" } : { clientJoinedAt: now, clientAttendance: "joined" } }
        );
        if (!upd.modifiedCount) {
          const cur = await Session.findById(s._id);
          if (!cur || !EVALUABLE_STATUSES.includes(cur.status)) {
            return { status: 409, body: { code: "CANCELLED", message: "This session was just cancelled or updated. Please refresh." } };
          }
        } else if (isTrainer) {
          await notify({ recipientId: s.userId, recipientRole: "user", title: "Your Trainer Has Joined", type: "attendance", relatedSessionId: s._id, message: `Your trainer has joined the session on ${fmtTime(s)}. You can join now.` });
        } else {
          await notify({ recipientId: s.trainerId, recipientRole: "trainer", title: "Client Has Joined", type: "attendance", relatedSessionId: s._id, message: `Your client has joined the session on ${fmtTime(s)}. Please attend and conduct the session for the remaining time.` });
        }
      }
      const fresh = (await Session.findById(s._id)) || s;
      return { status: 200, body: { meetingLink: fresh.meetingLink, joinedAt: fresh[field], trainerJoinedAt: fresh.trainerJoinedAt, clientJoinedAt: fresh.clientJoinedAt } };
    });

  // ---------- the periodic sweeper ----------
  const sweep = async (now = new Date()) => {
    const out = { trainerNoShow: 0, clientNoShow: 0, completed: 0, flagged: 0, reconciled: 0 };
    const live = { status: { $in: EVALUABLE_STATUSES }, attendanceProcessedAt: null, attendanceOutcome: { $nin: ["legacy_not_evaluated"] } };

    for (const c of await Session.find({ ...live, trainerJoinedAt: null, trainerDeadlineAt: { $lt: now } }, null, { limit: BATCH })) {
      await withLock([`session:${c._id}`], async () => { if (await runTrainerNoShow(c._id, now)) out.trainerNoShow++; });
    }
    for (const c of await Session.find({ ...live, trainerJoinedAt: { $ne: null }, scheduledEndAt: { $lt: now } }, null, { limit: BATCH })) {
      await withLock([`session:${c._id}`], async () => {
        const r = await runEnd(c, now);
        if (r) r.attendanceOutcome === "client_no_show" ? out.clientNoShow++ : out.completed++;
      });
    }
    // Crash recovery: outcome decided but money / credit effects not recorded yet.
    const cutoff = new Date(now.getTime() - 60000);
    for (const c of await Session.find({ attendanceProcessedAt: { $ne: null, $lt: cutoff }, financialsAppliedAt: null, attendanceOutcome: { $in: ["completed", "trainer_no_show", "client_no_show"] } }, null, { limit: BATCH })) {
      await applyFinancials(c, now);
      out.reconciled++;
    }
    return out;
  };

  return { sweep, joinSession, completeManually, applyFinancials, runTrainerNoShow, runEnd };
};
