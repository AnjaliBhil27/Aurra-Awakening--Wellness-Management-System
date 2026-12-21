import React, { useEffect, useState } from "react";
import api from "../../api/axios.js";
import ChatThread from "../../components/ChatThread.jsx";

export default function Messages() {
  const [trainer, setTrainer] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/messages/my-trainer").then((res) => { setTrainer(res.data); setLoading(false); });
  }, []);

  return (
    <div>
      <h2 className="text-2xl text-teal-900 mb-6">Messages</h2>
      {loading && <p className="text-sm text-teal-900/45">Loading...</p>}
      {!loading && !trainer && <p className="dash-card text-sm text-teal-900/45 text-center py-8">You'll be able to message your trainer once a session is assigned.</p>}
      {trainer && <ChatThread otherId={trainer._id} otherName={trainer.fullName} />}
    </div>
  );
}
