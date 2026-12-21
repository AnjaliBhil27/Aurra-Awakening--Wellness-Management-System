import React from "react";

export default function Tabs({ tabs, active, onChange }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 mb-6 border-b border-sage-100">
      {tabs.map((t) => (
        <button
          key={t.key}
          onClick={() => onChange(t.key)}
          className={`whitespace-nowrap px-4 py-2.5 text-sm font-medium rounded-t-lg border-b-2 transition-colors ${
            active === t.key
              ? "border-teal-800 text-teal-900"
              : "border-transparent text-teal-900/50 hover:text-teal-900"
          }`}
        >
          {t.label}
          {typeof t.count === "number" && (
            <span className="ml-2 text-xs bg-sage-100 text-teal-900/70 px-1.5 py-0.5 rounded-full">{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}
