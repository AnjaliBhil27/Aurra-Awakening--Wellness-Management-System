export const TRAINER_NO_SHOW = "Cancelled - Trainer No Show";
export const CLIENT_NO_SHOW = "Cancelled - Client No Show";
export const CANCELLED_STATUSES = ["Cancelled", TRAINER_NO_SHOW, CLIENT_NO_SHOW];
export const isCancelled = (statusOrSession) => CANCELLED_STATUSES.includes(statusOrSession?.status ?? statusOrSession);
export const isClosed = (s) => isCancelled(s) || s.status === "Completed";

export const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

// Clock time in the SESSION's timezone, so a timestamp always reads the same as the scheduled time next to it.
export const fmtClock = (iso, tz) => {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", ...(tz ? { timeZone: tz } : {}) });
  } catch { return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
};
export const fmtStamp = (iso, tz) => {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString([], { day: "2-digit", month: "short", hour: "numeric", minute: "2-digit", ...(tz ? { timeZone: tz } : {}) });
  } catch { return new Date(iso).toLocaleString(); }
};

// What a session outcome did to the client's session days (plain language for the User dashboard).
export const creditNote = (s) => {
  if (s.status === "Completed") return "1 session day used";
  if (s.status === CLIENT_NO_SHOW) return "1 session day deducted (trainer attended, you did not join)";
  if (s.status === TRAINER_NO_SHOW) return "No session day deducted";
  if (s.status === "Cancelled") return "No session day deducted";
  return "";
};
