import React, { useEffect, useState } from "react";

// Round trainer photo with a safe fallback: if there is no photo, or the URL is broken, an initial is shown instead.
export default function TrainerAvatar({ trainer, size = "w-16 h-16", text = "text-xl" }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [trainer?.profilePhoto]);
  if (trainer?.profilePhoto && !failed) {
    return <img src={trainer.profilePhoto} alt={trainer.fullName || "Trainer"} loading="lazy" onError={() => setFailed(true)} className={`${size} rounded-full object-cover object-top border-2 border-sage-100 shrink-0`} />;
  }
  return (
    <div className={`${size} ${text} rounded-full bg-teal-800 text-cream flex items-center justify-center font-semibold shrink-0`} aria-label={trainer?.fullName || "Trainer"}>
      {trainer?.fullName?.charAt(0)?.toUpperCase() || "T"}
    </div>
  );
}
