import React, { useEffect, useState } from "react";

// Large rectangular trainer photo (Team cards, profile modal). Consistent ratio, cropped from the top so faces stay
// in frame, with an elegant initial-based fallback when there is no photo or the image fails to load.
export default function TrainerPhoto({ trainer, className = "aspect-[4/5]", initialSize = "text-6xl" }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [trainer?.profilePhoto]);
  if (trainer?.profilePhoto && !failed) {
    return <img src={trainer.profilePhoto} alt={trainer.fullName || "Team member"} loading="lazy" onError={() => setFailed(true)} className={`${className} w-full object-cover object-top`} />;
  }
  const initials = (trainer?.fullName || "A").split(/\s+/).filter(Boolean).slice(0, 2).map((n) => n[0].toUpperCase()).join("");
  return (
    <div className={`${className} w-full bg-gradient-to-br from-sage-100 via-sage-200 to-sage-300 flex items-center justify-center font-serif text-teal-800/70 ${initialSize}`} role="img" aria-label={trainer?.fullName || "Team member"}>
      {initials}
    </div>
  );
}
