import React from "react";

// Same look as the Admin dashboard's SummaryCard (accent bar, label, large serif number).
export default function StatCard({ label, value, accent, hint }) {
  return (
    <div className="relative h-full overflow-hidden adm-card p-5 pl-6 transition-shadow hover:shadow-soft">
      <span className={`absolute left-0 top-0 bottom-0 w-1 ${accent ? "bg-gold-500" : "bg-teal-800"}`} />
      <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-900/50">{label}</p>
      <p className="text-4xl font-serif text-teal-900 mt-2 leading-none">{value}</p>
      {hint && <p className="text-xs text-teal-900/50 mt-2.5">{hint}</p>}
    </div>
  );
}
