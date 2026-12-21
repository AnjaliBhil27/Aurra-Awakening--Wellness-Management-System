import React from "react";
import Icon from "./Icon.jsx";

// Shared search input. Filtering itself is done by the caller via matchesSearch().
export default function SearchBar({ value, onChange, placeholder = "Search by name...", className = "" }) {
  return (
    <div className={`relative w-full sm:w-72 ${className}`}>
      <Icon name="search" className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-teal-900/40 pointer-events-none" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="field !pl-10"
      />
    </div>
  );
}

// Case-insensitive, whitespace-trimmed match. The name is the primary field;
// extra fields (email, modality...) are also searched.
export const matchesSearch = (query, name, ...extras) => {
  const q = (query || "").trim().toLowerCase();
  if (!q) return true;
  return [name, ...extras].some((v) => (v || "").toString().toLowerCase().includes(q));
};
