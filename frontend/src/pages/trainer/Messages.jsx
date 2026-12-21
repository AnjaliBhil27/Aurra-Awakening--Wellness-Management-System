import React, { useEffect, useState } from "react";
import api from "../../api/axios.js";
import ChatThread from "../../components/ChatThread.jsx";

export default function Messages() {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);

  useEffect(() => {
    api.get("/messages/conversations").then((res) => {
      setConversations(res.data);
      if (res.data[0]) setActiveId(res.data[0].user._id);
    });
  }, []);

  const active = conversations.find((c) => c.user._id === activeId);

  return (
    <div>
      <h2 className="text-2xl text-teal-900 mb-6">Messages</h2>
      <div className="grid md:grid-cols-[280px_1fr] gap-6">
        <div className="dash-card !p-0 overflow-hidden">
          <div className="divide-y divide-sage-50 max-h-[65vh] overflow-y-auto">
            {conversations.map((c) => (
              <button
                key={c.user._id}
                onClick={() => setActiveId(c.user._id)}
                className={`w-full text-left px-4 py-3 flex items-center gap-3 ${activeId === c.user._id ? "bg-sage-50" : "hover:bg-sage-50/50"}`}
              >
                <div className="w-9 h-9 rounded-full bg-teal-800 text-cream flex items-center justify-center text-sm font-semibold shrink-0">
                  {c.user.fullName?.charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-teal-900 truncate">{c.user.fullName}</p>
                    {c.unread > 0 && <span className="w-2 h-2 rounded-full bg-gold-500 shrink-0" />}
                  </div>
                  <p className="text-xs text-teal-900/50 truncate">{c.lastMessage || "No messages yet"}</p>
                </div>
              </button>
            ))}
            {conversations.length === 0 && <p className="p-6 text-sm text-teal-900/45">No clients to message yet.</p>}
          </div>
        </div>
        <ChatThread otherId={activeId} otherName={active?.user.fullName} />
      </div>
    </div>
  );
}
