import { useState } from "react";
import { NavLink, Link } from "react-router-dom";
import { LogIn, Menu, Siren, UserCircle, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import Logo from "./Logo";
import LanguageSelect from "./LanguageSelect";
import AccessibilityMenu from "./AccessibilityMenu";
import NotificationBell from "./NotificationBell";
import Sidebar from "./Sidebar";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  const links = [
    { to: "/", label: t("nav.home"), end: true },
    { to: "/dashboard", label: t("nav.dashboard") },
    { to: "/donors", label: t("nav.donors") },
    { to: "/map", label: t("nav.map") },
    { to: "/donate", label: t("nav.donate") },
  ];

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex min-h-[40px] items-center whitespace-nowrap rounded-full px-2.5 py-1.5 text-[12.5px] font-semibold xl:px-3.5 xl:text-[13px] ${
      isActive ? "bg-crimson-soft text-crimson" : "hover:bg-crimson-soft/60"
    }`;

  return (
    <header className="fixed inset-x-0 top-0 z-[1100] px-3 pt-2.5 print:hidden sm:px-5 sm:pt-3">
      <div
        className="mx-auto flex max-w-7xl items-center justify-between gap-2 rounded-full border px-3.5 py-2 backdrop-blur-2xl sm:px-5"
        style={{
          background: "var(--glass)",
          borderColor: "var(--border)",
          boxShadow: "var(--shadow-elevated)",
        }}
      >
        <div className="shrink-0">
          <Logo />
        </div>

        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Main">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={linkClass}>
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="hidden items-center gap-1.5 sm:flex">
            <LanguageSelect />
            <AccessibilityMenu />
            <NotificationBell />
          </div>

          <Link
            to={user ? "/profile" : "/auth"}
            className="hidden min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold hover:bg-crimson-soft sm:inline-flex"
            style={{ borderColor: "var(--border-strong)" }}
          >
            {user ? <UserCircle size={15} className="text-crimson" /> : <LogIn size={15} className="text-crimson" />}
            <span>{user ? user.fullName.split(" ")[0] : t("nav.login")}</span>
          </Link>

          <Link to="/request" className="btn-pill !min-h-[40px] whitespace-nowrap !px-4 !py-1.5 !text-[13px]">
            <Siren size={15} aria-hidden />
            <span className="hidden sm:inline">{t("nav.request")}</span>
            <span className="sm:hidden">{t("sos.label")}</span>
          </Link>

          <button
            className="flex h-11 w-11 items-center justify-center rounded-full border lg:hidden"
            style={{ borderColor: "var(--border-strong)" }}
            aria-label="Menu"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="card mx-auto mt-2 max-h-[75vh] max-w-6xl overflow-y-auto p-3 lg:hidden">
          <div className="mb-3 flex flex-wrap items-center gap-2 sm:hidden">
            <LanguageSelect />
            <AccessibilityMenu />
            <NotificationBell />
          </div>
          <nav className="mb-3 flex flex-col gap-1" aria-label="Mobile">
            <NavLink to={user ? "/profile" : "/auth"} className={linkClass} onClick={() => setOpen(false)}>
              {user ? `${t("nav.profile")} (${user.role})` : t("nav.loginRegister")}
            </NavLink>
          </nav>
          <Sidebar onNavigate={() => setOpen(false)} />
        </div>
      )}
    </header>
  );
}
