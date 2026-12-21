import React from "react";

const P = {
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1-4 4-6 8-6s7 2 8 6",
  trainer: "M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 20c.5-3 2.5-5 6-5s5.5 2 6 5M9 15l3 3 3-3",
  shield: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3zM9 12l2 2 4-4",
  mail: "M4 6h16v12H4V6zm0 0l8 7 8-7",
  lock: "M6 11h12v9H6v-9zm2 0V8a4 4 0 0 1 8 0v3",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  eyeOff: "M3 3l18 18M10.6 6.1A9.5 9.5 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.5 7.5C3.8 9.3 2 12 2 12s4 7 10 7c1.6 0 3-.4 4.3-1M9.9 9.9a3 3 0 0 0 4.2 4.2",
  phone: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z",
  calendar: "M4 5h16v16H4V5zm0 5h16M8 3v4M16 3v4",
  lotus: "M12 4c2 3 2 7 0 10-2-3-2-7 0-10zM12 14c-1-3-4-5-8-5 0 4 3 7 8 7zM12 14c1-3 4-5 8-5 0 4-3 7-8 7z",
  gender: "M12 15a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 15v6M9 18h6",
  pin: "M12 21s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  arrow: "M5 12h14M13 6l6 6-6 6",
  chevron: "M6 9l6 6 6-6",
};

export default function AIcon({ name, className = "w-5 h-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={P[name]} />
    </svg>
  );
}
