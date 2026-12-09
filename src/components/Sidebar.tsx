import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Activity,
  Award,
  BarChart3,
  Bot,
  Building2,
  CalendarHeart,
  ClipboardCheck,
  CreditCard,
  Droplets,
  FileCheck2,
  HeartHandshake,
  Hospital,
  LayoutDashboard,
  Map,
  Radio,
  Search,
  ShieldCheck,
  Siren,
  UserCircle,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth();
  const { t } = useTranslation();

  const sections = [
    {
      title: t("sidebar.portalTitle"),
      items: [
        { to: "/dashboard", label: t("sidebar.dashboard"), icon: LayoutDashboard },
        { to: "/request", label: t("sidebar.request"), icon: Siren },
        { to: "/donors", label: t("sidebar.donors"), icon: Search },
        { to: "/map", label: t("sidebar.map"), icon: Map },
        { to: "/availability", label: t("sidebar.availability"), icon: Droplets },
        { to: "/hospitals", label: t("sidebar.hospitals"), icon: Hospital },
        { to: "/tracker", label: t("sidebar.tracker"), icon: Activity },
        { to: "/donor-circle", label: t("sidebar.donorCircle"), icon: Radio },
      ],
    },
    {
      title: t("sidebar.donorsTitle"),
      items: [
        { to: "/donate", label: t("sidebar.donate"), icon: HeartHandshake },
        { to: "/donation-history", label: "Donation History", icon: FileCheck2 },
        { to: "/donor-card", label: t("sidebar.donorCard"), icon: CreditCard },
        { to: "/hemo-heroes", label: t("sidebar.hemoHeroes"), icon: Award },
        { to: "/eligibility", label: t("sidebar.eligibility"), icon: ClipboardCheck },
        { to: "/camps", label: t("sidebar.camps"), icon: CalendarHeart },
        { to: "/assistant", label: t("sidebar.assistant"), icon: Bot },
      ],
    },
    {
      title: t("sidebar.opsTitle"),
      items: [
        { to: "/blood-bank", label: t("sidebar.bloodBank"), icon: Building2, roles: ["BLOOD_BANK", "ADMIN"] },
        { to: "/analytics", label: t("sidebar.analytics"), icon: BarChart3 },
        { to: "/profile", label: t("sidebar.profile"), icon: UserCircle },
        { to: "/admin", label: t("sidebar.admin"), icon: ShieldCheck, roles: ["ADMIN"] },
      ],
    },
  ];

  return (
    <aside className="w-full space-y-5 lg:w-64 lg:shrink-0" data-no-read="true">
      <div className="card p-4">
        {sections.map((section) => {
          const visibleItems = section.items.filter(
            (item) => !("roles" in item && item.roles) || (user && item.roles!.includes(user.role))
          );
          if (visibleItems.length === 0) return null;
          return (
            <div key={section.title} className="mb-4 last:mb-0">
              <p className="px-3 pb-1.5 text-[11px] font-extrabold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                {section.title}
              </p>
              <nav className="space-y-1">
                {visibleItems.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-semibold transition ${
                        isActive ? "bg-crimson text-white shadow-pill" : "hover:bg-crimson-soft/70"
                      }`
                    }
                  >
                    <Icon size={16} aria-hidden />
                    <span>{label}</span>
                  </NavLink>
                ))}
              </nav>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
