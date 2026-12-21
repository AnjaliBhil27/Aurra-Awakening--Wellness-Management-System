import React from "react";
import { JOURNEY_STEPS } from "../utils/journey.js";

// Progress indicator shared by every onboarding screen:
//   Registration -> Choose Trainer -> Choose Plan -> Payment -> Complete
// `current` is the zero-based index of the step being shown.
export default function JourneyProgress({ current = 0, className = "" }) {
  return (
    <nav aria-label="Registration progress" className={`flex items-center overflow-x-auto gap-2 pb-1 ${className}`}>
      <ol className="flex items-center gap-2 w-full min-w-max sm:min-w-0">
        {JOURNEY_STEPS.map((label, i) => {
          const done = i < current, now = i === current;
          return (
            <React.Fragment key={label}>
              <li className="flex items-center gap-2 shrink-0" aria-current={now ? "step" : undefined}>
                <span className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium ${done ? "bg-sage-500 text-cream" : now ? "bg-teal-800 text-cream" : "border border-sage-200 text-teal-900/50 bg-white/60"}`}>
                  {done ? "✓" : i + 1}
                </span>
                <span className={`text-xs ${now ? "text-teal-900 font-medium" : "text-teal-900/50"}`}>{label}</span>
              </li>
              {i < JOURNEY_STEPS.length - 1 && <li aria-hidden="true" className={`flex-1 min-w-[14px] h-px ${done ? "bg-sage-400" : "bg-sage-200"}`} />}
            </React.Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
