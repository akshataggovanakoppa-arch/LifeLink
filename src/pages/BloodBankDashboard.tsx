import { FormEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, Building2, CheckCircle2, PlusCircle } from "lucide-react";
import { Link } from "react-router-dom";
import PageBanner from "../components/PageBanner";
import DonationVerificationManager from "../components/DonationVerificationManager";
import { apiFetch } from "../lib/api";
import { BLOOD_COMPONENTS, BLOOD_GROUPS, BloodGroup } from "../lib/blood";
import { useAuth } from "../context/AuthContext";

interface BankData {
  bank: {
    id: string;
    name: string;
    city: string;
    verified: boolean;
    inventory: { id: string; bloodGroup: string; component: string; units: number; expiresAt: string; updatedAt: string }[];
  };
  lowStockAlerts: { id: string; bloodGroup: string; component: string; units: number }[];
  expiringAlerts: { id: string; bloodGroup: string; component: string; expiresAt: string }[];
}

export default function BloodBankDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [data, setData] = useState<BankData | null>(null);
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>("O+");
  const [component, setComponent] = useState<(typeof BLOOD_COMPONENTS)[number]>("Whole Blood");
  const [units, setUnits] = useState(5);
  const [expiresAt, setExpiresAt] = useState(() => new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10));
  const [donorCode, setDonorCode] = useState("LL-D1001");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = () => {
    if (!user || !["BLOOD_BANK", "ADMIN"].includes(user.role)) return;
    apiFetch<BankData>("/api/blood-banks/my-bank")
      .then(setData)
      .catch((e) => setErr((e as Error).message));
  };

  useEffect(() => {
    load();
  }, [user]);

  if (!user || !["BLOOD_BANK", "ADMIN"].includes(user.role)) {
    return (
      <main>
        <PageBanner title={t("bloodBank.title")} subtitle={t("bloodBank.staffOnly")} />
        <div className="mx-auto max-w-md px-6 text-center">
          <Link to="/auth" className="btn-pill">{t("common.goToLogin")}</Link>
        </div>
      </main>
    );
  }

  const updateInventory = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    try {
      await apiFetch("/api/blood-banks/inventory", {
        method: "PUT",
        body: JSON.stringify({ bloodGroup, component, units, expiresAt }),
      });
      setMsg(t("success.inventoryUpdated"));
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const recordDonation = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    try {
      await apiFetch<{ totalDonations: number }>("/api/blood-banks/donations", {
        method: "POST",
        body: JSON.stringify({ donorCode, component, units: 1 }),
      });
      setMsg(t("success.donationRecorded"));
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <main>
      <PageBanner title={data?.bank.name || t("bloodBank.title")} subtitle={t("bloodBank.sub")} />

      <div className="mx-auto -mt-8 max-w-6xl space-y-6 px-6">
        {msg && <div className="card p-4 text-xs font-bold text-emerald-800">{msg}</div>}
        {err && <div className="card p-4 text-xs font-bold text-red-700">{err}</div>}

        <div className="grid gap-4 md:grid-cols-2">
          <div className="card p-5">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-crimson">
              <AlertTriangle size={16} /> {t("bloodBank.lowStock")} ({data?.lowStockAlerts.length || 0})
            </h2>
            <ul className="mt-2 space-y-1 text-xs">
              {data?.lowStockAlerts.map((i) => (
                <li key={i.id}>{i.bloodGroup} ({i.component}): <strong>{i.units} {t("common.units")}</strong></li>
              ))}
            </ul>
          </div>
          <div className="card p-5">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-amber-700">
              <AlertTriangle size={16} /> {t("bloodBank.expiring")} ({data?.expiringAlerts.length || 0})
            </h2>
            <ul className="mt-2 space-y-1 text-xs">
              {data?.expiringAlerts.map((i) => (
                <li key={i.id}>{i.bloodGroup} ({i.component}) — {new Date(i.expiresAt).toLocaleDateString()}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={updateInventory} className="card space-y-4 p-6">
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <Building2 size={18} className="text-crimson" /> {t("bloodBank.updateInventory")}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">{t("common.bloodGroup")}</label>
                <select className="field" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}>
                  {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div>
                <label className="label">{t("common.component")}</label>
                <select className="field" value={component} onChange={(e) => setComponent(e.target.value as typeof component)}>
                  {BLOOD_COMPONENTS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="label">{t("bloodBank.unitsAvailable")}</label>
                <input type="number" min={0} max={500} className="field" value={units} onChange={(e) => setUnits(Number(e.target.value))} />
              </div>
              <div>
                <label className="label">{t("bloodBank.expiryDate")}</label>
                <input type="date" className="field" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
              </div>
            </div>
            <button type="submit" className="btn-pill">{t("bloodBank.saveStock")}</button>
          </form>

          <form onSubmit={recordDonation} className="card space-y-4 p-6">
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <PlusCircle size={18} className="text-crimson" /> {t("bloodBank.recordDonation")}
            </h2>
            <div>
              <label className="label">{t("bloodBank.donorCode")}</label>
              <input className="field" value={donorCode} onChange={(e) => setDonorCode(e.target.value)} />
            </div>
            <button type="submit" className="btn-pill">
              <CheckCircle2 size={16} /> {t("bloodBank.recordBtn")}
            </button>
          </form>
        </div>

        <DonationVerificationManager verifierName={data?.bank.name || user.fullName} />

        <section className="card overflow-x-auto p-6">
          <h2 className="text-lg font-extrabold">{t("bloodBank.inventoryTable")}</h2>
          <table className="mt-4 w-full text-left text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: "var(--border)" }}>
                <th className="py-2">{t("common.bloodGroup")}</th>
                <th className="py-2">{t("common.component")}</th>
                <th className="py-2">{t("common.units")}</th>
                <th className="py-2">{t("bloodBank.expiryDate")}</th>
              </tr>
            </thead>
            <tbody>
              {data?.bank.inventory.map((inv) => (
                <tr key={inv.id} className="border-b" style={{ borderColor: "var(--border)" }}>
                  <td className="py-2 font-extrabold text-crimson">{inv.bloodGroup}</td>
                  <td className="py-2">{inv.component}</td>
                  <td className="py-2 font-bold">{inv.units}</td>
                  <td className="py-2">{new Date(inv.expiresAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </main>
  );
}
