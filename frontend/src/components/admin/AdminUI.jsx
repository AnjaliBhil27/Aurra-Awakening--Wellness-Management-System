import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";

// Shared building blocks for the Admin dashboard, so every admin page uses the same spacing, typography, cards,
// tables and status colours. Colours come from the shared teal / sage / cream palette used by the User and Trainer dashboards; status
// colours are fixed on purpose (green = good, amber = waiting, red = problem) so they read the same everywhere.

export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—");
export const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

const TONE = {
  success: { pill: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200", dot: "bg-emerald-500" },
  warning: { pill: "bg-amber-50 text-amber-800 ring-1 ring-amber-200", dot: "bg-amber-500" },
  danger: { pill: "bg-rose-50 text-rose-700 ring-1 ring-rose-200", dot: "bg-rose-500" },
  neutral: { pill: "bg-stone-100 text-stone-600 ring-1 ring-stone-200", dot: "bg-stone-400" },
  info: { pill: "bg-sage-100 text-teal-800 ring-1 ring-sage-200", dot: "bg-teal-800" },
};

// One map per kind of status, so "pending" means the right thing for a trainer request and for a payment.
const STATUS = {
  request: {
    none: ["neutral", "No trainer yet"], pending: ["warning", "Pending"], accepted: ["success", "Accepted"],
    rejected: ["danger", "Rejected"], cancelled: ["neutral", "Withdrawn"],
  },
  payment: {
    none: ["neutral", "Not paid"], pending: ["warning", "Pending"], processing: ["warning", "Processing"],
    successful: ["success", "Paid"], failed: ["danger", "Failed"], cancelled: ["neutral", "Cancelled"], refunded: ["info", "Refunded"],
  },
  account: {
    registered: ["warning", "Awaiting payment"], pending_payment: ["warning", "Awaiting payment"], active: ["success", "Active"], suspended: ["danger", "Suspended"],
  },
  state: { active: ["success", "Active"], inactive: ["neutral", "Inactive"] },
};

export function StatusPill({ kind = "state", value, label }) {
  const [tone, text] = STATUS[kind]?.[value] || ["neutral", label || String(value ?? "—")];
  const t = TONE[tone];
  return (
    <span className={`adm-pill ${t.pill}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${t.dot}`} />
      {label || text}
    </span>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 md:mb-8">
      <div className="min-w-0">
        <h2 className="text-3xl md:text-[34px] leading-tight text-teal-900">{title}</h2>
        {subtitle && <p className="text-sm text-teal-900/55 mt-1.5 max-w-2xl">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3 shrink-0">{actions}</div>}
    </div>
  );
}

// A titled white card. `flush` removes inner padding (for tables that run edge to edge).
export function Panel({ title, subtitle, action, children, flush = false, className = "" }) {
  return (
    <section className={`adm-card ${className}`}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-3 px-5 md:px-6 pt-5 pb-4 border-b border-sage-100">
          <div className="min-w-0">
            {title && <h3 className="text-xl text-teal-900 leading-snug">{title}</h3>}
            {subtitle && <p className="text-xs text-teal-900/50 mt-0.5">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0 text-sm">{action}</div>}
        </header>
      )}
      <div className={flush ? "" : "p-5 md:p-6"}>{children}</div>
    </section>
  );
}

const ACCENT = { default: "bg-teal-800", warning: "bg-amber-500", success: "bg-emerald-500", danger: "bg-rose-500", gold: "bg-gold-500" };

// A summary number. With `to` it is a link to the page that lists what the number counts.
export function SummaryCard({ label, value, hint, accent = "default", to }) {
  const body = (
    <div className="relative h-full overflow-hidden adm-card p-5 pl-6 transition-shadow hover:shadow-soft">
      <span className={`absolute left-0 top-0 bottom-0 w-1 ${ACCENT[accent] || ACCENT.default}`} />
      <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-900/50">{label}</p>
      <p className="text-4xl font-serif text-teal-900 mt-2 leading-none">{value}</p>
      {hint && <p className="text-xs text-teal-900/50 mt-2.5">{hint}</p>}
    </div>
  );
  return to ? <Link to={to} className="block h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-800/40 rounded-2xl">{body}</Link> : body;
}

// Compact filter chips with counts (replaces long tab bars / dropdowns for status filtering).
export function FilterChips({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2" role="tablist">
      {options.map((o) => {
        const active = value === o.key;
        return (
          <button
            key={o.key} type="button" role="tab" aria-selected={active} onClick={() => onChange(o.key)}
            className={`adm-chip ${active ? "bg-teal-800 text-cream border-teal-800" : "bg-white text-teal-900/70 border-sage-200 hover:border-teal-800/50"}`}
          >
            {o.label}
            {typeof o.count === "number" && (
              <span className={`text-[11px] rounded-full px-1.5 min-w-[1.25rem] text-center ${active ? "bg-cream/20" : "bg-sage-100 text-teal-900/70"}`}>{o.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Toolbar({ children }) {
  return <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">{children}</div>;
}

export function Notice({ tone = "danger", children }) {
  if (!children) return null;
  const cls = tone === "success" ? "bg-emerald-50 text-emerald-800 border-emerald-200" : tone === "warning" ? "bg-amber-50 text-amber-800 border-amber-200" : "bg-rose-50 text-rose-700 border-rose-200";
  return <div role="alert" className={`rounded-xl border px-4 py-3 text-sm mb-4 ${cls}`}>{children}</div>;
}

export function EmptyState({ children }) {
  return <p className="px-6 py-12 text-sm text-teal-900/45 text-center">{children}</p>;
}

export const Avatar = ({ name, size = "w-9 h-9", photo }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [photo]);
  if (photo && !failed) return <img src={photo} alt={name || "Profile"} loading="lazy" onError={() => setFailed(true)} className={`${size} rounded-full object-cover object-top shrink-0`} />;
  return (
    <span className={`${size} rounded-full bg-teal-800/10 text-teal-800 flex items-center justify-center text-sm font-semibold shrink-0`}>
      {name?.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
};

// Two lines in one cell: a main value and a muted detail.
export const Stack = ({ main, sub, subClass = "text-teal-900/50" }) => (
  <div className="min-w-0">
    <div className="font-medium text-teal-900 break-words">{main}</div>
    {sub ? <div className={`text-xs mt-0.5 break-words ${subClass}`}>{sub}</div> : null}
  </div>
);

/*
 * Table on tablet/desktop, stacked cards on phones. One column definition drives both layouts.
 *   columns: [{ header, cell: (row) => node, primary?: bool (card title on mobile), actions?: bool (card footer), hideOnMobile?: bool, className? }]
 *   renderExpanded(row): optional extra row (details) shown when expandedKey === rowKey(row)
 */
export function ResponsiveTable({ columns, rows, rowKey = (r) => r._id, loading, empty = "Nothing to show.", minWidth = 900, expandedKey, renderExpanded }) {
  if (loading && rows.length === 0) {
    return (
      <div className="p-5 space-y-3" aria-busy="true">
        {[0, 1, 2].map((i) => <div key={i} className="h-12 rounded-xl bg-sage-100/70 animate-pulse" />)}
      </div>
    );
  }
  if (rows.length === 0) return <EmptyState>{empty}</EmptyState>;

  const primary = columns.find((c) => c.primary) || columns[0];
  const actions = columns.find((c) => c.actions);
  const rest = columns.filter((c) => c !== primary && c !== actions && !c.hideOnMobile);

  return (
    <>
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full" style={{ minWidth }}>
          <thead>
            <tr>{columns.map((c, i) => <th key={i} className={`adm-th ${c.className || ""}`}>{c.header}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const k = rowKey(r);
              return (
                <React.Fragment key={k}>
                  <tr className="adm-row align-top">
                    {columns.map((c, i) => <td key={i} className={`adm-td ${c.className || ""}`}>{c.cell(r)}</td>)}
                  </tr>
                  {expandedKey === k && renderExpanded && (
                    <tr className="border-b border-sage-100 bg-sage-50/60"><td colSpan={columns.length} className="px-5 py-4">{renderExpanded(r)}</td></tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="md:hidden divide-y divide-sage-100">
        {rows.map((r) => {
          const k = rowKey(r);
          return (
            <li key={k} className="p-4 space-y-3">
              <div className="font-medium text-teal-900">{primary.cell(r)}</div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                {rest.map((c, i) => (
                  <div key={i} className="min-w-0">
                    <dt className="text-[10px] uppercase tracking-wider text-teal-900/45 mb-0.5">{c.header}</dt>
                    <dd className="text-teal-900 break-words">{c.cell(r)}</dd>
                  </div>
                ))}
              </dl>
              {actions && actions.cell(r) && <div className="pt-1">{actions.cell(r)}</div>}
              {expandedKey === k && renderExpanded && <div className="rounded-xl bg-sage-50 p-3">{renderExpanded(r)}</div>}
            </li>
          );
        })}
      </ul>
    </>
  );
}
