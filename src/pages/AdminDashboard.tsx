import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ShieldCheck } from "lucide-react";
import PageBanner from "../components/PageBanner";
import DonationVerificationManager from "../components/DonationVerificationManager";
import { apiFetch } from "../lib/api";
import { useAuth } from "../context/AuthContext";

interface AdminOverview {
  users: { id: string; email: string; fullName: string; role: string; status: string; verified: boolean }[];
  bloodBanks: { id: string; name: string; licenseNo: string; city: string; verified: boolean }[];
  camps: { id: string; title: string; organizerName: string; city: string; verified: boolean }[];
  auditLogs: { id: string; actorEmail: string | null; action: string; targetType: string; details: string | null; createdAt: string }[];
}

export default function AdminDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = () => {
    if (!user || user.role !== "ADMIN") return;
    apiFetch<AdminOverview>("/api/admin/overview").then(setData).catch(() => {});
  };

  useEffect(() => {
    load();
  }, [user]);

  if (!user || user.role !== "ADMIN") {
    return (
      <main>
        <PageBanner title={t("admin.title")} subtitle={t("errors.authRequired")} />
        <div className="mx-auto max-w-md px-6 text-center">
          <Link to="/auth" className="btn-pill">{t("common.goToLogin")}</Link>
        </div>
      </main>
    );
  }

  const setUserStatus = async (id: string, status: string) => {
    await apiFetch(`/api/admin/users/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
    setMsg(`Status: ${status}`);
    load();
  };

  const verifyBank = async (id: string, verified: boolean) => {
    await apiFetch(`/api/admin/blood-banks/${id}/verify`, { method: "PATCH", body: JSON.stringify({ verified }) });
    setMsg(`${t("common.verified")}: ${verified}`);
    load();
  };

  const verifyCamp = async (id: string, verified: boolean) => {
    await apiFetch(`/api/admin/camps/${id}/verify`, { method: "PATCH", body: JSON.stringify({ verified }) });
    setMsg(`${t("common.verified")}: ${verified}`);
    load();
  };

  return (
    <main>
      <PageBanner title={t("admin.title")} subtitle={t("admin.sub")} />

      <div className="mx-auto -mt-8 max-w-6xl space-y-6 px-6">
        {msg && <div className="card p-4 text-xs font-bold text-emerald-800">{msg}</div>}

        <DonationVerificationManager verifierName={user.fullName} />

        <section className="card overflow-x-auto p-6">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <ShieldCheck size={18} className="text-crimson" /> {t("admin.title")}
          </h2>
          <table className="mt-3 w-full text-start text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: "var(--border)" }}>
                <th className="py-2">{t("donate.fullName")}</th>
                <th className="py-2">{t("donate.email")}</th>
                <th className="py-2">Role</th>
                <th className="py-2">Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data?.users.map((u) => (
                <tr key={u.id} className="border-b" style={{ borderColor: "var(--border)" }}>
                  <td className="py-2 font-bold">{u.fullName}</td>
                  <td className="py-2">{u.email}</td>
                  <td className="py-2">{u.role}</td>
                  <td className="py-2 font-bold">{u.status}</td>
                  <td className="flex gap-2 py-2">
                    <button onClick={() => setUserStatus(u.id, "ACTIVE")} className="rounded border px-2 py-0.5 hover:bg-emerald-50">Active</button>
                    <button onClick={() => setUserStatus(u.id, "FLAGGED")} className="rounded border px-2 py-0.5 hover:bg-amber-50">Flag</button>
                    <button onClick={() => setUserStatus(u.id, "SUSPENDED")} className="rounded border px-2 py-0.5 hover:bg-red-50">Suspend</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="card p-6">
            <h2 className="text-lg font-extrabold">{t("dashboard.verifiedBanks")}</h2>
            <ul className="mt-3 space-y-2 text-xs">
              {data?.bloodBanks.map((b) => (
                <li key={b.id} className="flex items-center justify-between rounded-xl border p-3" style={{ borderColor: "var(--border)" }}>
                  <div>
                    <p className="font-bold">{b.name}</p>
                    <p style={{ color: "var(--muted)" }}>{b.licenseNo} · {b.city}</p>
                  </div>
                  <button
                    onClick={() => verifyBank(b.id, !b.verified)}
                    className={`rounded-full px-3 py-1 font-bold ${b.verified ? "bg-emerald-100 text-emerald-800" : "bg-crimson text-white"}`}
                  >
                    {b.verified ? t("common.verified") : t("common.pendingVerification")}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="card p-6">
            <h2 className="text-lg font-extrabold">{t("sidebar.camps")}</h2>
            <ul className="mt-3 space-y-2 text-xs">
              {data?.camps.map((c) => (
                <li key={c.id} className="flex items-center justify-between rounded-xl border p-3" style={{ borderColor: "var(--border)" }}>
                  <div>
                    <p className="font-bold">{c.title}</p>
                    <p style={{ color: "var(--muted)" }}>{c.organizerName} · {c.city}</p>
                  </div>
                  <button
                    onClick={() => verifyCamp(c.id, !c.verified)}
                    className={`rounded-full px-3 py-1 font-bold ${c.verified ? "bg-emerald-100 text-emerald-800" : "bg-crimson text-white"}`}
                  >
                    {c.verified ? t("common.verified") : t("common.pendingVerification")}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="card p-6">
          <h2 className="text-lg font-extrabold">Audit Logs</h2>
          <ul className="mt-3 max-h-72 space-y-1.5 overflow-y-auto text-xs">
            {data?.auditLogs.map((log) => (
              <li key={log.id} className="rounded-xl border px-3 py-2" style={{ borderColor: "var(--border)" }}>
                <span className="font-bold text-crimson">{log.action}</span> · {log.targetType} · {log.actorEmail || "system"} ·{" "}
                <span style={{ color: "var(--muted)" }}>{log.details} ({new Date(log.createdAt).toLocaleString()})</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
