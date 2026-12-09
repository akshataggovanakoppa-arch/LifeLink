import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { Siren, ShieldAlert, PhoneCall, RefreshCw, Activity } from "lucide-react";
import { useTranslation } from "react-i18next";
import PageBanner from "../components/PageBanner";
import BloodGroupPicker from "../components/BloodGroupPicker";
import { BLOOD_COMPONENTS, BloodGroup } from "../lib/blood";
import { apiFetch } from "../lib/api";
import { useAuth } from "../context/AuthContext";

interface MatchSource {
  sourceType: "BLOOD_BANK" | "DONOR";
  id: string;
  name: string;
  bloodGroup: string;
  component?: string;
  unitsAvailable?: number;
  city: string;
  district: string;
  verified: boolean;
  distanceKm: number;
  score: number;
  explanation: string;
  contactMasked: string;
  isDemo: boolean;
}

export default function Request() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [patientRef, setPatientRef] = useState("");
  const [group, setGroup] = useState<BloodGroup | "">("");
  const [component, setComponent] = useState<(typeof BLOOD_COMPONENTS)[number]>("Whole Blood");
  const [units, setUnits] = useState(1);
  const [hospitalName, setHospitalName] = useState("");
  const [hospitalAddress, setHospitalAddress] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [priority, setPriority] = useState<"CRITICAL" | "HIGH" | "PLANNED">("CRITICAL");
  const [requiredBy, setRequiredBy] = useState(() => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 16));
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [radiusKm, setRadiusKm] = useState(25);
  const [notifyLimit, setNotifyLimit] = useState(15);

  const [createdId, setCreatedId] = useState<string | null>(null);
  const [requestCode, setRequestCode] = useState<string | null>(null);
  const [matches, setMatches] = useState<MatchSource[]>([]);
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [disclaimer, setDisclaimer] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!group) return;
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{
        request: { id: string; requestCode: string };
        matching: { matches: MatchSource[]; disclaimer: string };
      }>("/api/requests", {
        method: "POST",
        body: JSON.stringify({
          patientRef,
          bloodGroup: group,
          component,
          units,
          hospitalName,
          hospitalAddress,
          city,
          district,
          priority,
          requiredBy,
          contactName,
          contactPhone,
          notes,
          radiusKm,
          notifyLimit,
        }),
      });
      setCreatedId(res.request.id);
      setRequestCode(res.request.requestCode);
      setMatches(res.matching.matches);
      setDisclaimer(res.matching.disclaimer);
      setExcludedIds([]);
    } catch (err) {
      setError((err as Error).message || t("errors.generic"));
    } finally {
      setBusy(false);
    }
  };

  const findBackupSources = async (excludeId: string, sourceType: "BLOOD_BANK" | "DONOR") => {
    if (!createdId) return;
    const nextExcluded = [...excludedIds, excludeId];
    setExcludedIds(nextExcluded);
    const q = sourceType === "BLOOD_BANK" ? `excludeBankId=${nextExcluded.join(",")}` : `excludeDonorId=${nextExcluded.join(",")}`;
    const res = await apiFetch<{ matches: MatchSource[]; disclaimer: string }>(`/api/requests/${createdId}/backups?${q}`);
    setMatches(res.matches);
  };

  const steps = ["w1", "w2", "w3", "w4"] as const;

  return (
    <main>
      <PageBanner
        title={t("request.title")}
        subtitle={t("request.sub")}
        badge={
          <span
            className="inline-block rounded-full border px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-crimson"
            style={{ background: "var(--card)", borderColor: "var(--border)" }}
          >
            {t("request.badge")}
          </span>
        }
      />

      <div className="mx-auto -mt-8 grid max-w-6xl gap-6 px-6 lg:grid-cols-[1.6fr_1fr]">
        <form onSubmit={submit} className="card p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2.5 text-2xl font-extrabold">
              <Siren className="text-crimson" size={24} aria-hidden /> {t("request.details")}
            </h2>
            {!user && (
              <Link to="/auth?next=/request" className="text-xs font-bold text-crimson hover:underline">
                {t("nav.login")}
              </Link>
            )}
          </div>

          {error && <div className="mt-4 rounded-2xl border border-red-300 bg-red-50 p-3 text-sm font-semibold text-red-800">{error}</div>}

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="patient" className="label">{t("request.patient")}</label>
              <input id="patient" required className="field" value={patientRef} onChange={(e) => setPatientRef(e.target.value)} />
            </div>
            <div>
              <label htmlFor="component" className="label">{t("request.component")}</label>
              <select id="component" className="field" value={component} onChange={(e) => setComponent(e.target.value as (typeof BLOOD_COMPONENTS)[number])}>
                {BLOOD_COMPONENTS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          <div className="mt-5">
            <span className="label">{t("request.group")}</span>
            <BloodGroupPicker value={group} onChange={setGroup} label={t("request.group")} />
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="hospital" className="label">{t("request.hospital")}</label>
              <input id="hospital" required className="field" value={hospitalName} onChange={(e) => setHospitalName(e.target.value)} />
            </div>
            <div>
              <label htmlFor="hosp-addr" className="label">{t("request.hospitalAddress")}</label>
              <input id="hosp-addr" required className="field" value={hospitalAddress} onChange={(e) => setHospitalAddress(e.target.value)} />
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="req-city" className="label">{t("common.city")}</label>
              <input id="req-city" required className="field" value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
            <div>
              <label htmlFor="req-dist" className="label">{t("common.district")}</label>
              <input id="req-dist" required className="field" value={district} onChange={(e) => setDistrict(e.target.value)} />
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-[120px_1fr]">
            <div>
              <label htmlFor="units" className="label">{t("request.units")}</label>
              <input id="units" type="number" min={1} max={20} className="field" value={units} onChange={(e) => setUnits(Number(e.target.value))} />
            </div>
            <div>
              <span className="label">{t("request.urgency")}</span>
              <div role="radiogroup" className="grid grid-cols-3 gap-2.5">
                {(
                  [
                    { id: "CRITICAL", label: t("request.critical") },
                    { id: "HIGH", label: t("request.h24") },
                    { id: "PLANNED", label: t("request.planned") },
                  ] as const
                ).map((u) => {
                  const on = priority === u.id;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setPriority(u.id)}
                      className={`min-h-[46px] rounded-[14px] border px-2 py-3 text-[13px] font-bold transition-[background-color,border-color,color,transform] active:scale-[0.97] ${
                        on ? "border-crimson bg-crimson text-white shadow-pill" : "hover:border-crimson"
                      }`}
                      style={on ? undefined : { background: "var(--input)", borderColor: "var(--border)" }}
                    >
                      {u.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="by" className="label">{t("request.by")}</label>
              <input id="by" type="datetime-local" required className="field" value={requiredBy} onChange={(e) => setRequiredBy(e.target.value)} />
            </div>
            <div>
              <label htmlFor="radius" className="label">{t("request.radius")}</label>
              <input id="radius" type="number" min={5} max={150} className="field" value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))} />
            </div>
            <div>
              <label htmlFor="limit" className="label">{t("request.limit")}</label>
              <input id="limit" type="number" min={1} max={50} className="field" value={notifyLimit} onChange={(e) => setNotifyLimit(Number(e.target.value))} />
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="contact" className="label">{t("request.contact")}</label>
              <input id="contact" required className="field" value={contactName} onChange={(e) => setContactName(e.target.value)} />
            </div>
            <div>
              <label htmlFor="phone" className="label">{t("request.phone")}</label>
              <input id="phone" type="tel" inputMode="tel" required className="field" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
            </div>
          </div>

          <div className="mt-5">
            <label htmlFor="notes" className="label">{t("request.notes")}</label>
            <textarea id="notes" rows={2} className="field" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          <button type="submit" disabled={!group || busy} className="btn-pill mt-6 disabled:cursor-not-allowed disabled:opacity-50">
            <Siren size={18} aria-hidden /> {busy ? t("request.submitting") : t("request.submit")}
          </button>
        </form>

        <aside className="space-y-5">
          <div className="flex gap-3 rounded-[24px] border p-5" style={{ background: "var(--brand-soft)", borderColor: "var(--border-strong)", color: "var(--ink)" }}>
            <ShieldAlert className="mt-0.5 shrink-0 text-crimson" size={18} aria-hidden />
            <p className="text-[13px] leading-6">{t("request.warning")}</p>
          </div>

          <div className="card p-6">
            <h3 className="flex items-center gap-2.5 text-lg font-extrabold">
              <PhoneCall size={18} strokeWidth={1.9} className="shrink-0 text-crimson" aria-hidden />
              {t("request.wait")}
            </h3>
            <ol className="mt-3 space-y-2 text-[13px] leading-6" style={{ color: "var(--muted)" }}>
              {steps.map((s, i) => (
                <li key={s}>{i + 1}. {t(`request.${s}`)}</li>
              ))}
            </ol>
          </div>
        </aside>
      </div>

      {createdId && (
        <section className="mx-auto mt-10 max-w-6xl px-6" aria-live="polite">
          <div className="card p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-crimson">
                  {t("request.created")}: {requestCode}
                </p>
                <h2 className="text-2xl font-extrabold">{t("request.matchTitle")}</h2>
                <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>{disclaimer}</p>
              </div>
              <Link to={`/tracker/${createdId}`} className="btn-pill">
                <Activity size={16} /> {t("request.openTracker")}
              </Link>
            </div>

            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {matches.map((m) => (
                <li
                  key={`${m.sourceType}-${m.id}-${m.component || ""}`}
                  className="card-inset flex flex-col justify-between gap-3 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-crimson text-sm font-extrabold text-white tabular-nums">
                        {m.bloodGroup}
                      </span>
                      <div>
                        <p className="text-[15px] font-bold">{m.name}</p>
                        <p className="text-xs font-semibold text-crimson tabular-nums">{m.sourceType.replace("_", " ")} · Score {m.score}</p>
                        <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>{m.explanation}</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono tabular-nums">{m.contactMasked}</span>
                    <button
                      type="button"
                      onClick={() => findBackupSources(m.id, m.sourceType)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-full border px-3.5 py-1.5 font-bold transition-colors hover:bg-crimson-soft"
                      style={{ borderColor: "var(--border)" }}
                    >
                      <RefreshCw size={12} /> {t("request.backupBtn")}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </main>
  );
}
