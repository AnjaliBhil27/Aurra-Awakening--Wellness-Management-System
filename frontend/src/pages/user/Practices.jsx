import React, { useEffect, useState } from "react";
import api from "../../api/axios.js";
import Icon from "../../components/Icon.jsx";

export default function Practices() {
  const [assignments, setAssignments] = useState([]);
  const load = () => api.get("/practices/assignments/my").then((res) => setAssignments(res.data));
  useEffect(() => { load(); }, []);

  const today = new Date().toISOString().split("T")[0];
  const complete = async (id) => { await api.patch(`/practices/assignments/${id}/complete`); load(); };

  return (
    <div>
      <h2 className="text-2xl text-teal-900 mb-6">My Practices</h2>
      <div className="grid sm:grid-cols-2 gap-5">
        {assignments.map((a) => {
          const doneToday = a.completions.includes(today);
          return (
            <div key={a._id} className="dash-card">
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-medium text-teal-900">{a.practiceId?.name}</h4>
                <span className="badge bg-sage-100 text-sage-700">{a.practiceId?.category}</span>
              </div>
              <p className="text-sm text-teal-900/60 mb-3">{a.practiceId?.description}</p>
              <p className="text-xs text-teal-900/45 mb-1">Duration: {a.practiceId?.duration} · Frequency: {a.frequency}</p>
              {a.instructions && <p className="text-xs text-teal-900/50 italic mb-3">"{a.instructions}"</p>}
              <p className="text-xs text-teal-900/40 mb-4">Completed {a.completions.length} times · Trainer: {a.trainerId?.fullName}</p>
              {doneToday ? (
                <button disabled className="w-full !py-2 rounded-full bg-sage-200 text-sage-700 text-sm font-medium flex items-center justify-center gap-2">
                  <Icon name="dashboard" className="w-4 h-4" /> Completed ✓
                </button>
              ) : (
                <button onClick={() => complete(a._id)} className="btn-primary w-full !py-2 text-sm">Start Practice</button>
              )}
            </div>
          );
        })}
        {assignments.length === 0 && (
          <p className="dash-card text-center py-8 text-sm text-teal-900/45 sm:col-span-2">No practices assigned yet. Your trainer will add practices for you here.</p>
        )}
      </div>
    </div>
  );
}
