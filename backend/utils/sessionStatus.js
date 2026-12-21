// Single source of truth for session status groups and attendance rules.
export const TRAINER_NO_SHOW = "Cancelled - Trainer No Show";
export const CLIENT_NO_SHOW = "Cancelled - Client No Show";

// Every status that means "this session was cancelled" (a cancelled session never holds a slot).
export const CANCELLED_STATUSES = ["Cancelled", TRAINER_NO_SHOW, CLIENT_NO_SHOW];
export const isCancelledStatus = (s) => CANCELLED_STATUSES.includes(s);

// Statuses whose schedule is firm, so attendance rules apply to them.
// "Rescheduled", "Postponement Approved" and "Postponement Requested" only exist on records created before the
// postponement feature was removed; they are treated like any other scheduled session on their stored date/time.
export const EVALUABLE_STATUSES = ["Pending", "Confirmed", "Scheduled", "Rescheduled", "Postponement Approved", "Postponement Requested"];

export const num = (v, d) => (Number.isFinite(Number(v)) && v !== "" && v != null ? Number(v) : d);
export const TRAINER_GRACE_MINUTES = num(process.env.TRAINER_GRACE_MINUTES, 15);
export const DEFAULT_DURATION_MINUTES = num(process.env.SESSION_DURATION_MINUTES, 45);
export const JOIN_OPENS_MINUTES_BEFORE = num(process.env.JOIN_OPEN_MINUTES_BEFORE, 10);
