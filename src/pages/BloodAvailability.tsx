import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Building2, Navigation, Search, ShieldCheck } from "lucide-react";
import PageBanner from "../components/PageBanner";
import { apiFetch } from "../lib/api";
import { BLOOD_GROUPS, BloodGroup } from "../lib/blood";

interface BankItem {
  id: string;
  name: string;
  licenseNo: string;
  isHospital: boolean;
  verified: boolean;
  state: string;
  district: string;
  city: string;
  address: string;
  phone: string;
  lat: number;
  lng: number;
  distanceKm: number;
  isDemo: boolean;
  inventory: { id: string; bloodGroup: string; component: string; units: number; expiresAt: string }[];
}

export default function BloodAvailability({ mode = "all" }: { mode?: "all" | "hospitals" }) {
  const { t } = useTranslation();
  const [banks, setBanks] = useState<BankItem[]>([]);
  const [bloodGroup, setBloodGroup] = useState<BloodGroup | "">("");
  const [city, setCity] = useState("");

  const load = async () => {
    const params = new URLSearchParams();
    if (bloodGroup) params.set("bloodGroup", bloodGroup);
    if (city) params.set("city", city);
    const res = await apiFetch<{ bloodBanks: BankItem[] }>(`/api/blood-banks/directory?${params}`);
    const list = mode === "hospitals" ? res.bloodBanks.filter((b) => b.isHospital) : res.bloodBanks;
    setBanks(list);
  };

  useEffect(() => {
    load();
  }, [mode]);

  return (
    <main>
      <PageBanner
        title={mode === "hospitals" ? t("availability.hospitalsTitle") : t("availability.banksTitle")}
        subtitle={mode === "hospitals" ? t("availability.hospitalsSub") : t("availability.banksSub")}
      />

      <div className="mx-auto -mt-8 max-w-6xl space-y-6 px-6">
        <div className="card flex flex-wrap items-center gap-3 p-5">
          <select className="field !w-48" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value as BloodGroup | "")}>
            <option value="">{t("common.allBloodGroups")}</option>
            {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
          <input className="field !w-56" placeholder={t("availability.filterCity")} value={city} onChange={(e) => setCity(e.target.value)} />
          <button onClick={load} className="btn-pill !py-2.5">
            <Search size={16} /> {t("common.filter")}
          </button>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {banks.map((b) => (
            <div key={b.id} className="card p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Building2 size={18} className="text-crimson" />
                    <h2 className="text-lg font-extrabold">{b.name}</h2>
                  </div>
                  <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
                    {b.address}, {b.city}, {b.district} · ~{b.distanceKm} {t("common.distance")} · {b.phone}
                  </p>
                </div>
                {b.verified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                    <ShieldCheck size={12} /> {t("common.verified")}
                  </span>
                )}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {b.inventory.map((inv) => (
                  <span
                    key={inv.id}
                    className="rounded-xl border px-3 py-1.5 text-xs font-bold"
                    style={{
                      borderColor: inv.units <= 3 ? "#FCA5A5" : "var(--border)",
                      background: inv.units <= 3 ? "#FEF2F2" : "var(--input)",
                    }}
                  >
                    <span className="text-crimson">{inv.bloodGroup}</span> · {inv.units} {t("common.units")} ({inv.component.split(" ")[0]})
                  </span>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between text-xs">
                <span style={{ color: "var(--muted)" }}>{t("availability.license")}: {b.licenseNo}</span>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-crimson hover:underline"
                >
                  <Navigation size={13} /> {t("common.directions")}
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
