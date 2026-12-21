import React from "react";
import { dateKey } from "../utils/availability.js";

// ONE calendar layout shared by the User dashboard (Book a Session) and the Trainer dashboard (Calendar):
// same card, Prev / Month / Next navigation, Monday-first week row, 7-column grid of rounded date cells, legend.
// Callers only decide what each date cell shows and what clicking it does.
export const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const monthKey = (d) => dateKey(d).slice(0, 7);
export const addMonths = (key, n) => { const [y, m] = key.split("-").map(Number); return monthKey(new Date(y, m - 1 + n, 1)); };
export const monthLabel = (key) => { const [y, m] = key.split("-").map(Number); return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" }); };
export const longDate = (s) => new Date(`${s}T00:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

// [{ date: "YYYY-MM-DD" }, ...] for every day of a month
export const daysOfMonth = (key) => {
  const [y, m] = key.split("-").map(Number);
  const n = new Date(y, m, 0).getDate();
  return Array.from({ length: n }, (_, i) => ({ date: `${key}-${String(i + 1).padStart(2, "0")}` }));
};
// Monday-first: blanks before day 1, then the days
export const withLeadingBlanks = (days) => {
  if (!days?.length) return [];
  const first = new Date(`${days[0].date}T00:00:00`);
  return [...Array((first.getDay() + 6) % 7).fill(null), ...days];
};

// Shared look of a date cell (callers add their own state colours through `tone`)
export const CELL_BASE = "relative h-12 rounded-lg text-sm transition-colors";
export const SELECTED_CELL = "!bg-teal-800 !text-cream ring-2 ring-teal-800/30";

export const Legend = ({ cls, label, dot }) => (
  <span className="flex items-center gap-1.5">
    <span className={`${dot ? "w-2 h-2 rounded-full" : "w-3.5 h-3.5 rounded"} ${cls}`} />{label}
  </span>
);

export default function MonthCalendar({ month, onMonthChange, minMonth, loading, cells, renderCell, legend, footer, className = "" }) {
  return (
    <div className={`dash-card ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <button onClick={() => onMonthChange(addMonths(month, -1))} disabled={!!minMonth && month <= minMonth} className="pill-btn bg-sage-50 text-teal-800 hover:bg-sage-100 disabled:opacity-30">‹ Prev</button>
        <h4 className="font-serif text-lg text-teal-900">{monthLabel(month)}</h4>
        <button onClick={() => onMonthChange(addMonths(month, 1))} className="pill-btn bg-sage-50 text-teal-800 hover:bg-sage-100">Next ›</button>
      </div>
      <div className="grid grid-cols-7 gap-1.5 text-center mb-1.5">
        {WEEK.map((d) => <span key={d} className="text-[11px] uppercase tracking-wide text-teal-900/40">{d}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {loading && Array.from({ length: 35 }).map((_, i) => <div key={i} className="h-12 rounded-lg bg-sage-50/60 animate-pulse" />)}
        {!loading && cells.map((c, i) => (c ? renderCell(c) : <div key={`b${i}`} />))}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-5 text-[11px] text-teal-900/60">
        {legend}
        {footer && <span className="ml-auto">{footer}</span>}
      </div>
    </div>
  );
}
