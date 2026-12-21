import React, { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import logo from "../assets/logo.png";

const navLinks = [
  { to: "/", label: "Home" },
  { to: "/about", label: "About" },
  { to: "/areas-we-help", label: "Areas We Help" },
  { to: "/modalities", label: "Modalities" },
  { to: "/programs", label: "Programs" },
  { to: "/team", label: "Team" },
  { to: "/faq", label: "FAQ" },
  { to: "/contact", label: "Contact" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { auth, logout } = useAuth();

  const dashboardPath =
    auth?.role === "admin" ? "/admin" : auth?.role === "trainer" ? "/trainer" : "/dashboard";

  return (
    <header className="sticky top-0 z-50 bg-cream/90 backdrop-blur border-b border-sage-100">
      <div className="max-w-7xl mx-auto px-6 md:px-10 flex items-center justify-between h-20">
        <Link to="/" className="flex items-center gap-3">
          <img src={logo} alt="AURRA Awakening" className="h-14 w-14 object-contain" />
          <div className="leading-tight">
            <p className="font-serif text-xl text-teal-900 tracking-wide">AURRA</p>
            <p className="text-[10px] uppercase tracking-[0.2em] text-earth-500">Awakening</p>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium">
          {navLinks.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `hover:text-sage-600 transition-colors ${isActive ? "text-sage-600" : "text-teal-900/80"}`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-3">
          {auth ? (
            <>
              <Link to={dashboardPath} className="btn-outline !px-5 !py-2 text-sm">
                Dashboard
              </Link>
              <button onClick={logout} className="btn-primary !px-5 !py-2 text-sm">
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-outline !px-5 !py-2 text-sm">
                Login
              </Link>
              <Link to="/register" className="btn-primary !px-5 !py-2 text-sm">
                Begin Your Journey
              </Link>
            </>
          )}
        </div>

        <button className="lg:hidden text-teal-900" onClick={() => setOpen(!open)} aria-label="Menu">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      {open && (
        <div className="lg:hidden bg-cream border-t border-sage-100 px-6 py-6 space-y-4">
          {navLinks.map((l) => (
            <Link key={l.to} to={l.to} onClick={() => setOpen(false)} className="block text-teal-900/90 font-medium">
              {l.label}
            </Link>
          ))}
          <div className="flex gap-3 pt-2">
            {auth ? (
              <>
                <Link to={dashboardPath} className="btn-outline flex-1 text-sm" onClick={() => setOpen(false)}>
                  Dashboard
                </Link>
                <button
                  onClick={() => {
                    logout();
                    setOpen(false);
                  }}
                  className="btn-primary flex-1 text-sm"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-outline flex-1 text-sm" onClick={() => setOpen(false)}>
                  Login
                </Link>
                <Link to="/register" className="btn-primary flex-1 text-sm" onClick={() => setOpen(false)}>
                  Begin Journey
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
