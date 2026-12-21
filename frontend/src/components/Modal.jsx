import React from "react";
import Icon from "./Icon.jsx";

export default function Modal({ open, onClose, title, children, wide }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-teal-900/40 backdrop-blur-sm" onClick={onClose}>
      <div
        className={`bg-cream rounded-xl2 shadow-soft w-full ${wide ? "max-w-2xl" : "max-w-md"} max-h-[90vh] overflow-y-auto p-6 md:p-8`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-xl text-teal-900">{title}</h3>
          <button onClick={onClose} className="text-teal-900/50 hover:text-teal-900">
            <Icon name="close" className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
