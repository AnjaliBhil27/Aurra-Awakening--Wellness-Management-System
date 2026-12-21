import React from "react";

const paths = {
  dashboard: "M4 4h6v6H4V4zm10 0h6v6h-6V4zM4 14h6v6H4v-6zm10 0h6v6h-6v-6z",
  clients: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7-3a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2 20c.5-3.5 3-6 7-6s6.5 2.5 7 6M15 14c3 .1 5.3 2.3 5.7 6",
  sessions: "M4 5h16v16H4V5zm0 5h16M8 3v4M16 3v4M8 15h3M8 18h6",
  calendar: "M4 5h16v16H4V5zm0 5h16M8 3v4M16 3v4M9 14h.01M12 14h.01M15 14h.01M9 17h.01M12 17h.01",
  availability: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 3",
  practices: "M12 3c1 3 4 4 7 4-1 5-3 9-7 11-4-2-6-6-7-11 3 0 6-1 7-4z",
  salary: "M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
  progress: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  notes: "M6 3h9l5 5v13H6V3zm8 0v6h6M9 12h6M9 16h6",
  messages: "M4 5h16v11H8l-4 4V5z",
  notifications: "M6 9a6 6 0 1 1 12 0c0 4 2 5 2 5H4s2-1 2-5zM10 19a2 2 0 0 0 4 0",
  profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1-4 4-6 8-6s7 2 8 6",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 2h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1c.6.5 1.3.9 2 1.2L10 22h4l.5-2.6c.7-.3 1.4-.7 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z",
  journey: "M12 21s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  goals: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
  library: "M4 4h6v16H4V4zm10 0h6v16h-6V4zM7 8h0M17 8h0",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  plus: "M12 5v14M5 12h14",
  chevron: "M6 9l6 6 6-6",
  play: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM10 8l6 4-6 4V8z",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3",
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "M6 6l12 12M6 18L18 6",
  edit: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  send: "M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z",
  requests: "M4 13l2.5-8h11L20 13M4 13v6h16v-6M4 13h4.5a3.5 3.5 0 0 0 7 0H20",
  payments: "M3 6h18v12H3V6zm0 4h18M7 15h4",
  plans: "M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01",
  trainerCheck: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c.6-4 3.2-6 7-6s6.4 2 7 6M16 11l2 2 4-4",
  streak: "M12 2c2 4-2 5-2 8a4 4 0 0 0 8 0c0-1-.3-2-.8-2.8.6.2 1.1.5 1.6.9C20.8 9.3 22 11.5 22 14a10 10 0 1 1-20 0C2 8 6 5 8 2c0 2.5 1.5 3.5 2 4 .3-1.6.8-3 2-4z",
};

export default function Icon({ name, className = "w-5 h-5", strokeWidth = 1.8 }) {
  const d = paths[name] || paths.dashboard;
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={d} />
    </svg>
  );
}
