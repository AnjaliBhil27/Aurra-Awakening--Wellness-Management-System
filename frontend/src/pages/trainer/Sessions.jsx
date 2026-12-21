import React, { useEffect, useState } from "react";
import { useSearchParams, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import api from "../../api/axios.js";
import StatusBadge from "../../components/StatusBadge.jsx";
import Tabs from "../../components/Tabs.jsx";
import Modal from "../../components/Modal.jsx";
import Icon from "../../components/Icon.jsx";
import JoinButton from "../../components/JoinButton.jsx";
import AttendanceInfo from "../../components/AttendanceInfo.jsx";
import { isCancelled, isClosed, inr, fmtClock, TRAINER_NO_SHOW, CLIENT_NO_SHOW } from "../../utils/sessionStatus.js";
import { dateKey } from "../../utils/availability.js";

const btn =
  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors";

export default function Sessions() {
  const { auth } = useAuth();

  const [sessions, setSessions] = useState([]);
  const [linkSession, setLinkSession] = useState(null);
  const [linkValue, setLinkValue] = useState("");
  const [error, setError] = useState("");
  const location = useLocation();
  const [notice, setNotice] = useState(location.state?.message || "");
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") || "today";

  const load = () =>
    api
      .get(`/sessions/trainer/${auth.profile.id}`)
      .then((res) => setSessions(res.data));

  useEffect(() => {
    load();
    // Statuses change on the server (auto-cancel / auto-complete), so keep the page in sync.
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [auth.profile.id]);

  const today = dateKey(new Date()); // local calendar date (not UTC)

  const groups = {
    today: sessions.filter(
      (s) => s.date === today && !isCancelled(s)
    ),

    upcoming: sessions.filter(
      (s) =>
        s.date > today &&
        !isClosed(s)
    ),

    completed: sessions.filter(
      (s) => s.status === "Completed"
    ),

    cancelled: sessions.filter(
      (s) => isCancelled(s)
    ),
  };

  const visible = groups[tab] || [];

  const showActions =
    tab === "today" || tab === "upcoming";

  // Common action handler
  const run = async (fn) => {
    setError("");

    try {
      await fn();
      await load();
    } catch (e) {
      setError(
        e.response?.data?.message || "Action failed"
      );
    }
  };

  // Save meeting link
  const saveLink = () =>
    run(async () => {
      await api.patch(
        `/sessions/${linkSession._id}/meeting-link`,
        {
          meetingLink: linkValue,
        }
      );

      setLinkSession(null);
      setLinkValue("");
    });

  // Remove meeting link
  const removeLink = (sessionId) => {
    if (!window.confirm("Remove this meeting link?")) {
      return;
    }

    run(() =>
      api.patch(
        `/sessions/${sessionId}/meeting-link`,
        {
          meetingLink: "",
        }
      )
    );
  };

  // Cancel session
  const cancel = (id) => {
    if (
      !window.confirm(
        "Cancel this session? Cancelled sessions are not payable. This is only possible before the session starts."
      )
    ) {
      return;
    }

    run(() =>
      api.patch(`/sessions/${id}/cancel`)
    );
  };

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-2xl text-teal-900">
          Sessions
        </h2>

        <p className="text-xs text-teal-900/50 text-right max-w-xs">Clients book their own sessions with you. Manage your slots in Availability.</p>
      </div>

      {/* Tabs */}
      <Tabs
        tabs={[
          {
            key: "today",
            label: "Today's Sessions",
            count: groups.today.length,
          },
          {
            key: "upcoming",
            label: "Upcoming Sessions",
            count: groups.upcoming.length,
          },
          {
            key: "completed",
            label: "Completed Sessions",
            count: groups.completed.length,
          },
          {
            key: "cancelled",
            label: "Cancelled Sessions",
            count: groups.cancelled.length,
          },
        ]}
        active={tab}
        onChange={(k) => setParams({ tab: k })}
      />

      {notice && <p className="text-sm mb-3 rounded-lg px-3 py-2 bg-sage-100 text-sage-700">{notice}</p>}

      {/* Error */}
      {error && (
        <p className="text-red-600 text-sm mb-3">
          {error}
        </p>
      )}

      {/* Sessions Table */}
      <div className="card !p-0 overflow-x-auto">
        <table className="w-full text-sm min-w-[900px]">
          <thead>
            <tr className="text-left text-teal-900/50 border-b border-sage-100">
              <th className="px-6 py-4">
                User Name
              </th>

              <th className="px-6 py-4">
                Modality
              </th>

              <th className="px-6 py-4">
                Date
              </th>

              <th className="px-6 py-4">
                Time
              </th>

              <th className="px-6 py-4">
                Status
              </th>

              <th className="px-6 py-4">
                Attendance
              </th>

              {!showActions && (
                <th className="px-6 py-4">
                  Outcome & Salary
                </th>
              )}

              {showActions && (
                <th className="px-6 py-4">
                  Meeting Link
                </th>
              )}

              {showActions && (
                <th className="px-6 py-4">
                  Actions
                </th>
              )}
            </tr>
          </thead>

          <tbody>
            {visible.map((s) => {
              const closed = isClosed(s);

              return (
                <tr
                  key={s._id}
                  className="border-b border-sage-50 last:border-0 align-top"
                >
                  {/* User */}
                  <td className="px-6 py-4">
                    {s.userId?.fullName}
                  </td>

                  {/* Modality */}
                  <td className="px-6 py-4">
                    {s.modality}
                  </td>

                  {/* Date */}
                  <td className="px-6 py-4">
                    {s.date}
                  </td>

                  {/* Time */}
                  <td className="px-6 py-4">
                    {s.time}
                  </td>

                  {/* Status */}
                  <td className="px-6 py-4">
                    <StatusBadge
                      status={s.status}
                    />
                  </td>

                  {/* Attendance */}
                  <td className="px-6 py-4">
                    <AttendanceInfo s={s} viewer="trainer" />
                  </td>

                  {/* Outcome & salary (closed sessions) */}
                  {!showActions && (
                    <td className="px-6 py-4 text-xs max-w-[280px] space-y-1">
                      {isCancelled(s) && s.cancellationReason && <p className="text-teal-900/70">Reason: {s.cancellationReason}</p>}
                      {s.salaryAdjustment?.action === "paid" && <p className="text-sage-700 font-medium">Salary earned: {inr(s.salaryAdjustment.amount)}{s.status === CLIENT_NO_SHOW ? " (client no-show - you attended)" : ""}</p>}
                      {s.salaryAdjustment?.action === "deducted" && <p className="text-red-600 font-medium">Salary deducted: -{inr(s.salaryAdjustment.amount)} (original {inr(s.salaryAdjustment.originalAmount)})</p>}
                      {s.salaryAdjustment?.action === "waived" && <p className="text-teal-900/60">Deduction waived by Admin</p>}
                      {s.status === TRAINER_NO_SHOW && s.trainerLateJoinAttemptAt && <p className="text-orange-700">You tried to join at {fmtClock(s.trainerLateJoinAttemptAt, s.timezone)}, after the deadline.</p>}
                      {s.needsAdminReview && <p className="text-orange-700">Under Admin review</p>}
                    </td>
                  )}

                 {/* Meeting Link */}
{showActions && (
  <td className="px-6 py-4">
    {s.meetingLink ? (
      <div className="flex items-center gap-2 max-w-[220px]">
        <a
          href={s.meetingLink}
          target="_blank"
          rel="noreferrer"
          className="text-sage-600 hover:underline text-xs truncate"
          title={s.meetingLink}
        >
          {s.meetingLink}
        </a>

        {!closed && (
          <button
            onClick={() => removeLink(s._id)}
            title="Remove meeting link"
            className="flex-shrink-0 w-6 h-6 rounded-full border flex items-center justify-center transition-colors border-red-200 text-red-500 hover:bg-red-50"
          >
            <Icon
              name="close"
              className="w-3.5 h-3.5"
            />
          </button>
        )}
      </div>
    ) : (
      !closed && (
        <button
          onClick={() => {
            setLinkSession(s);
            setLinkValue("");
          }}
          className={`${btn} border-sage-200 text-sage-700 hover:bg-sage-50`}
        >
          <Icon
            name="edit"
            className="w-3.5 h-3.5"
          />
          Add Link
        </button>
      )
    )}
  </td>
)}
                  {/* Actions */}
                  {showActions && (
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-2 items-center">

                        {/* Join (records attendance) */}
                        {!closed && (
                          <JoinButton session={s} role="trainer" onChanged={load} className={`${btn} border-teal-800 bg-teal-800 text-cream hover:bg-teal-900`} />
                        )}

                        {/* Cancel */}
                        {!closed && (
                          <button
                            onClick={() =>
                              cancel(s._id)
                            }
                            className={`${btn} border-red-200 text-red-600 hover:bg-red-50`}
                          >
                            <Icon
                              name="close"
                              className="w-3.5 h-3.5"
                            />
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}

            {/* Empty State */}
            {visible.length === 0 && (
              <tr>
                <td
                  colSpan={showActions ? 8 : 7}
                  className="px-6 py-10 text-center text-teal-900/45"
                >
                  No sessions in this view.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Meeting Link Modal */}
      <Modal
        open={!!linkSession}
        onClose={() => {
          setLinkSession(null);
          setLinkValue("");
        }}
        title="Meeting Link"
      >
        <div className="space-y-4">
          <input
            className="field"
            placeholder="https://meet.google.com/..."
            value={linkValue}
            onChange={(e) =>
              setLinkValue(e.target.value)
            }
          />

          <button
            onClick={saveLink}
            className="btn-primary w-full"
          >
            Save Link
          </button>
        </div>
      </Modal>
    </div>
  );
}