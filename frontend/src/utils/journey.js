// Where a user is in the onboarding journey:  Registration -> Choose Trainer -> Choose Plan -> Payment -> Complete (login) -> Dashboard.
// The trainer request is independent of payment: it may be pending, accepted or rejected at any point and never blocks
// plan selection or payment. The server is the source of truth (see JourneyGate); this only picks a starting page.
export const trainerStatusOf = (p) => p?.trainerAssignmentStatus || (p?.assignedTrainerId ? "accepted" : "none");

export const nextUserRoute = (p) => {
  if (p?.accountStatus === "active") return "/dashboard";
  // Registered but not paid yet: go to plan selection. Only a user who never chose a trainer starts at the picker.
  return trainerStatusOf(p) === "none" ? "/select-trainer" : "/plans";
};

export const JOURNEY_STEPS = ["Registration", "Choose Trainer", "Choose Plan", "Payment", "Complete"];
