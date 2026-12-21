import React, { useEffect, useMemo, useState } from "react";
import api from "../api/axios.js";
import Icon from "./Icon.jsx";

// type (set by the backend) -> icon + accent colours
const TYPE_META = {
  registration: { icon: "profile", tone: "bg-sage-100 text-sage-700" },
  payment_success: { icon: "salary", tone: "bg-sage-100 text-sage-700" },
  payment_failed: { icon: "salary", tone: "bg-red-100 text-red-700" },
  trainer_assigned: { icon: "clients", tone: "bg-gold-300/40 text-earth-700" },
  client_assigned: { icon: "clients", tone: "bg-gold-300/40 text-earth-700" },
  trainer_accepted: { icon: "clients", tone: "bg-sage-100 text-sage-700" },
  message: { icon: "messages", tone: "bg-teal-800/10 text-teal-800" },
  practice_assigned: { icon: "practices", tone: "bg-sage-100 text-sage-700" },
  salary: { icon: "salary", tone: "bg-gold-300/40 text-earth-700" },
  booking: { icon: "calendar", tone: "bg-teal-800/10 text-teal-800" },
  meeting_link: { icon: "play", tone: "bg-teal-800/10 text-teal-800" },
  client_request: { icon: "clients", tone: "bg-gold-300/40 text-earth-700" },
  trainer_requested: { icon: "clients", tone: "bg-gold-300/40 text-earth-700" },
  trainer_rejected: { icon: "close", tone: "bg-red-100 text-red-700" },
  cancelled: { icon: "close", tone: "bg-red-100 text-red-700" },
};
const DEFAULT_META = { icon: "notifications", tone: "bg-sage-100 text-teal-800" };

const formatWhen = (d) => {
  const dt = new Date(d);
  return `${dt.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })} · ${dt.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
};

export default function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  const load = () =>
    api.get("/notifications/my")
      .then((res) => { setItems(res.data); setError(""); })
      .catch(() => setError("We couldn't load your notifications. Please try again."))
      .finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const markRead = async (id) => {
    setItems((prev) => prev.map((n) => (n._id === id ? { ...n, read: true } : n)));
    try { await api.patch(`/notifications/${id}/read`); } catch { load(); }
  };

  const unread = items.filter((n) => !n.read);
  const shown = useMemo(() => (filter === "unread" ? unread : items), [items, filter]);

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-2xl text-teal-900">Notifications</h2>
          <p className="text-sm text-teal-900/50 mt-0.5">
            {unread.length > 0 ? `${unread.length} unread of ${items.length}` : `${items.length} total · all caught up`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full bg-sage-100/70 p-1 text-xs font-medium">
            {[["all", `All (${items.length})`], ["unread", `Unread (${unread.length})`]].map(([k, label]) => (
              <button key={k} onClick={() => setFilter(k)}
                className={`px-3.5 py-1.5 rounded-full transition-colors ${filter === k ? "bg-teal-800 text-cream shadow" : "text-teal-900/60"}`}>
                {label}
              </button>
            ))}
          </div>
          {unread.length > 0 && (
            <button
              onClick={() => Promise.all(unread.map((n) => api.patch(`/notifications/${n._id}/read`))).then(load)}
              className="btn-outline !py-1.5 !px-4 text-xs"
            >
              Mark all read
            </button>
          )}
        </div>
      </div>

      {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
      {loading && <p className="text-sm text-teal-900/50">Loading...</p>}

      <div className="grid lg:grid-cols-2 gap-3">
        {shown.map((n) => {
          const meta = TYPE_META[n.type] || DEFAULT_META;
          return (
            <div
              key={n._id}
              onClick={() => !n.read && markRead(n._id)}
              className={`dash-card !p-4 flex gap-3.5 relative ${n.read ? "bg-white/70" : "cursor-pointer border-l-4 border-l-gold-400"}`}
            >
              <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${n.read ? "bg-sage-100 text-teal-900/45" : meta.tone}`}>
                <Icon name={meta.icon} className="w-[18px] h-[18px]" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className={`text-sm text-teal-900 ${n.read ? "font-medium" : "font-semibold"}`}>{n.title}</p>
                  <span className={`badge !text-[10px] !px-2 !py-0.5 shrink-0 ${n.read ? "bg-sage-100 text-teal-900/50" : "bg-gold-300/50 text-earth-700"}`}>
                    {n.read ? "Read" : "New"}
                  </span>
                </div>
                <p className={`text-sm mt-0.5 break-words ${n.read ? "text-teal-900/55" : "text-teal-900/75"}`}>{n.message}</p>
                <p className="text-xs text-teal-900/40 mt-2">{formatWhen(n.createdAt)}</p>
              </div>
            </div>
          );
        })}
      </div>

      {!loading && !error && shown.length === 0 && (
        <div className="dash-card text-center py-14">
          <div className="w-14 h-14 mx-auto rounded-full bg-sage-100 text-teal-800 flex items-center justify-center mb-3">
            <Icon name="notifications" className="w-6 h-6" />
          </div>
          <p className="font-serif text-lg text-teal-900">{filter === "unread" ? "No unread notifications" : "No notifications yet"}</p>
          <p className="text-sm text-teal-900/50 mt-1">
            {filter === "unread" ? "You're all caught up." : "Updates about sessions, payments and messages will appear here."}
          </p>
        </div>
      )}
    </div>
  );
}
