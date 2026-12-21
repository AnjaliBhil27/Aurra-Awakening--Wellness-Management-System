import React, { useEffect, useState } from "react";
import api from "../api/axios.js";
import Icon from "./Icon.jsx";
import { fmtClock, isClosed } from "../utils/sessionStatus.js";

// Joining goes through the server so the attendance event (with a server timestamp) is recorded; the meeting
// link is only handed out by that call. The server is authoritative: this button only mirrors its rules.
export default function JoinButton({ session, role, onChanged, className = "btn-primary !py-2 !px-4 text-xs", hint = true }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(t); }, []);

  if (isClosed(session)) return null;
  const js = session.joinState || {};
  const joined = role === "trainer" ? !!session.trainerJoinedAt : !!session.clientJoinedAt;
  const opensNow = js.opensAt && now >= new Date(js.opensAt).getTime();
  const open = js.canJoin || (js.code === "TOO_EARLY" && opensNow);

  const click = async () => {
    if (busy) return;
    setBusy(true); setMsg("");
    const win = window.open("", "_blank"); // opened synchronously so popup blockers allow it
    try {
      const { data } = await api.post(`/sessions/${session._id}/join`);
      if (win) { win.opener = null; win.location.href = data.meetingLink; }
      else setMsg("Pop-up blocked. Allow pop-ups and press Join again.");
    } catch (e) {
      if (win) win.close();
      setMsg(e.response?.data?.message || "Could not join the session.");
    } finally {
      setBusy(false);
      onChanged?.();
    }
  };

  if (!open) {
    const text = js.code === "TOO_EARLY" && js.opensAt ? `Joining opens at ${fmtClock(js.opensAt, session.timezone)}` : js.message;
    return text ? <span className="text-[11px] text-teal-900/50">{text}</span> : null;
  }
  return (
    <div className="space-y-1">
      <button onClick={click} disabled={busy} className={`${className} inline-flex items-center gap-1.5 disabled:opacity-60`}>
        <Icon name="play" className="w-3.5 h-3.5" /> {busy ? "Joining..." : joined ? "Rejoin Session" : "Join Session"}
      </button>
      {hint && role === "trainer" && !joined && js.trainerDeadlineAt && (
        <p className="text-[11px] text-orange-700">Join here by {fmtClock(js.trainerDeadlineAt, session.timezone)} - your attendance is recorded when you join through AURRA.</p>
      )}
      {msg && <p className="text-[11px] text-red-600 max-w-[220px]">{msg}</p>}
    </div>
  );
}
