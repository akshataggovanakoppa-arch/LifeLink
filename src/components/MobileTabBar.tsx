import { useState } from "react";
import { NavLink } from "react-router-dom";
import { Home, LayoutDashboard, LayoutGrid, Search, Siren, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import Sidebar from "./Sidebar";

export default function MobileTabBar() {
  const { t } = useTranslation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const tabClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10px] font-bold active:scale-95 ${
      isActive ? "text-crimson" : ""
    }`;

  return (
    <>
      {drawerOpen && (
        <div
          className="fixed inset-0 z-[1200] flex flex-col justify-end bg-black/50 backdrop-blur-sm lg:hidden print:hidden"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="max-h-[82vh] overflow-y-auto rounded-t-[28px] p-4 shadow-2xl"
            style={{ background: "var(--bg)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full" style={{ background: "var(--border-strong)" }} />
            <div className="mb-3 flex items-center justify-between px-2">
              <h2 className="text-base font-extrabold">{t("brand.name")} — {t("brand.tag")}</h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-10 w-10 items-center justify-center rounded-full border"
                style={{ borderColor: "var(--border)" }}
              >
                <X size={18} />
              </button>
            </div>
            <Sidebar onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}

      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-[1100] border-t px-2 py-1 backdrop-blur-xl lg:hidden print:hidden"
        style={{
          background: "var(--glass)",
          borderColor: "var(--border)",
          paddingBottom: "max(0.25rem, env(safe-area-inset-bottom))",
        }}
        data-no-read="true"
      >
        <div className="mx-auto flex max-w-lg items-center justify-around">
          <NavLink to="/" end className={tabClass}>
            <Home size={19} aria-hidden />
            <span className="truncate">{t("nav.home")}</span>
          </NavLink>
          <NavLink to="/dashboard" className={tabClass}>
            <LayoutDashboard size={19} aria-hidden />
            <span className="truncate">{t("nav.dashboard")}</span>
          </NavLink>
          <NavLink
            to="/request"
            className="mx-1 flex min-h-[44px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl bg-crimson px-2 py-1.5 text-[10px] font-extrabold text-white shadow-pill active:scale-95"
          >
            <Siren size={19} aria-hidden />
            <span className="truncate">{t("sos.label")}</span>
          </NavLink>
          <NavLink to="/donors" className={tabClass}>
            <Search size={19} aria-hidden />
            <span className="truncate">{t("nav.donors")}</span>
          </NavLink>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10px] font-bold active:scale-95"
            style={{ color: drawerOpen ? "var(--brand)" : "var(--ink)" }}
          >
            <LayoutGrid size={19} aria-hidden />
            <span>Menu</span>
          </button>
        </div>
      </nav>
    </>
  );
}
