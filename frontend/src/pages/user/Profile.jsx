import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/axios.js";
import { PageHeader, ProfileHero, Panel, InfoItem, InfoGrid } from "../../components/ProfileUI.jsx";

const fmt = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "—");
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

// READ-ONLY view. Editing lives in Settings.
export default function Profile() {
  const [me, setMe] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api.get("/users/me").then((r) => setMe(r.data)).catch(() => setError("We couldn't load your profile. Please try again."));
  }, []);
  if (error) return <p className="text-red-600 text-sm">{error}</p>;
  if (!me) return <p className="text-teal-900/60">Loading...</p>;
  const t = me.assignedTrainerId;
  const expired = me.planValidTill && new Date(me.planValidTill) <= new Date();
  const subscription = !me.activePlanId ? "No subscription" : expired ? "Expired" : "Active";

  return (
    <div>
      <PageHeader eyebrow="Your space" title="My Profile" subtitle="Your details and wellness journey at a glance." />
      <ProfileHero
        name={me.fullName} subtitle={me.email}
        chips={[me.modality, me.activePlanId?.name || "No active plan"]}
      >
        <Link to="/dashboard/settings" className="btn-outline !border-cream/40 !text-cream hover:!bg-cream hover:!text-teal-900 !py-2 !px-5 text-sm">Edit details</Link>
      </ProfileHero>

      <div className="grid lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          <Panel icon="profile" title="Personal Information" description="The details we hold for you.">
            <InfoGrid>
              <InfoItem label="Full Name" value={me.fullName} />
              <InfoItem label="Email" value={me.email} />
              <InfoItem label="Mobile Number" value={me.mobile} />
              <InfoItem label="Gender" value={cap(me.gender)} />
              <InfoItem label="Date of Birth" value={fmt(me.dob)} />
              <InfoItem label="City" value={me.city} />
            </InfoGrid>
          </Panel>
          <Panel icon="journey" title="Wellness Journey" description="Your practice and guide.">
            <InfoGrid>
              <InfoItem label="Modality" value={me.modality} />
              <InfoItem label="Registered On" value={fmt(me.registrationDate || me.createdAt)} />
              <InfoItem label="Assigned Trainer" value={t ? t.fullName : "Trainer not assigned yet."} />
              <InfoItem label="Trainer Status" value={t ? (me.trainerAssignmentStatus === "pending" ? "Awaiting trainer acceptance" : "Active") : (me.trainerAssignmentStatus === "rejected" ? "Request declined — select another trainer" : "")} />
            </InfoGrid>
          </Panel>
        </div>

        <Panel icon="salary" title="Plan & Billing" description="Your current subscription.">
          <div className="space-y-3">
            <InfoItem label="Current Plan" value={me.activePlanId?.name || "No active plan"} />
            <InfoItem label="Subscription Status" value={subscription} />
          </div>
          <Link to="/dashboard/plan" className="btn-outline w-full !py-2.5 text-sm mt-5">View Plan & Billing</Link>
          <p className="text-xs text-teal-900/45 mt-4">This page is view-only. To change your details, go to <Link to="/dashboard/settings" className="text-sage-600 hover:underline">Settings</Link>.</p>
        </Panel>
      </div>
    </div>
  );
}
