// Single source of truth for trainer availability logic. Availability (when a trainer
// CAN work) is kept strictly separate from Sessions (what is actually booked).
import { APP_TIMEZONE, nowInTz } from "./time.js";
export const SLOT_MINUTES = 60; // length of one bookable session slot
export const DAY_KEYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const JS_DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const toMin = (t) => {
  const [h, m] = String(t).split(":").map(Number);
  return h * 60 + (m || 0);
};
export const toTime = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const dayKeyFor = (dateStr) => JS_DAY[new Date(`${dateStr}T00:00:00Z`).getUTCDay()];
// "Today" / "now" are evaluated in the application (or the trainer's) timezone, never the server's local zone.
export const todayStr = (tz = APP_TIMEZONE) => nowInTz(tz).date;
export const nowMinutesIn = (tz = APP_TIMEZONE) => nowInTz(tz).minutes;

// Always returns { slots:[{day,start,end}], blockedDates, ... }. Trainers who never saved
// per-day slots (legacy: workingDays + one daily window + one break) are converted on the fly.
export const normalizeAvailability = (raw) => {
  const a = raw?.toObject ? raw.toObject() : raw || {};
  const blockedDates = a.blockedDates || [];
  if (a.slotsConfigured) {
    return { ...a, slots: (a.slots || []).map(({ day, start, end }) => ({ day, start, end })), blockedDates };
  }
  const days = a.workingDays || ["Mon", "Tue", "Wed", "Thu", "Fri"];
  const start = a.startTime || "09:00";
  const end = a.endTime || "18:00";
  const slots = [];
  days.forEach((day) => {
    const bs = a.breakStart, be = a.breakEnd;
    if (bs && be && toMin(bs) > toMin(start) && toMin(be) < toMin(end) && toMin(bs) < toMin(be)) {
      slots.push({ day, start, end: bs }, { day, start: be, end });
    } else {
      slots.push({ day, start, end });
    }
  });
  return { ...a, slots, blockedDates };
};

// Returns an error string or null. Slots: [{day,start,end}]
export const validateSlots = (slots) => {
  if (!Array.isArray(slots)) return "Slots must be a list";
  for (const s of slots) {
    if (!DAY_KEYS.includes(s.day)) return `Invalid day: ${s.day}`;
    if (!TIME_RE.test(s.start || "") || !TIME_RE.test(s.end || "")) return `${s.day}: enter valid start and end times`;
    if (toMin(s.start) >= toMin(s.end)) return `${s.day}: end time must be after start time`;
    if (toMin(s.end) - toMin(s.start) < SLOT_MINUTES) return `${s.day}: each slot must be at least ${SLOT_MINUTES} minutes`;
  }
  for (const day of DAY_KEYS) {
    const list = slots.filter((s) => s.day === day).sort((a, b) => toMin(a.start) - toMin(b.start));
    for (let i = 1; i < list.length; i++) {
      if (toMin(list[i].start) < toMin(list[i - 1].end)) return `${day}: time slots overlap`;
    }
  }
  return null;
};

export const windowsFor = (availability, dateStr) => {
  const av = normalizeAvailability(availability);
  if (av.blockedDates.includes(dateStr)) return { blocked: true, windows: [] };
  const day = dayKeyFor(dateStr);
  const windows = av.slots
    .filter((s) => s.day === day)
    .map((s) => ({ start: s.start, end: s.end }))
    .sort((a, b) => toMin(a.start) - toMin(b.start));
  return { blocked: false, windows };
};

export const isWithinAvailability = (availability, dateStr, time) => {
  const { blocked, windows } = windowsFor(availability, dateStr);
  if (blocked) return { ok: false, reason: "blocked" };
  const t = toMin(time);
  const ok = windows.some((w) => t >= toMin(w.start) && t + SLOT_MINUTES <= toMin(w.end));
  return { ok, reason: ok ? "" : windows.length ? "outside" : "off_day" };
};

export const overlaps = (timeA, timeB) => Math.abs(toMin(timeA) - toMin(timeB)) < SLOT_MINUTES;

// Day view: availability windows, hourly slots marked free/booked, sessions and conflicts.
// `sessions` must be the trainer's non-cancelled sessions on that date.
export const buildDay = (availability, dateStr, sessions) => {
  const { blocked, windows } = windowsFor(availability, dateStr);
  const slots = [];
  windows.forEach((w) => {
    for (let t = toMin(w.start); t + SLOT_MINUTES <= toMin(w.end); t += SLOT_MINUTES) {
      const time = toTime(t);
      slots.push({ time, status: sessions.some((s) => overlaps(s.time, time)) ? "booked" : "free" });
    }
  });
  const conflicts = [];
  sessions.forEach((s, i) => {
    const chk = isWithinAvailability(availability, dateStr, s.time);
    if (!chk.ok && s.status !== "Completed") {
      conflicts.push({
        sessionId: s._id, time: s.time,
        type: "outside_availability",
        message: chk.reason === "blocked" ? "Session on a blocked date" : chk.reason === "off_day" ? "Session on a day marked unavailable" : "Session outside available hours",
      });
    }
    sessions.slice(i + 1).forEach((o) => {
      if (overlaps(s.time, o.time)) {
        conflicts.push({ sessionId: s._id, time: s.time, type: "double_booking", message: `Overlapping sessions at ${s.time} and ${o.time}` });
      }
    });
  });
  return {
    date: dateStr, dayKey: dayKeyFor(dateStr), blocked, windows, slots,
    freeCount: slots.filter((s) => s.status === "free").length,
    sessions: sessions.map((s) => ({
      _id: s._id, time: s.time, status: s.status, modality: s.modality,
      client: s.userId?.fullName || "",
    })),
    conflicts,
  };
};
