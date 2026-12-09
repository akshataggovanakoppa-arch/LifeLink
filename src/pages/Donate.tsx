import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { HeartPulse, Stethoscope, CalendarCheck, CheckCircle2, LocateFixed, MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import PageBanner from "../components/PageBanner";
import BloodGroupPicker from "../components/BloodGroupPicker";
import { BloodGroup, calculateAgeFromDob } from "../lib/blood";
import { apiFetch } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { lookupApproximateIpLocation, lookupIndianPincode, reverseGeocodeCoords } from "../lib/locationApi";

const COUNTRY_CODES = [
  { code: "+91", name: "India" }, { code: "+1", name: "USA / Canada" }, { code: "+44", name: "UK" },
  { code: "+971", name: "UAE" }, { code: "+966", name: "Saudi Arabia" }, { code: "+34", name: "Spain" },
];

const COMMON_CONDITIONS = [
  "Diabetes",
  "Hypertension",
  "Asthma",
  "Heart Condition",
  "Recent Malaria / Dengue",
  "Thyroid Disorder",
];

export default function Donate() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [fullName, setFullName] = useState("");
  const [dob, setDob] = useState("1999-01-01");
  const [group, setGroup] = useState<BloodGroup | "">("");
  const [gender, setGender] = useState<"female" | "male" | "other" | "none">("none");
  const [heightCm, setHeightCm] = useState("168");
  const [weightKg, setWeightKg] = useState("65");
  const [selectedDiseases, setSelectedDiseases] = useState<string[]>([]);
  const [diseaseNotes, setDiseaseNotes] = useState("");
  const [noDiseases, setNoDiseases] = useState(true);

  const [countryCode, setCountryCode] = useState("+91");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [stateName, setStateName] = useState("Karnataka");
  const [district, setDistrict] = useState("");
  const [city, setCity] = useState("");
  const [locationArea, setLocationArea] = useState("");
  const [pincode, setPincode] = useState("");
  const [pinBusy, setPinBusy] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationMsg, setLocationMsg] = useState<string | null>(null);

  const [availability, setAvailability] = useState("AVAILABLE");
  const [lastDonationDate, setLastDonationDate] = useState("");
  const [donationHistory, setDonationHistory] = useState("");
  const [consent, setConsent] = useState(false);
  const [donorId, setDonorId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const computedAge = calculateAgeFromDob(dob);

  const toggleCondition = (cond: string) => {
    setNoDiseases(false);
    setSelectedDiseases((prev) =>
      prev.includes(cond) ? prev.filter((c) => c !== cond) : [...prev, cond]
    );
  };

  const selectNoneDiseases = () => {
    setNoDiseases(true);
    setSelectedDiseases([]);
    setDiseaseNotes("");
  };

  const detectLocation = () => {
    setLocationMsg(null);
    if (!("geolocation" in navigator)) {
      setLocationMsg(t("donate.locationUnavailable"));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        let lat = Number(pos.coords.latitude.toFixed(5));
        let lng = Number(pos.coords.longitude.toFixed(5));
        if (pos.coords.accuracy > 1000) {
          const ipLoc = await lookupApproximateIpLocation().catch(() => null);
          if (ipLoc?.city) {
            lat = ipLoc.lat;
            lng = ipLoc.lng;
          }
        }
        setCoords({ lat, lng });

        try {
          const data = await reverseGeocodeCoords(lat, lng);
          if (data.state) setStateName(data.state);
          if (data.district) setDistrict(data.district);
          if (data.city) setCity(data.city);
          if (data.area) setLocationArea(data.area);
          if (data.pincode) setPincode(data.pincode);
        } catch {
          /* keep GPS coords even if reverse-geocoding is offline */
        } finally {
          setLocating(false);
          setLocationMsg(`${t("donate.locationDetected")}: ${lat}, ${lng}`);
        }
      },
      () => {
        setLocating(false);
        setLocationMsg(t("donate.locationDenied"));
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const applyPincodeLookup = async () => {
    if (!/^\d{6}$/.test(pincode.trim())) {
      setLocationMsg("Enter a valid 6-digit Indian PIN code.");
      return;
    }
    setPinBusy(true);
    try {
      const res = await lookupIndianPincode(pincode.trim());
      if (res.state) setStateName(res.state);
      if (res.district) setDistrict(res.district);
      if (res.city) setCity(res.city);
      if (res.area) setLocationArea(res.area);
      setCoords({ lat: res.lat, lng: res.lng });
      setLocationMsg(`PIN ${res.pincode} verified: ${res.area}, ${res.district}, ${res.state}`);
    } catch (err) {
      setLocationMsg((err as Error).message || "Could not resolve PIN code.");
    } finally {
      setPinBusy(false);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!group || !consent) return;
    if (computedAge < 18) {
      setError(t("errors.under18"));
      return;
    }

    const compiledDiseases = noDiseases
      ? "None"
      : [...selectedDiseases, diseaseNotes.trim()].filter(Boolean).join(", ") || "None";

    setSubmitting(true);
    try {
      const res = await apiFetch<{ donor: { donorCode: string } }>("/api/donors/register", {
        method: "POST",
        body: JSON.stringify({
          fullName,
          dob,
          bloodGroup: group,
          gender,
          heightCm: Number(heightCm),
          weightKg: Number(weightKg),
          diseases: compiledDiseases,
          phone: `${countryCode} ${mobile}`.trim(),
          email: email || undefined,
          state: stateName,
          district,
          city,
          locationArea: locationArea || undefined,
          lat: coords?.lat,
          lng: coords?.lng,
          lastDonationDate: lastDonationDate || null,
          donationHistory,
          availability,
          emergencyConsent: consent,
        }),
      });
      setDonorId(res.donor.donorCode);
    } catch (err) {
      setError((err as Error).message || t("errors.generic"));
    } finally {
      setSubmitting(false);
    }
  };

  if (donorId) {
    return (
      <main>
        <PageBanner title={t("donate.successTitle")} subtitle={t("donate.successSub")} />
        <div className="mx-auto -mt-10 max-w-xl px-6">
          <div className="card p-8 text-center">
            <CheckCircle2 className="mx-auto text-crimson" size={44} aria-hidden />
            <p className="mt-4 text-sm" style={{ color: "var(--muted)" }}>{t("donate.donorId")}</p>
            <p className="text-3xl font-extrabold tracking-wider text-crimson">{donorId}</p>
            <h2 className="mt-6 text-lg font-extrabold">{t("donate.next")}</h2>
            <ol className="mt-3 space-y-2 text-start text-[14px]" style={{ color: "var(--muted)" }}>
              <li>1. {t("donate.next1")}</li>
              <li>2. {t("donate.next2")}</li>
              <li>3. {t("donate.next3")}</li>
            </ol>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to={`/verify/${donorId}`} className="btn-pill">{t("donate.viewCard")}</Link>
              <Link to="/" className="btn-secondary">
                {t("donate.home")}
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const info = [
    { icon: Stethoscope, t: t("donate.info1t"), d: t("donate.info1d") },
    { icon: CalendarCheck, t: t("donate.info2t"), d: t("donate.info2d") },
  ];

  const weightNum = Number(weightKg);

  return (
    <main>
      <PageBanner title={t("donate.title")} subtitle={t("donate.sub")} />

      <div className="mx-auto -mt-8 grid max-w-6xl gap-6 px-6 lg:grid-cols-[380px_1fr]">
        <div className="space-y-5">
          {info.map(({ icon: Icon, t: title, d }) => (
            <div key={title} className="card flex items-start gap-3.5 p-6">
              <Icon size={20} strokeWidth={1.9} className="mt-0.5 shrink-0 text-crimson" aria-hidden />
              <div>
                <h3 className="text-[15px] font-extrabold leading-snug">{title}</h3>
                <p className="mt-2 text-[13px] leading-6" style={{ color: "var(--muted)" }}>{d}</p>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={submit} className="card p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2.5 text-2xl font-extrabold">
              <HeartPulse className="text-crimson" size={24} aria-hidden /> {t("donate.details")}
            </h2>
            {!user && (
              <Link to="/auth?next=/donate" className="text-xs font-bold text-crimson hover:underline">
                {t("nav.login")}
              </Link>
            )}
          </div>

          {error && (
            <div className="mt-4 rounded-2xl border border-red-300 bg-red-50 p-3 text-sm font-semibold text-red-800">
              {error}
            </div>
          )}

          <div className="mt-6 grid gap-4 sm:grid-cols-[1fr_180px_100px]">
            <div>
              <label htmlFor="name" className="label">{t("donate.fullName")}</label>
              <input id="name" required className="field" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div>
              <label htmlFor="dob" className="label">{t("donate.dob")}</label>
              <input id="dob" type="date" required className="field" value={dob} onChange={(e) => setDob(e.target.value)} />
            </div>
            <div>
              <label htmlFor="age" className="label">{t("donate.age")}</label>
              <input id="age" readOnly className="field opacity-80" value={computedAge || ""} />
            </div>
          </div>

          <div className="mt-5">
            <span className="label">{t("donate.bloodGroup")}</span>
            <BloodGroupPicker value={group} onChange={setGroup} label={t("donate.bloodGroup")} />
          </div>

          {/* Height, Weight & Medical Conditions / Diseases */}
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="height" className="label">{t("donate.height")}</label>
              <input
                id="height"
                type="number"
                min={100}
                max={250}
                required
                className="field"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="weight" className="label">{t("donate.weight")}</label>
              <input
                id="weight"
                type="number"
                min={30}
                max={250}
                required
                className="field"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
              />
              {weightKg && weightNum < 50 && (
                <p className="mt-1 text-[11px] font-semibold text-amber-700">{t("donate.weightAdvisory")}</p>
              )}
            </div>
          </div>

          <div className="card-inset mt-5 p-4">
            <span className="label">{t("donate.diseases")}</span>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={selectNoneDiseases}
                className={`min-h-[38px] rounded-full border px-3.5 py-1.5 text-xs font-bold transition-[background-color,border-color,color,transform] active:scale-[0.97] ${
                  noDiseases ? "border-crimson bg-crimson text-white" : "hover:border-crimson"
                }`}
                style={noDiseases ? undefined : { borderColor: "var(--border)" }}
              >
                {t("donate.diseasesNone")}
              </button>
              {COMMON_CONDITIONS.map((cond) => {
                const active = selectedDiseases.includes(cond);
                return (
                  <button
                    key={cond}
                    type="button"
                    onClick={() => toggleCondition(cond)}
                    className={`min-h-[38px] rounded-full border px-3.5 py-1.5 text-xs font-bold transition-[background-color,border-color,color,transform] active:scale-[0.97] ${
                      active ? "border-crimson bg-crimson text-white" : "hover:border-crimson"
                    }`}
                    style={active ? undefined : { borderColor: "var(--border)" }}
                  >
                    {cond}
                  </button>
                );
              })}
            </div>
            <input
              id="diseases"
              aria-label={t("donate.diseases")}
              className="field mt-3"
              placeholder={t("donate.diseasesPh")}
              value={diseaseNotes}
              onChange={(e) => {
                setDiseaseNotes(e.target.value);
                if (e.target.value.trim()) setNoDiseases(false);
              }}
            />
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="gender" className="label flex justify-between">
                {t("donate.gender")}
                <span className="font-normal" style={{ color: "var(--muted)" }}>{t("donate.optional")}</span>
              </label>
              <select id="gender" className="field" value={gender} onChange={(e) => setGender(e.target.value as typeof gender)}>
                {(["female", "male", "other", "none"] as const).map((g) => (
                  <option key={g} value={g}>{t(`donate.genderOpts.${g}`)}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="email" className="label">{t("donate.email")}</label>
              <input id="email" type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label htmlFor="mobile" className="label">{t("donate.mobile")}</label>
              <div className="flex gap-2">
                <select aria-label="Country code" className="field !w-24 !px-2" value={countryCode} onChange={(e) => setCountryCode(e.target.value)}>
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>{c.code}</option>
                  ))}
                </select>
                <input id="mobile" type="tel" inputMode="tel" required className="field" placeholder={t("donate.mobilePh")} value={mobile} onChange={(e) => setMobile(e.target.value)} />
              </div>
            </div>
          </div>

          {/* Location & GPS Pinning */}
          <div className="card-inset mt-5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[13px] font-bold">
                <MapPin size={15} className="text-crimson" /> {t("donate.locationTitle")}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <input
                    aria-label="6-digit Indian PIN code"
                    placeholder="PIN (e.g. 560001)"
                    maxLength={6}
                    inputMode="numeric"
                    className="field !min-h-[38px] !w-36 !py-1 !text-xs tabular-nums"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  />
                  <button
                    type="button"
                    onClick={applyPincodeLookup}
                    disabled={pinBusy || pincode.length !== 6}
                    className="min-h-[38px] rounded-full border px-3 py-1 text-xs font-bold hover:border-crimson disabled:opacity-50"
                    style={{ borderColor: "var(--border-strong)" }}
                  >
                    {pinBusy ? "..." : "Fill by PIN"}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={detectLocation}
                  disabled={locating}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-crimson-soft px-3.5 py-1.5 text-xs font-bold text-crimson transition-[opacity,transform] hover:opacity-90 active:scale-[0.97]"
                >
                  <LocateFixed size={13} /> {locating ? t("common.loading") : t("donate.detectLocation")}
                </button>
              </div>
            </div>

            {locationMsg && (
              <p className="mt-2 text-xs font-semibold text-emerald-800">{locationMsg}</p>
            )}

            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="state" className="label">{t("donate.state")}</label>
                <input id="state" required className="field" value={stateName} onChange={(e) => setStateName(e.target.value)} />
              </div>
              <div>
                <label htmlFor="district" className="label">{t("donate.district")}</label>
                <input id="district" required className="field" value={district} onChange={(e) => setDistrict(e.target.value)} />
              </div>
              <div>
                <label htmlFor="city" className="label">{t("donate.city")}</label>
                <input id="city" required className="field" value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              <div>
                <label htmlFor="locationArea" className="label">{t("donate.locationArea")}</label>
                <input
                  id="locationArea"
                  required
                  className="field"
                  placeholder={t("donate.locationAreaPh")}
                  value={locationArea}
                  onChange={(e) => setLocationArea(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="avail" className="label">{t("donate.availability")}</label>
              <select id="avail" className="field" value={availability} onChange={(e) => setAvailability(e.target.value)}>
                <option value="AVAILABLE">{t("donate.availOpts.available")}</option>
                <option value="WEEKDAYS">{t("donate.availOpts.weekdays")}</option>
                <option value="WEEKENDS">{t("donate.availOpts.weekends")}</option>
                <option value="EMERGENCIES">{t("donate.availOpts.emergency")}</option>
                <option value="UNAVAILABLE">{t("donate.availOpts.unavailable")}</option>
              </select>
            </div>
            <div>
              <label htmlFor="last" className="label">{t("donate.lastDonation")}</label>
              <input id="last" type="date" className="field" value={lastDonationDate} onChange={(e) => setLastDonationDate(e.target.value)} />
            </div>
          </div>

          <div className="mt-5">
            <label htmlFor="history" className="label">{t("donate.history")}</label>
            <textarea id="history" rows={2} className="field" value={donationHistory} onChange={(e) => setDonationHistory(e.target.value)} />
          </div>

          <label className="mt-6 flex cursor-pointer items-start gap-3 text-[13px] leading-6">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-1 h-5 w-5 accent-[#C0161F]"
              required
            />
            {t("donate.consent")}
          </label>

          <button type="submit" disabled={!group || !consent || submitting} className="btn-pill mt-6 disabled:cursor-not-allowed disabled:opacity-50">
            <HeartPulse size={18} aria-hidden /> {submitting ? t("donate.submitting") : t("donate.submit")}
          </button>
        </form>
      </div>
    </main>
  );
}
