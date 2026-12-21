// Timezone helpers (no external dependency). Session dates/times are stored as wall-clock strings
// ("YYYY-MM-DD" + "HH:MM") in the session's own timezone; the absolute instants used for attendance
// deadlines are derived from them here and stored as UTC Dates on the session.
export const APP_TIMEZONE = process.env.APP_TIMEZONE || "Asia/Kolkata";

export const validTz = (tz) => {
  if (!tz || typeof tz !== "string") return false;
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; }
};
export const resolveTz = (tz) => (validTz(tz) ? tz : validTz(APP_TIMEZONE) ? APP_TIMEZONE : "UTC");

const cache = new Map();
const formatter = (tz) => {
  if (!cache.has(tz)) {
    cache.set(tz, new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    }));
  }
  return cache.get(tz);
};
const partsAt = (ms, tz) => {
  const o = {};
  for (const p of formatter(tz).formatToParts(new Date(ms))) if (p.type !== "literal") o[p.type] = Number(p.value);
  return o;
};

// Offset (ms) of `tz` from UTC at the instant `utcMs` (positive east of UTC).
export const tzOffsetMs = (utcMs, tz) => {
  const p = partsAt(utcMs, tz);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(utcMs / 1000) * 1000;
};

// Wall-clock date + time in `tz` -> the absolute UTC instant.
export const zonedToUtc = (dateStr, timeStr, tz) => {
  const zone = resolveTz(tz);
  const [y, m, d] = String(dateStr).split("-").map(Number);
  const [h, mi] = String(timeStr).split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const off1 = tzOffsetMs(guess, zone);
  let t = guess - off1;
  const off2 = tzOffsetMs(t, zone); // DST boundary correction
  if (off2 !== off1) t = guess - off2;
  return new Date(t);
};

// "Now" as wall-clock date string + minutes-since-midnight in `tz`.
export const nowInTz = (tz = APP_TIMEZONE, now = new Date()) => {
  const p = partsAt(now.getTime(), resolveTz(tz));
  const pad = (n) => String(n).padStart(2, "0");
  return { date: `${p.year}-${pad(p.month)}-${pad(p.day)}`, minutes: p.hour * 60 + p.minute };
};
export const todayIn = (tz) => nowInTz(tz).date;
export const minutesNowIn = (tz) => nowInTz(tz).minutes;
