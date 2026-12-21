export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const DAY_NAMES = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday" };
const JS_DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const toMin = (t) => { const [h, m] = String(t).split(":").map(Number); return h * 60 + (m || 0); };
export const fmt12 = (t) => {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
export const dateKey = (d) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
export const dayKeyFor = (dateStr) => JS_DAY[new Date(`${dateStr}T00:00:00Z`).getUTCDay()];
export const slotsForDay = (slots, day) => (slots || []).filter((s) => s.day === day).sort((a, b) => toMin(a.start) - toMin(b.start));
// "Mon–Fri 09:00 AM – 01:00 PM" style summary lines, one per day with slots
export const weeklySummary = (slots) =>
  DAYS.map((d) => ({ day: d, slots: slotsForDay(slots, d) }));

// Returns an error string or null (mirrors the backend rules)
export const validateDaySlots = (list) => {
  for (const s of list) {
    if (!s.start || !s.end) return "Enter both start and end times";
    if (toMin(s.start) >= toMin(s.end)) return "End time must be after start time";
    if (toMin(s.end) - toMin(s.start) < 60) return "Each slot must be at least 60 minutes";
  }
  const sorted = [...list].sort((a, b) => toMin(a.start) - toMin(b.start));
  for (let i = 1; i < sorted.length; i++) if (toMin(sorted[i].start) < toMin(sorted[i - 1].end)) return "Time slots overlap";
  return null;
};
