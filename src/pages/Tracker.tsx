import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Activity, CheckCircle2, Clock, Radio, RefreshCw } from "lucide-react";
import PageBanner from "../components/PageBanner";
import { apiFetch } from "../lib/api";
import { REQUEST_STAGES } from "../lib/blood";
import { useAuth } from "../context/AuthContext";

interface StageLog {
  id: string;
  stage: string;
  note: string | null;
  actorName: string | null;
  createdAt: string;
}

interface CircleAlert {
  id: string;
  response: string;
  distanceKm: number;
  note: string | null;
  donor: { donorCode: string; fullName: string; bloodGroup: string; city: string; verified: boolean };
}

interface BloodRequestItem {
  id: string;
  requestCode: string;
  patientRef: string;
  bloodGroup: string;
  component: string;
  units: number;
  hospitalName: string;
  city: string;
  district: string;
  priority: string;
  status: string;
  radiusKm: number;
  isDemo: boolean;
  stageHistory: StageLog[];
  circleAlerts: CircleAlert[];
}

export default function Tracker() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { user } = useAuth();
  const [requests, setRequests] = useState<BloodRequestItem[]>([]);
  const [active, setActive] = useState<BloodRequestItem | null>(null);
  const [backups, setBackups] = useState<{ id: string; name: string; sourceType: string; bloodGroup: string; distanceKm: number; explanation: string }[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadAll = async () => {
    const res = await apiFetch<{ requests: BloodRequestItem[] }>("/api/requests");
    setRequests(res.requests);
    const target = id ? res.requests.find((r) => r.id === id || r.requestCode === id) : res.requests[0];
    if (target) {
      setActive(target);
      apiFetch<{ matches: typeof backups }>(`/api/requests/${target.id}/backups`)
        .then((b) => setBackups(b.matches.slice(0, 4)))
        .catch(() => {});
    }
  };

  useEffect(() => {
    loadAll();
  }, [id]);

  const triggerDonorCircle = async () => {
    if (!active) return;
    const res = await apiFetch<{ request: BloodRequestItem; notifiedCount: number }>(
      `/api/requests/${active.id}/trigger-circle`,
      { method: "POST", body: JSON.stringify({ radiusKm: active.radiusKm }) }
    );
    setActive(res.request);
    setStatusMsg(`${t("success.circleTriggered")} (${res.notifiedCount})`);
    loadAll();
  };

  const advanceStage = async (stage: string) => {
    if (!active) return;
    await apiFetch(`/api/requests/${active.id}/stage`, {
      method: "PATCH",
      body: JSON.stringify({ stage }),
    });
    setStatusMsg(`${t("success.stageUpdated")}: ${t(`tracker.stages.${stage}`)}`);
    loadAll();
  };

  const counts = active
    ? {
        available: active.circleAlerts.filter((a) => a.response === "AVAILABLE").length,
        unavailable: active.circleAlerts.filter((a) => a.response === "UNAVAILABLE").length,
        needInfo: active.circleAlerts.filter((a) => a.response === "NEED_INFO").length,
        pending: active.circleAlerts.filter((a) => a.response === "PENDING").length,
      }
    : null;

  return (
    <main>
      <PageBanner title={t("tracker.title")} subtitle={t("tracker.sub")} />

      <div className="mx-auto -mt-8 max-w-6xl space-y-6 px-6">
        <div className="flex flex-wrap items-center gap-2">
          {requests.map((r) => (
            <Link
              key={r.id}
              to={`/tracker/${r.id}`}
              className={`inline-flex min-h-[40px] items-center rounded-full px-4 py-2 text-xs font-bold tabular-nums transition-[background-color,border-color,color,transform] active:scale-[0.97] ${
                active?.id === r.id ? "bg-crimson text-white shadow-pill" : "card border hover:bg-crimson-soft"
              }`}
            >
              {r.requestCode} · {r.bloodGroup} ({r.units}u)
            </Link>
          ))}
        </div>

        {statusMsg && <div className="card p-3 text-xs font-bold text-emerald-800">{statusMsg}</div>}

        {active && (
          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <section className="card p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold uppercase text-crimson">{active.requestCode} · {active.priority}</p>
                  <h2 className="text-xl font-extrabold">
                    {active.units} {t("common.units")} {active.bloodGroup} ({active.component}) — {active.hospitalName}
                  </h2>
                </div>
                {user && (
                  <button onClick={triggerDonorCircle} className="btn-pill !px-4 !py-2 !text-xs">
                    <Radio size={14} /> {t("tracker.triggerCircle")}
                  </button>
                )}
              </div>

              <ol className="mt-6 space-y-3">
                {REQUEST_STAGES.map((stage) => {
                  const log = [...active.stageHistory].reverse().find((h) => h.stage === stage);
                  const reached = Boolean(log) || active.status === stage;
                  return (
                    <li
                      key={stage}
                      className="flex items-start justify-between gap-3 rounded-[16px] border p-3.5"
                      style={{
                        borderColor: reached ? "var(--brand)" : "var(--border)",
                        background: reached ? "var(--brand-soft)" : "transparent",
                      }}
                    >
                      <div className="flex items-start gap-3">
                        {reached ? (
                          <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-crimson" />
                        ) : (
                          <Clock size={18} className="mt-0.5 shrink-0 opacity-40" />
                        )}
                        <div>
                          <p className="text-sm font-extrabold">{t(`tracker.stages.${stage}`)}</p>
                          {log && (
                            <p className="text-xs" style={{ color: "var(--muted)" }}>
                              {log.note} · {new Date(log.createdAt).toLocaleString()}
                            </p>
                          )}
                        </div>
                      </div>
                      {user && !reached && (
                        <button
                          onClick={() => advanceStage(stage)}
                          className="min-h-[34px] rounded-full border px-3.5 py-1.5 text-[11px] font-bold transition-colors hover:bg-crimson-soft"
                          style={{ borderColor: "var(--border)" }}
                        >
                          {t("tracker.markStage")}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>

            <aside className="space-y-5">
              <div className="card p-6">
                <h3 className="flex items-center gap-2 text-base font-extrabold">
                  <Activity size={18} className="text-crimson" /> {t("tracker.circleResponses")}
                </h3>
                {counts && (
                  <div className="mt-3 grid grid-cols-2 gap-2 text-center text-xs font-bold">
                    <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-800">{t("donorCircle.available")}: {counts.available}</div>
                    <div className="rounded-xl bg-amber-50 p-2.5 text-amber-800">{t("donorCircle.needInfo")}: {counts.needInfo}</div>
                    <div className="rounded-xl bg-gray-100 p-2.5 text-gray-700">{t("common.pendingVerification")}: {counts.pending}</div>
                    <div className="rounded-xl bg-red-50 p-2.5 text-red-800">{t("donorCircle.unavailable")}: {counts.unavailable}</div>
                  </div>
                )}
                <ul className="mt-4 space-y-2 text-xs">
                  {active.circleAlerts.map((a) => (
                    <li key={a.id} className="rounded-xl border p-2.5" style={{ borderColor: "var(--border)" }}>
                      <div className="flex justify-between font-bold">
                        <span>{a.donor.donorCode} ({a.donor.bloodGroup}) · ~{a.distanceKm} {t("common.distance")}</span>
                        <span className="text-crimson">{a.response}</span>
                      </div>
                      {a.note && <p className="mt-1" style={{ color: "var(--muted)" }}>{a.note}</p>}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="card p-6">
                <h3 className="flex items-center gap-2 text-base font-extrabold">
                  <RefreshCw size={18} className="text-crimson" /> {t("tracker.backupTitle")}
                </h3>
                <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
                  {t("tracker.backupSub")}
                </p>
                <ul className="mt-3 space-y-2 text-xs">
                  {backups.map((b) => (
                    <li key={`${b.sourceType}-${b.id}`} className="rounded-xl border p-2.5" style={{ borderColor: "var(--border)" }}>
                      <p className="font-bold">{b.name} ({b.bloodGroup})</p>
                      <p style={{ color: "var(--muted)" }}>{b.explanation}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
