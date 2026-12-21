import React from "react";
import Icon from "./Icon.jsx";
import AIcon from "./AuthIcons.jsx";

// Shared building blocks for My Profile and Settings on the Admin, Trainer and User dashboards,
// so all three look and behave the same: hero banner, section panels, info rows, form fields, notices.

export function PageHeader({ eyebrow, title, subtitle }) {
  return (
    <div className="mb-6">
      {eyebrow && <p className="text-[11px] uppercase tracking-[0.25em] text-gold-500 font-medium mb-1.5">{eyebrow}</p>}
      <h2 className="text-3xl text-teal-900 leading-tight">{title}</h2>
      {subtitle && <p className="text-sm text-teal-900/55 mt-1.5 max-w-2xl">{subtitle}</p>}
    </div>
  );
}

// Deep-teal banner with the person's avatar, name and a few status chips.
export function ProfileHero({ name, subtitle, photo, chips = [], children }) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-teal-900 via-teal-800 to-teal-800 text-cream shadow-soft px-6 py-7 md:px-9 md:py-9 mb-6">
      <span className="pointer-events-none absolute -right-10 -top-14 w-56 h-56 rounded-full bg-gold-400/15 blur-2xl" />
      <span className="pointer-events-none absolute -left-16 -bottom-20 w-56 h-56 rounded-full bg-sage-400/15 blur-2xl" />
      <div className="relative flex flex-col sm:flex-row sm:items-center gap-5">
        {photo ? (
          <img src={photo} alt={name} className="w-20 h-20 md:w-24 md:h-24 rounded-full object-cover ring-4 ring-gold-400/60 shrink-0" />
        ) : (
          <div className="w-20 h-20 md:w-24 md:h-24 rounded-full bg-cream text-teal-800 ring-4 ring-gold-400/60 flex items-center justify-center font-serif text-4xl shrink-0">
            {name?.trim().charAt(0).toUpperCase() || "A"}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="font-serif text-2xl md:text-3xl leading-tight truncate">{name || "—"}</h3>
          {subtitle && <p className="text-sm text-cream/70 mt-1 break-words">{subtitle}</p>}
          {chips.filter(Boolean).length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3">
              {chips.filter(Boolean).map((c) => (
                <span key={c} className="text-[11px] tracking-wide uppercase rounded-full bg-cream/10 border border-cream/15 px-3 py-1 text-cream/90">{c}</span>
              ))}
            </div>
          )}
        </div>
        {children && <div className="sm:self-start shrink-0">{children}</div>}
      </div>
    </div>
  );
}

// A titled section card. `icon` is an Icon name (dashboard icon set) or { auth: "lock" } for the form icon set.
export function Panel({ icon, title, description, action, children, className = "" }) {
  return (
    <section className={`bg-white rounded-2xl shadow-card border border-sage-100 p-5 md:p-7 ${className}`}>
      <div className="flex items-start justify-between gap-3 mb-5">
        <div className="flex items-start gap-3 min-w-0">
          {icon && (
            <span className="w-10 h-10 shrink-0 rounded-full bg-sage-100 text-teal-800 flex items-center justify-center">
              {typeof icon === "string" ? <Icon name={icon} className="w-5 h-5" /> : <AIcon name={icon.auth} className="w-5 h-5" />}
            </span>
          )}
          <div className="min-w-0">
            <h4 className="font-serif text-xl text-teal-900 leading-tight">{title}</h4>
            {description && <p className="text-xs text-teal-900/50 mt-1">{description}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

// Read-only label / value pair
export function InfoItem({ label, value }) {
  return (
    <div className="rounded-xl bg-offwhite/70 border border-sage-100/70 px-4 py-3 min-w-0">
      <p className="text-[10px] uppercase tracking-wider text-teal-900/45 mb-1">{label}</p>
      <p className="text-sm font-medium text-teal-900 break-words">{value || "—"}</p>
    </div>
  );
}
export const InfoGrid = ({ children, cols = "sm:grid-cols-2" }) => <div className={`grid gap-3 ${cols}`}>{children}</div>;

export function Field({ label, hint, children, className = "" }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-xs font-medium text-teal-900/70 mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-teal-900/45 mt-1">{hint}</span>}
    </label>
  );
}

export function Notice({ type = "success", children }) {
  if (!children) return null;
  const err = type === "error";
  return (
    <div role={err ? "alert" : "status"} className={`flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm ${err ? "bg-red-50 text-red-700 border border-red-100" : "bg-sage-100 text-sage-700 border border-sage-200"}`}>
      <span className={`mt-0.5 w-5 h-5 shrink-0 rounded-full flex items-center justify-center text-[11px] font-bold ${err ? "bg-red-100 text-red-600" : "bg-sage-200 text-sage-700"}`}>{err ? "!" : "✓"}</span>
      <span>{children}</span>
    </div>
  );
}

export function FormActions({ children }) {
  return <div className="flex flex-wrap items-center gap-3 pt-5 mt-5 border-t border-sage-100">{children}</div>;
}
