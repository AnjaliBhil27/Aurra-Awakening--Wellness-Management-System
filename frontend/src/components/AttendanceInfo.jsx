import React from "react";
import { fmtClock } from "../utils/sessionStatus.js";

const text = (status, at, tz) =>
  status === "joined" ? `Joined ${fmtClock(at, tz)}` : status === "absent" ? "Did not join" : status === "not_applicable" ? "—" : "Not joined yet";
const tone = (status) => (status === "joined" ? "text-sage-700" : status === "absent" ? "text-red-600" : "text-teal-900/45");

// Trainer + client attendance for one session. `viewer` only changes the wording ("You" vs the other party).
export default function AttendanceInfo({ s, viewer = "admin" }) {
  const t = viewer === "trainer" ? "You" : "Trainer";
  const c = viewer === "user" ? "You" : "Client";
  return (
    <div className="text-xs space-y-0.5 min-w-[150px]">
      <p className={tone(s.trainerAttendance)}><span className="text-teal-900/50">{t}:</span> {text(s.trainerAttendance, s.trainerJoinedAt, s.timezone)}</p>
      <p className={tone(s.clientAttendance)}><span className="text-teal-900/50">{c}:</span> {text(s.clientAttendance, s.clientJoinedAt, s.timezone)}</p>
    </div>
  );
}
