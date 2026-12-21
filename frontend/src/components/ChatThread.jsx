import React, { useEffect, useRef, useState } from "react";
import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";
import Icon from "./Icon.jsx";

export default function ChatThread({ otherId, otherName }) {
  const { auth } = useAuth();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const bottomRef = useRef(null);

  const load = () => api.get(`/messages/${otherId}`).then((res) => { setMessages(res.data); setLoading(false); });

  useEffect(() => {
    if (!otherId) return;
    setLoading(true);
    load();
    const interval = setInterval(load, 8000);
    return () => clearInterval(interval);
  }, [otherId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    const draft = text;
    setText("");
    await api.post(`/messages/${otherId}`, { text: draft });
    load();
  };

  if (!otherId) {
    return (
      <div className="dash-card h-full flex items-center justify-center text-sm text-teal-900/50">
        Select a conversation to start messaging.
      </div>
    );
  }

  return (
    <div className="dash-card !p-0 flex flex-col h-[65vh]">
      <div className="px-5 py-4 border-b border-sage-100 flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-teal-800 text-cream flex items-center justify-center text-sm font-semibold">
          {otherName?.charAt(0)?.toUpperCase() || "?"}
        </div>
        <p className="font-medium text-teal-900">{otherName || "Conversation"}</p>
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
        {loading && <p className="text-sm text-teal-900/40">Loading messages...</p>}
        {!loading && messages.length === 0 && (
          <p className="text-sm text-teal-900/40 text-center mt-8">No messages yet. Say hello 👋</p>
        )}
        {messages.map((m) => {
          const mine = m.senderRole === auth.role;
          return (
            <div key={m._id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm ${
                mine ? "bg-teal-800 text-cream rounded-br-sm" : "bg-sage-100 text-teal-900 rounded-bl-sm"
              }`}>
                <p>{m.text}</p>
                <p className={`text-[10px] mt-1 ${mine ? "text-cream/60" : "text-teal-900/40"}`}>
                  {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={send} className="p-3 border-t border-sage-100 flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type a message..."
          className="field !py-2"
        />
        <button className="btn-primary !py-2 !px-4 shrink-0"><Icon name="send" className="w-4 h-4" /></button>
      </form>
    </div>
  );
}
