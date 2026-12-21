import React, { useEffect, useMemo, useState } from "react";
import api from "../../api/axios.js";
import SectionHeading from "../../components/SectionHeading.jsx";
import TrainerPhoto from "../../components/TrainerPhoto.jsx";
import TrainerProfileModal from "../../components/TrainerProfileModal.jsx";

// Existing leadership / legacy team entries. They are only used when the database has no matching trainer, so nobody is
// shown twice. Trainers and their photos, bios, experience and qualifications come from the backend.
const BASE_TEAM = [
  {
    fullName: "Vyasmuni Prajapati",
    role: "Founder",
    bio: "The vision behind AURRA — bringing together India's timeless healing wisdom and modern emotional science into one trusted ecosystem.",
  },
  {
    fullName: "Mrs. Lalita",
    role: "Reiki Master",
    bio: "A gentle, grounding presence whose energy healing sessions help clients release what years of stress have stored in the body.",
  },
  {
    fullName: "Vikrant Anand",
    role: "NLP Coach",
    bio: "A practical, compassionate coach who helps clients rewire limiting thought patterns and build a kinder inner voice.",
  },
];

const norm = (n) => String(n || "").toLowerCase().replace(/\b(mrs|mr|ms|dr)\b\.?/g, "").replace(/[^a-z\s]/g, "").replace(/\s+/g, " ").trim();
const sameName = (a, b) => { const x = norm(a), y = norm(b); return !!x && !!y && (x === y || x.includes(y) || y.includes(x)); };
const items = (v) => String(v || "").split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean);

function MemberCard({ m, onOpen }) {
  const quals = [...items(m.qualifications), ...items(m.certifications)].slice(0, 3);
  const role = m.role || m.specialization || m.modality;
  const detailed = !!(m._id);
  return (
    <article className="group h-full flex flex-col bg-white/90 rounded-3xl border border-sage-100 shadow-card overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-soft">
      <div className="relative overflow-hidden">
        <TrainerPhoto trainer={m} className="aspect-[4/5] transition-transform duration-500 group-hover:scale-[1.03]" />
        {m.modality && <span className="absolute left-3 top-3 text-[10px] uppercase tracking-widest bg-cream/90 text-teal-800 rounded-full px-3 py-1 shadow-card">{m.modality}</span>}
      </div>
      <div className="flex flex-col flex-1 p-6 text-center">
        <h4 className="text-xl text-teal-900 leading-snug">{m.fullName}</h4>
        <p className="text-[11px] uppercase tracking-[0.18em] text-earth-600 mt-1.5 min-h-[1rem]">{role}</p>
        {m.experience && <p className="text-xs text-sage-600 font-medium mt-2">{m.experience} experience</p>}
        <p className="text-sm text-teal-900/70 mt-3 line-clamp-3 flex-1">{m.bio}</p>
        {quals.length > 0 && (
          <div className="flex flex-wrap justify-center gap-1.5 mt-4">
            {quals.map((q) => <span key={q} className="text-[11px] rounded-full bg-sage-100 text-teal-800 px-2.5 py-1">{q}</span>)}
          </div>
        )}
        {detailed && <button onClick={() => onOpen(m)} className="mt-5 text-sm font-medium text-teal-800 hover:text-teal-900 underline-offset-4 hover:underline self-center">View Profile</button>}
      </div>
    </article>
  );
}

export default function Team() {
  const [trainers, setTrainers] = useState(null); // null = loading
  const [viewing, setViewing] = useState(null);

  useEffect(() => {
    let alive = true;
    api.get("/trainers/public").then((r) => alive && setTrainers(r.data)).catch(() => alive && setTrainers([]));
    return () => { alive = false; };
  }, []);

  const members = useMemo(() => {
    const db = trainers || [];
    const extra = BASE_TEAM.filter((b) => !db.some((t) => sameName(t.fullName, b.fullName)));
    const founder = extra.filter((e) => e.role === "Founder");
    const rest = extra.filter((e) => e.role !== "Founder");
    return [...founder, ...db, ...rest];
  }, [trainers]);

  return (
    <div className="section">
      <SectionHeading eyebrow="Meet the Guides" title="Our Team" subtitle="Real practitioners, walking alongside you." />
      {trainers === null ? (
        <p className="text-center text-teal-900/60">Loading our team...</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 max-w-7xl mx-auto gap-6 md:gap-8">
          {members.map((m) => <MemberCard key={m._id || m.fullName} m={m} onOpen={setViewing} />)}
        </div>
      )}
      <TrainerProfileModal trainer={viewing} open={!!viewing} onClose={() => setViewing(null)} />
    </div>
  );
}
