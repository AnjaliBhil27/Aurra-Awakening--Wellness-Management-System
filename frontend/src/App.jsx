import React from "react";
import { Routes, Route } from "react-router-dom";
import PublicLayout from "./components/PublicLayout.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";

import Home from "./pages/public/Home.jsx";
import About from "./pages/public/About.jsx";
import AreasWeHelp from "./pages/public/AreasWeHelp.jsx";
import Modalities from "./pages/public/Modalities.jsx";
import Programs from "./pages/public/Programs.jsx";
import Team from "./pages/public/Team.jsx";
import Testimonials from "./pages/public/Testimonials.jsx";
import FAQ from "./pages/public/FAQ.jsx";
import Contact from "./pages/public/Contact.jsx";

import Register from "./pages/auth/Register.jsx";
import Login from "./pages/auth/Login.jsx";

import Plans from "./pages/plans/Plans.jsx";
import Checkout from "./pages/plans/Checkout.jsx";

import UserDashboard from "./pages/user/UserDashboard.jsx";
import SelectTrainer from "./pages/user/SelectTrainer.jsx";
import JourneyGate from "./components/JourneyGate.jsx";
import TrainerDashboard from "./pages/trainer/TrainerDashboard.jsx";
import AdminDashboard from "./pages/admin/AdminDashboard.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<PublicLayout><Home /></PublicLayout>} />
      <Route path="/about" element={<PublicLayout><About /></PublicLayout>} />
      <Route path="/areas-we-help" element={<PublicLayout><AreasWeHelp /></PublicLayout>} />
      <Route path="/modalities" element={<PublicLayout><Modalities /></PublicLayout>} />
      <Route path="/programs" element={<PublicLayout><Programs /></PublicLayout>} />
      <Route path="/team" element={<PublicLayout><Team /></PublicLayout>} />
      <Route path="/testimonials" element={<PublicLayout><Testimonials /></PublicLayout>} />
      <Route path="/faq" element={<PublicLayout><FAQ /></PublicLayout>} />
      <Route path="/contact" element={<PublicLayout><Contact /></PublicLayout>} />

      <Route path="/register" element={<PublicLayout><Register /></PublicLayout>} />
      <Route path="/login" element={<PublicLayout><Login /></PublicLayout>} />

      <Route
        path="/plans"
        element={
          <ProtectedRoute role="user">
            <JourneyGate step="plan"><PublicLayout><Plans /></PublicLayout></JourneyGate>
          </ProtectedRoute>
        }
      />
      <Route
        path="/checkout/:planId"
        element={
          <ProtectedRoute role="user">
            <JourneyGate step="plan"><PublicLayout><Checkout /></PublicLayout></JourneyGate>
          </ProtectedRoute>
        }
      />

      <Route
        path="/select-trainer"
        element={
          <ProtectedRoute role="user">
            <JourneyGate step="trainer"><PublicLayout><SelectTrainer /></PublicLayout></JourneyGate>
          </ProtectedRoute>
        }
      />

      <Route
        path="/dashboard/*"
        element={
          <ProtectedRoute role="user" requireActive>
            <JourneyGate step="dashboard"><UserDashboard /></JourneyGate>
          </ProtectedRoute>
        }
      />
      <Route
        path="/trainer/*"
        element={
          <ProtectedRoute role="trainer">
            <TrainerDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/*"
        element={
          <ProtectedRoute role="admin">
            <AdminDashboard />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}
