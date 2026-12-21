import React from "react";
import TrainerAvatar from "./TrainerAvatar.jsx";
import TrainerDetails from "./TrainerDetails.jsx";

// "MY TRAINER" — basic information about the assigned trainer: photo, name, modality and a short introduction.
// Booking is only offered inside the Sessions section, so there is deliberately no booking button here.
export default function MyTrainerSection({ profile }) {
  const t = profile?.assignedTrainerId;
  return (
    <div className="dash-card h-full !p-5 sm:!p-6">
      <div className="flex items-center justify-between gap-3 mb-3">
        <p className="label !mb-0">My Trainer</p>
        {t && <span className="badge bg-sage-200 text-sage-700">Your trainer</span>}
      </div>
      {t ? (
        <div className="space-y-3">
          <div className="flex items-center gap-3 sm:gap-4">
            <TrainerAvatar trainer={t} size="w-14 h-14 sm:w-16 sm:h-16" />
            <div className="min-w-0 flex-1">
              <h4 className="text-xl text-teal-900 leading-tight">{t.fullName}</h4>
              <p className="text-sm text-sage-600 font-medium">{t.modality}</p>
              {profile.trainerAssignmentStatus === "pending" && <p className="text-xs text-earth-500">Awaiting trainer acceptance</p>}
            </div>
          </div>
          <TrainerDetails trainer={t} />
        </div>
      ) : (
        <p className="text-sm text-teal-900/60">{profile?.trainerAssignmentStatus === "rejected" ? "Your last request was declined. Use \"Select Another Trainer\" above to choose someone new." : "You haven't chosen a trainer yet."}</p>
      )}
    </div>
  );
}
