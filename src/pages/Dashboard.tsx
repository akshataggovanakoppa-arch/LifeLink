import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Activity, Building2, CheckCircle2, Droplets, HeartHandshake, Search, Siren, Users } from "lucide-react";
import PageBanner from "../components/PageBanner";
import { apiFetch } from "../lib/api";
import { useAuth } from "../context/AuthContext";

interface DashboardData {
  stats: {
    totalDonors: number;
    availableDonors: number;
    activeRequests: number;
    fulfilledRequests: number;
    verifiedBloodBanks: number;
  };
  bloodGroupStats: { bloodGroup: string; units: number }[];
  recentActivities: { id: string; title: string; status: string; priority: string; isDemo: boolean; createdAt: string }[];
}

export default function Dashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<DashboardData>("/api/dashboard")
      .then(setData)
      .catch((err) => setError((err as Error).message));
  }, []);

  const statCards = data
    ? [
        { label: t("dashboard.totalDonors"), value: data.stats.totalDonors, icon: Users },
        { label: t("dashboard.availableDonors"), value: data.stats.availableDonors, icon: HeartHandshake },
        { label: t("dashboard.activeRequests"), value: data.stats.activeRequests, icon: Siren },
        { label: t("dashboard.verifiedBanks"), value: data.stats.verifiedBloodBanks, icon: Building2 },
        { label: t("dashboard.fulfilledRequests"), value: data.stats.fulfilledRequests, icon: CheckCircle2 },
      ]
    : [];

  return (
    <main>
      <PageBanner
        title={user ? `${t("dashboard.welcome")}, ${user.fullName}` : t("dashboard.title")}
        subtitle={t("dashboard.sub")}
      />

      <div className="mx-auto -mt-8 max-w-6xl space-y-6 px-5 sm:px-6">
        <div className="flex flex-wrap justify-center gap-2.5">
          <Link to="/donors" className="btn-pill"><Search size={16} /> {t("nav.donors")}</Link>
          <Link to="/donate" className="btn-secondary"><HeartHandshake size={16} className="text-crimson" /> {t("nav.donate")}</Link>
          <Link to="/request" className="btn-secondary"><Siren size={16} className="text-crimson" /> {t("nav.request")}</Link>
          <Link to="/availability" className="btn-secondary"><Droplets size={16} className="text-crimson" /> {t("dashboard.findBanks")}</Link>
        </div>

        {error && <div className="card p-4 text-sm font-semibold text-red-700">{error}</div>}

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
          {statCards.map(({ label, value, icon: Icon }) => (
            <div key={label} className="card p-5">
              <div className="flex items-center justify-between">
                <span className="icon-chip !h-9 !w-9"><Icon size={16} /></span>
                <span className="tabular-nums text-2xl font-extrabold text-crimson">{value}</span>
              </div>
              <p className="mt-3 text-xs font-semibold" style={{ color: "var(--muted)" }}>{label}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="card p-6">
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <Droplets size={18} className="text-crimson" /> {t("dashboard.stockTitle")}
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {data?.bloodGroupStats.map((g) => (
                <div
                  key={g.bloodGroup}
                  className="card-inset p-3 text-center"
                >
                  <p className="tabular-nums text-lg font-extrabold text-crimson">{g.bloodGroup}</p>
                  <p className="tabular-nums text-xs font-semibold" style={{ color: "var(--muted)" }}>
                    {g.units} {t("common.units")}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="card p-6">
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <Activity size={18} className="text-crimson" /> {t("dashboard.recentTitle")}
            </h2>
            <ul className="mt-4 space-y-2.5">
              {data?.recentActivities.map((act) => (
                <li
                  key={act.id}
                  className="card-inset flex items-center justify-between gap-2 px-4 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <Link to={`/tracker/${act.id}`} className="block truncate font-bold hover:text-crimson">
                      {act.title}
                    </Link>
                  </div>
                  <span className="shrink-0 rounded-full bg-crimson px-2.5 py-1 text-[10px] font-bold text-white">
                    {t(`tracker.stages.${act.status}`, { defaultValue: act.status })}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}
