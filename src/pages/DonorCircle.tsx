import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Check, HelpCircle, Radio, X } from "lucide-react";
import PageBanner from "../components/PageBanner";
import { apiFetch } from "../lib/api";
import { useAuth } from "../context/AuthContext";

interface MyAlert {
  id: string;
  response: string;
  distanceKm: number;
  note: string | null;
  request: {
    id: string;
    requestCode: string;
    bloodGroup: string;
    component: string;
    units: number;
    hospitalName: string;
    city: string;
    priority: string;
  };
}

export default function DonorCircle() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [alerts, setAlerts] = useState<MyAlert[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const load = () => {
    if (!user) return;
    apiFetch<{ alerts: MyAlert[] }>("/api/requests/circle/my-alerts")
      .then((res) => setAlerts(res.alerts))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, [user]);

  const respond = async (alertId: string, response: "AVAILABLE" | "UNAVAILABLE" | "NEED_INFO") => {
    await apiFetch(`/api/requests/circle/${alertId}/respond`, {
      method: "POST",
      body: JSON.stringify({ response }),
    });
    setMsg(t("success.circleResponded"));
    load();
  };

  return (
    <main>
      <PageBanner title={t("donorCircle.title")} subtitle={t("donorCircle.sub")} />

      <div className="mx-auto -mt-8 max-w-4xl space-y-5 px-6">
        {!user && (
          <div className="card p-6 text-center">
            <p className="text-sm font-semibold">{t("donorCircle.signInHint")}</p>
            <div className="mt-4 flex justify-center gap-3">
              <Link to="/auth" className="btn-pill">{t("nav.loginRegister")}</Link>
              <Link to="/tracker" className="inline-flex items-center rounded-full border px-5 py-3 text-sm font-bold" style={{ borderColor: "var(--border)" }}>
                {t("sidebar.tracker")}
              </Link>
            </div>
          </div>
        )}

        {msg && <div className="card p-4 text-xs font-bold text-emerald-800">{msg}</div>}

        {user && alerts.length === 0 && (
          <div className="card p-6 text-center text-sm" style={{ color: "var(--muted)" }}>
            {t("donorCircle.noAlerts")}
          </div>
        )}

        {alerts.map((a) => (
          <div key={a.id} className="card p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-crimson">
                  <Radio size={14} /> {a.request.requestCode} · {a.request.priority}
                </p>
                <h2 className="mt-1 text-lg font-extrabold">
                  {a.request.units} {t("common.units")} {a.request.bloodGroup} ({a.request.component}) — {a.request.hospitalName}
                </h2>
                <p className="text-xs" style={{ color: "var(--muted)" }}>
                  {a.request.city} · ~{a.distanceKm} {t("common.distance")} · <strong>{a.response}</strong>
                </p>
              </div>
              <Link to={`/tracker/${a.request.id}`} className="text-xs font-bold text-crimson hover:underline">
                {t("sidebar.tracker")} &rarr;
              </Link>
            </div>

            <div className="mt-4 flex flex-wrap gap-2.5">
              <button onClick={() => respond(a.id, "AVAILABLE")} className="btn-pill !px-4 !py-2 !text-xs">
                <Check size={14} /> {t("donorCircle.available")}
              </button>
              <button
                onClick={() => respond(a.id, "NEED_INFO")}
                className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold hover:bg-crimson-soft"
                style={{ borderColor: "var(--border)" }}
              >
                <HelpCircle size={14} /> {t("donorCircle.needInfo")}
              </button>
              <button
                onClick={() => respond(a.id, "UNAVAILABLE")}
                className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold hover:bg-red-50"
                style={{ borderColor: "var(--border)" }}
              >
                <X size={14} /> {t("donorCircle.unavailable")}
              </button>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
