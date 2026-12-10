import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from "chart.js";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import { AlertTriangle, Download } from "lucide-react";
import PageBanner from "../components/PageBanner";
import { apiFetch, apiUrl, getStoredToken } from "../lib/api";
import { useAuth } from "../context/AuthContext";

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, ArcElement, Tooltip, Legend);

interface AnalyticsData {
  bloodGroupDistribution: { bloodGroup: string; donors: number; units: number; requests: number }[];
  districtDistribution: { district: string; count: number }[];
  monthlyRegistrations: { month: string; donors: number; requests: number; fulfilled: number }[];
  campParticipation: { title: string; city: string; participants: number }[];
  shortageWarnings: {
    bloodGroup: string;
    confirmedUnits: number;
    recentDemand: number;
    projectedDemand: number;
    riskLevel: "CONFIRMED_LOW" | "PREDICTED_RISK" | "HEALTHY";
    note: string;
  }[];
}

export default function Analytics() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    apiFetch<AnalyticsData>("/api/analytics").then(setData).catch(() => {});
  }, []);

  const downloadCsv = async () => {
    const token = getStoredToken();
    const res = await fetch(apiUrl("/api/analytics/export"), {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lifelink-shortage-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main>
      <PageBanner title={t("analytics.title")} subtitle={t("analytics.sub")} />

      <div className="mx-auto -mt-8 max-w-6xl space-y-6 px-6">
        <section className="card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <AlertTriangle size={18} className="text-crimson" /> {t("analytics.warningTitle")}
            </h2>
            {user && ["ADMIN", "BLOOD_BANK"].includes(user.role) && (
              <button onClick={downloadCsv} className="btn-pill !px-4 !py-2 !text-xs">
                <Download size={14} /> {t("analytics.exportCsv")}
              </button>
            )}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {data?.shortageWarnings.map((w) => {
              const badge =
                w.riskLevel === "CONFIRMED_LOW"
                  ? "bg-red-100 text-red-800"
                  : w.riskLevel === "PREDICTED_RISK"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-emerald-100 text-emerald-800";
              return (
                <div key={w.bloodGroup} className="rounded-2xl border p-4 text-xs" style={{ borderColor: "var(--border)" }}>
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-extrabold text-crimson">{w.bloodGroup}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badge}`}>
                      {w.riskLevel.replace("_", " ")}
                    </span>
                  </div>
                  <p className="mt-2 font-semibold">{w.confirmedUnits}u / {w.projectedDemand}u</p>
                  <p className="mt-1" style={{ color: "var(--muted)" }}>{w.note}</p>
                </div>
              );
            })}
          </div>
        </section>

        {data && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card p-6">
              <h3 className="mb-3 text-base font-extrabold">{t("dashboard.stockTitle")}</h3>
              <Bar
                data={{
                  labels: data.bloodGroupDistribution.map((b) => b.bloodGroup),
                  datasets: [
                    { label: t("common.units"), data: data.bloodGroupDistribution.map((b) => b.units), backgroundColor: "#C0161F" },
                    { label: t("dashboard.totalDonors"), data: data.bloodGroupDistribution.map((b) => b.donors), backgroundColor: "#0F766E" },
                  ],
                }}
              />
            </div>

            <div className="card p-6">
              <h3 className="mb-3 text-base font-extrabold">{t("dashboard.recentTitle")}</h3>
              <Line
                data={{
                  labels: data.monthlyRegistrations.map((m) => m.month),
                  datasets: [
                    { label: t("dashboard.totalDonors"), data: data.monthlyRegistrations.map((m) => m.donors), borderColor: "#C0161F" },
                    { label: t("dashboard.activeRequests"), data: data.monthlyRegistrations.map((m) => m.requests), borderColor: "#1D4ED8" },
                    { label: t("dashboard.fulfilledRequests"), data: data.monthlyRegistrations.map((m) => m.fulfilled), borderColor: "#0F766E" },
                  ],
                }}
              />
            </div>

            <div className="card p-6">
              <h3 className="mb-3 text-base font-extrabold">{t("common.district")}</h3>
              <Doughnut
                data={{
                  labels: data.districtDistribution.map((d) => d.district),
                  datasets: [
                    {
                      data: data.districtDistribution.map((d) => d.count),
                      backgroundColor: ["#C0161F", "#0F766E", "#1D4ED8", "#D97706", "#7C3AED"],
                    },
                  ],
                }}
              />
            </div>

            <div className="card p-6">
              <h3 className="mb-3 text-base font-extrabold">{t("sidebar.camps")}</h3>
              <Bar
                data={{
                  labels: data.campParticipation.map((c) => c.city),
                  datasets: [
                    { label: t("sidebar.camps"), data: data.campParticipation.map((c) => c.participants), backgroundColor: "#9E1019" },
                  ],
                }}
              />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
