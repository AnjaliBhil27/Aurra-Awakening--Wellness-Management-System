// PURE attendance rules (no database, no framework). Everything here is a function of
// (session fields, "now"), which makes the rules easy to reason about and to unit-test.
import { EVALUABLE_STATUSES, TRAINER_GRACE_MINUTES, DEFAULT_DURATION_MINUTES, JOIN_OPENS_MINUTES_BEFORE, isCancelledStatus } from "./sessionStatus.js";
import { zonedToUtc, resolveTz } from "./time.js";

const ms = (d) => (d ? new Date(d).getTime() : NaN);
const MIN = 60000;

// Absolute instants for a session, from its wall-clock date/time in ITS OWN timezone.
export const computeSchedule = ({ date, time, timezone, durationMinutes }) => {
  const tz = resolveTz(timezone);
  const start = zonedToUtc(date, time, tz);
  const dur = durationMinutes || DEFAULT_DURATION_MINUTES;
  return {
    timezone: tz,
    scheduledStartAt: start,
    scheduledEndAt: new Date(start.getTime() + dur * MIN),
    trainerDeadlineAt: new Date(start.getTime() + TRAINER_GRACE_MINUTES * MIN),
  };
};

// Can this person join right now? The SAME function gates the join endpoint and drives the UI button,
// so what the button shows can never disagree with what the server accepts.
export const joinState = (s, role, now = new Date()) => {
  const t = now.getTime();
  const start = ms(s.scheduledStartAt), end = ms(s.scheduledEndAt), deadline = ms(s.trainerDeadlineAt);
  const info = { opensAt: s.scheduledStartAt ? new Date(start - JOIN_OPENS_MINUTES_BEFORE * MIN) : null, closesAt: s.scheduledEndAt || null, trainerDeadlineAt: s.trainerDeadlineAt || null };
  const no = (code, message) => ({ canJoin: false, code, message, ...info });
  const yes = (extra = {}) => ({ canJoin: true, code: "OK", message: "", ...info, ...extra });

  if (isCancelledStatus(s.status)) return no("CANCELLED", "This session has been cancelled.");
  if (s.status === "Completed") return no("COMPLETED", "This session is already completed.");
  if (!EVALUABLE_STATUSES.includes(s.status)) return no("NOT_JOINABLE", "This session cannot be joined.");
  if (Number.isNaN(start)) return no("NO_SCHEDULE", "This session has no schedule yet.");

  const already = role === "trainer" ? !!s.trainerJoinedAt : !!s.clientJoinedAt;
  // The trainer's deadline outranks everything below: nobody can join a session whose trainer never arrived in time.
  if (role === "trainer" && !already && t > deadline) return no("DEADLINE_PASSED", `The ${TRAINER_GRACE_MINUTES}-minute joining window for trainers has passed.`);
  if (role === "user" && !s.trainerJoinedAt && t > deadline) return no("TRAINER_ABSENT", "Your trainer did not join in time, so this session is being cancelled. No session day is deducted.");
  if (t > end) return no("ENDED", "The scheduled session time has ended.");
  if (!already && t < start - JOIN_OPENS_MINUTES_BEFORE * MIN) return no("TOO_EARLY", `Joining opens ${JOIN_OPENS_MINUTES_BEFORE} minutes before the start time.`);
  if (!s.meetingLink) {
    return no("NO_LINK", role === "trainer" ? "Add your meeting link first, then join." : "Your trainer hasn't added the meeting link yet.");
  }
  return yes(already ? { alreadyJoined: true } : {});
};

// What should happen to this session at `now`? (decision only - nothing is changed here)
export const decideOutcome = (s, now = new Date()) => {
  const t = now.getTime();
  if (!EVALUABLE_STATUSES.includes(s.status) || s.attendanceProcessedAt || s.attendanceOutcome === "legacy_not_evaluated") return "none";
  if (!s.trainerJoinedAt && t > ms(s.trainerDeadlineAt)) return "trainer_no_show";
  if (t > ms(s.scheduledEndAt)) {
    if (s.trainerJoinedAt && s.clientJoinedAt) return "completed";
    if (s.trainerJoinedAt && !s.clientJoinedAt) return "client_no_show";
  }
  return "none";
};

// ---- API views ----
const HIDDEN_FROM_USER = [
  "meetingLink", "sessionRate", "earning", "salaryAdjustment", "needsAdminReview", "reviewReason", "reviewNote",
  "reviewResolvedAt", "trainerLateJoinAttemptAt", "financialsAppliedAt", "completedBy",
];
const plain = (s) => (s?.toObject ? s.toObject() : { ...s });

// Users never receive the meeting link in a list response: the ONLY way to obtain it is the join
// endpoint, which records the attendance event. Salary data is never exposed to clients.
export const toUserView = (s, now = new Date()) => {
  const o = plain(s);
  const st = joinState(o, "user", now);
  const out = { ...o, hasMeetingLink: !!o.meetingLink, canJoin: st.canJoin, joinState: st };
  HIDDEN_FROM_USER.forEach((k) => delete out[k]);
  return out;
};
export const toTrainerView = (s, now = new Date()) => {
  const o = plain(s);
  return { ...o, joinState: joinState(o, "trainer", now) };
};
