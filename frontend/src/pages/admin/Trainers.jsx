import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../../api/axios.js";
import SearchBar, { matchesSearch } from "../../components/SearchBar.jsx";
import Tabs from "../../components/Tabs.jsx";
import TrainerAvailability from "./TrainerAvailability.jsx";
import { PageHeader, StatusPill, Avatar } from "../../components/admin/AdminUI.jsx";

export default function Trainers() {
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "availability" ? "availability" : "profiles";
  const [trainers, setTrainers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const load = () => api.get("/trainers").then((res) => setTrainers(res.data)).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const toggleStatus = async (id) => {
    await api.patch(`/trainers/${id}/status`);
    load();
  };

  const resetCreds = async (id) => {
    const { data } = await api.post(`/trainers/${id}/reset-credentials`);
    alert(`New temporary password: ${data.tempPassword}`);
  };

  const shown = useMemo(
    () => trainers.filter((t) => matchesSearch(search, t.fullName, t.email, t.modality)),
    [trainers, search]
  );

  return (
    <div>
      <PageHeader title="Trainers" subtitle="Profiles, status and availability of every trainer."
        actions={<Link to="/admin/add-trainer" className="btn-primary !py-2.5 !px-6 text-sm">Add Trainer</Link>} />
      <Tabs
        tabs={[{ key: "profiles", label: "Trainer Profiles" }, { key: "availability", label: "Trainer Availability" }]}
        active={view}
        onChange={(k) => setParams(k === "availability" ? { view: "availability" } : {})}
      />
      {view === "availability" ? <TrainerAvailability /> : (
      <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3 mb-6">
        <SearchBar value={search} onChange={setSearch} placeholder="Search by name, email or modality..." className="sm:!w-80" />
      </div>
      <div className="grid md:grid-cols-2 2xl:grid-cols-3 gap-5">
        {shown.map((t) => (
          <div key={t._id} className="adm-card p-5 md:p-6 flex flex-col">
            <div className="flex justify-between items-start gap-3 mb-4">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar name={t.fullName} photo={t.profilePhoto} size="w-11 h-11" />
                <div className="min-w-0">
                  <p className="font-medium text-teal-900 truncate">{t.fullName}</p>
                  <p className="text-xs text-teal-900/50">{t.trainerId}</p>
                </div>
              </div>
              <StatusPill kind="state" value={t.status} />
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm mb-5">
              <div><dt className="text-[10px] uppercase tracking-wider text-teal-900/45">Modality</dt><dd className="text-teal-900">{t.modality}</dd></div>
              <div><dt className="text-[10px] uppercase tracking-wider text-teal-900/45">Specialization</dt><dd className="text-teal-900">{t.specialization}</dd></div>
              <div><dt className="text-[10px] uppercase tracking-wider text-teal-900/45">Experience</dt><dd className="text-teal-900">{t.experience || "—"}</dd></div>
              <div><dt className="text-[10px] uppercase tracking-wider text-teal-900/45">Gender</dt><dd className="text-teal-900 capitalize">{t.gender || "—"}</dd></div>
              <div className="col-span-2 min-w-0"><dt className="text-[10px] uppercase tracking-wider text-teal-900/45">Contact</dt><dd className="text-teal-900 break-words">{t.email} · {t.mobile}</dd></div>
            </dl>
            <div className="flex flex-wrap gap-2 mt-auto pt-4 border-t border-sage-100">
              <button onClick={() => toggleStatus(t._id)} className="btn-outline !py-1.5 !px-4 text-xs">
                {t.status === "active" ? "Deactivate" : "Activate"}
              </button>
              <button onClick={() => resetCreds(t._id)} className="btn-outline !py-1.5 !px-4 text-xs">
                Reset credentials
              </button>
            </div>
          </div>
        ))}
      </div>
      {!loading && shown.length === 0 && (
        <p className="text-sm text-teal-900/50 text-center py-10">
          {trainers.length === 0 ? "No trainers yet." : "No results found. Try a different name, email or modality."}
        </p>
      )}
      </>
      )}
    </div>
  );
}
