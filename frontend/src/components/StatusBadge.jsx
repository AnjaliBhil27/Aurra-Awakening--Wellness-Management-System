import React from "react";

const colors = {
  Pending: "bg-gold-300/40 text-earth-700",
  Confirmed: "bg-sage-200 text-sage-700",
  Scheduled: "bg-sage-200 text-sage-700",
  Completed: "bg-teal-800 text-cream",
  "Postponement Requested": "bg-orange-200 text-orange-800",
  "Postponement Approved": "bg-teal-100 text-teal-700",
  Rescheduled: "bg-gold-300/50 text-earth-700",
  Cancelled: "bg-red-100 text-red-700",
  "Cancelled - Trainer No Show": "bg-red-200 text-red-800",
  "Cancelled - Client No Show": "bg-orange-200 text-orange-800",
  successful: "bg-sage-200 text-sage-700",
  pending: "bg-gold-300/40 text-earth-700",
  failed: "bg-red-100 text-red-700",
  processing: "bg-gold-300/40 text-earth-700",
  cancelled: "bg-red-100 text-red-700",
  refunded: "bg-teal-100 text-teal-700",
};

export default function StatusBadge({ status }) {
  return <span className={`badge ${colors[status] || "bg-sage-100 text-sage-700"}`}>{status}</span>;
}
