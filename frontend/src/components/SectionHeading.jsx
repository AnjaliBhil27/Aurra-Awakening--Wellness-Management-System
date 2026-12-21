import React from "react";

export default function SectionHeading({ eyebrow, title, subtitle, center = true }) {
  return (
    <div className={`mb-12 ${center ? "text-center max-w-2xl mx-auto" : ""}`}>
      {eyebrow && (
        <p className="text-xs uppercase tracking-[0.25em] text-sage-500 font-medium mb-3">{eyebrow}</p>
      )}
      <h2 className="text-3xl md:text-4xl text-teal-900 mb-4">{title}</h2>
      {subtitle && <p className="text-teal-900/70 leading-relaxed">{subtitle}</p>}
    </div>
  );
}
