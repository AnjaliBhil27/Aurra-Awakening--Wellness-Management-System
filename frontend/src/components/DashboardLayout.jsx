import React, { useState, useMemo } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import Icon from "./Icon.jsx";
import logo from "../assets/logo.png";

function NavItem({ item, onNavigate, admin }) {
  const location = useLocation();

  const hasChildren = item.children && item.children.length > 0;
  const childActive = hasChildren && item.children.some((c) => location.pathname.startsWith(c.to.split("?")[0]));
  const [open, setOpen] = useState(childActive);

  if (!hasChildren) {
    return (
      <NavLink
        to={item.to}
        end={item.end}
        onClick={onNavigate}
        className={({ isActive }) =>
          `flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
            isActive ? "bg-gold-400/90 text-teal-900" : "text-cream/75 hover:bg-cream/10"
          }`
        }
      >
        <Icon name={item.icon} className="w-[18px] h-[18px] shrink-0" />
        <span className="truncate">{item.label}</span>
        {item.badge > 0 && <span className="ml-auto rounded-full bg-gold-400 text-teal-900 text-[10px] font-semibold min-w-[1.25rem] h-5 px-1.5 flex items-center justify-center">{item.badge}</span>}
      </NavLink>
    );
  }

  return (
    <div>
      <button
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
          childActive ? "text-gold-300" : "text-cream/75 hover:bg-cream/10"
        }`}
      >
        <span className="flex items-center gap-3">
          <Icon name={item.icon} className="w-[18px] h-[18px] shrink-0" />
          <span className="truncate">{item.label}</span>
        </span>
        <Icon name="chevron" className={`w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={2.5} />
      </button>
      {open && (
        <div className="ml-8 mt-1 space-y-0.5 border-l border-cream/10 pl-3">
          {item.children.map((c) => (
            <NavLink
              key={c.to}
              to={c.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                `block px-3 py-2 rounded-md text-[13px] font-medium transition-colors ${
                  isActive ? "text-gold-300" : "text-cream/60 hover:text-cream"
                }`
              }
            >
              {c.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

// variant="admin" only adds the "Administrator" label; the theme (colours, cards, buttons) is shared by all three dashboards.
export default function DashboardLayout({ title, links, children, variant }) {
  const admin = variant === "admin";
  const { auth, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const profile = auth?.profile || {};
  const displayName = profile.fullName || (auth?.role === "admin" ? "Admin" : "Account");
  const initial = displayName.trim().charAt(0).toUpperCase() || "A";

  const pageTitle = useMemo(() => {
    const flat = [];
    links.forEach((l) => {
      flat.push(l);
      if (l.children) flat.push(...l.children);
    });
    const match = flat
      .filter((l) => l.to && location.pathname.split("?")[0].startsWith(l.to.split("?")[0]) && l.to !== "/")
      .sort((a, b) => b.to.length - a.to.length)[0];
    return match?.label || "Dashboard";
  }, [location.pathname, links]);

  const doLogout = () => {
    logout();
    navigate("/");
  };

  const SidebarContent = (
    <>
      <div className="flex items-center gap-3 px-6 py-5 border-b border-cream/10 shrink-0">
        <img src={logo} className="h-10 w-10 object-contain" alt="AURRA" />
        <div>
          <p className="font-serif text-lg leading-none text-cream">AURRA</p>
          <p className="text-[10px] uppercase tracking-widest text-gold-300/80 mt-1">{title}</p>
        </div>
      </div>
      <nav className="flex-1 min-h-0 px-3 py-4 space-y-1 overflow-y-auto overflow-x-hidden no-scrollbar">
        {links.map((l) =>
          // Optional group heading (used by the Admin sidebar); other dashboards never pass one.
          // `hidden` links only supply the page title (for pages reached by a button, not the menu).
          l.hidden ? null : l.section ? (
            <p key={`section-${l.section}`} className="px-4 pt-5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-cream/40">{l.section}</p>
          ) : (
            <NavItem key={l.label} item={l} onNavigate={() => setDrawerOpen(false)} admin={admin} />
          )
        )}
      </nav>
      <button
        onClick={doLogout}
        className="m-4 shrink-0 flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-medium bg-cream/10 hover:bg-cream/20 text-cream transition-colors"
      >
        <Icon name="logout" className="w-4 h-4" />
        Logout
      </button>
    </>
  );

  return (
    <div className="min-h-screen flex bg-offwhite">
      <aside className="w-64 bg-teal-900 flex-col hidden lg:flex fixed inset-y-0 left-0 z-30 h-screen overflow-hidden">
        {SidebarContent}
      </aside>

      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div className="w-72 bg-teal-900 flex flex-col h-full overflow-hidden shadow-soft animate-[fadeIn_.2s_ease]">
            {SidebarContent}
          </div>
          <div className="flex-1 bg-teal-900/40 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
        </div>
      )}

      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between bg-cream/90 backdrop-blur border-b border-sage-100 px-4 md:px-8 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setDrawerOpen(true)} className="lg:hidden text-teal-900 shrink-0">
              <Icon name="menu" className="w-6 h-6" />
            </button>
            <h1 className="text-lg md:text-xl font-serif text-teal-900 truncate">{pageTitle}</h1>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:block text-right leading-tight">
              <span className="block text-sm font-medium text-teal-900">{displayName}</span>
              {admin && <span className="block text-[10px] uppercase tracking-widest text-teal-900/45">Administrator</span>}
            </span>
            <div className="w-9 h-9 rounded-full bg-teal-800 text-cream flex items-center justify-center text-sm font-semibold">
              {initial}
            </div>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-8 max-w-[1400px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
