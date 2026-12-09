import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { MapPin, Search, ShieldCheck, LocateFixed } from "lucide-react";
import PageBanner from "../components/PageBanner";
import { apiFetch } from "../lib/api";
import { BLOOD_GROUPS, BloodGroup } from "../lib/blood";
import { useAuth } from "../context/AuthContext";
import { lookupApproximateIpLocation, lookupIndianPincode, reverseGeocodeCoords } from "../lib/locationApi";

function parseBloodGroup(raw: string | null): BloodGroup | "" {
  if (!raw) return "";
  const trimmed = raw.trim().toUpperCase();
  return BLOOD_GROUPS.includes(trimmed as BloodGroup) ? (trimmed as BloodGroup) : "";
}

interface DonorResult {
  id: string;
  donorCode: string;
  fullName: string;
  bloodGroup: string;
  state: string;
  district: string;
  city: string;
  availability: string;
  verified: boolean;
  distanceKm: number;
  maskedPhone: string;
  exactMatch: boolean;
  isDemo: boolean;
}

export default function FindDonors() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialGroup = parseBloodGroup(searchParams.get("group"));

  const [bloodGroup, setBloodGroup] = useState<BloodGroup | "">(initialGroup);
  const [state, setState] = useState("");
  const [district, setDistrict] = useState("");
  const [city, setCity] = useState("");
  const [availability, setAvailability] = useState("ALL");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locLabel, setLocLabel] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [locError, setLocError] = useState<string | null>(null);
  const [donors, setDonors] = useState<DonorResult[]>([]);
  const [disclaimer, setDisclaimer] = useState("");
  const [loading, setLoading] = useState(false);

  const search = async (overrideGroup?: BloodGroup | "", overrideCoords?: { lat: number; lng: number } | null) => {
    setLoading(true);
    const activeGroup = overrideGroup !== undefined ? overrideGroup : bloodGroup;
    const activeCoords = overrideCoords !== undefined ? overrideCoords : coords;
    const params = new URLSearchParams();
    if (activeGroup) params.set("bloodGroup", activeGroup);
    if (state) params.set("state", state);
    if (district) params.set("district", district);
    if (city) params.set("city", city);
    if (availability !== "ALL") params.set("availability", availability);
    if (verifiedOnly) params.set("verified", "true");
    if (activeCoords) {
      params.set("lat", String(activeCoords.lat));
      params.set("lng", String(activeCoords.lng));
    }
    try {
      const res = await apiFetch<{ donors: DonorResult[]; disclaimer: string }>(`/api/donors/search?${params}`);
      setDonors(res.donors);
      setDisclaimer(res.disclaimer);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const urlGroup = parseBloodGroup(searchParams.get("group"));
    setBloodGroup(urlGroup);
    search(urlGroup);
  }, [searchParams]);

  const detectLocation = () => {
    setLocError(null);
    if (!("geolocation" in navigator)) {
      setLocError("Geolocation is unavailable in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        let next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (pos.coords.accuracy > 1000) {
          const ipLoc = await lookupApproximateIpLocation().catch(() => null);
          if (ipLoc?.city) {
            next = { lat: ipLoc.lat, lng: ipLoc.lng };
          }
        }
        setCoords(next);
        search(undefined, next);
        const rev = await reverseGeocodeCoords(next.lat, next.lng).catch(() => null);
        if (rev) {
          const areaText = [rev.area, rev.city, rev.state].filter(Boolean).join(", ");
          if (areaText) setLocLabel(areaText);
        }
      },
      (err) => {
        setLocError(
          err.code === err.PERMISSION_DENIED
            ? "Location permission denied. Allow browser location or filter by State/District/City."
            : "Could not determine your GPS coordinates. Please filter by city."
        );
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  };

  const applyPinFilter = async () => {
    setLocError(null);
    if (!/^\d{6}$/.test(pin.trim())) {
      setLocError("Enter a valid 6-digit Indian PIN code.");
      return;
    }
    try {
      const res = await lookupIndianPincode(pin.trim());
      setState(res.state);
      setDistrict(res.district);
      setCity(res.city);
      const next = { lat: res.lat, lng: res.lng };
      setCoords(next);
      setLocLabel(`PIN ${res.pincode} (${res.area}, ${res.district})`);
      setLoading(true);
      const params = new URLSearchParams();
      if (bloodGroup) params.set("bloodGroup", bloodGroup);
      if (res.state) params.set("state", res.state);
      if (res.district) params.set("district", res.district);
      if (res.city) params.set("city", res.city);
      if (availability !== "ALL") params.set("availability", availability);
      if (verifiedOnly) params.set("verified", "true");
      params.set("lat", String(next.lat));
      params.set("lng", String(next.lng));
      const found = await apiFetch<{ donors: DonorResult[]; disclaimer: string }>(`/api/donors/search?${params}`);
      setDonors(found.donors);
      setDisclaimer(found.disclaimer);
    } catch (err) {
      setLocError((err as Error).message || "PIN lookup failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main>
      <PageBanner title={t("donors.title")} subtitle={t("donors.sub")} />

      <div className="mx-auto -mt-8 max-w-6xl space-y-6 px-5 sm:px-6">
        <div className="card p-5 sm:p-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <select className="field" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value as BloodGroup | "")}>
              <option value="">{t("common.allBloodGroups")}</option>
              {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
            <input className="field" placeholder={t("common.state")} value={state} onChange={(e) => setState(e.target.value)} />
            <input className="field" placeholder={t("common.district")} value={district} onChange={(e) => setDistrict(e.target.value)} />
            <input className="field" placeholder={t("common.city")} value={city} onChange={(e) => setCity(e.target.value)} />
            <select className="field" value={availability} onChange={(e) => setAvailability(e.target.value)}>
              <option value="ALL">{t("donors.anyAvail")}</option>
              <option value="AVAILABLE">{t("donate.availOpts.available")}</option>
              <option value="EMERGENCIES">{t("donate.availOpts.emergency")}</option>
              <option value="WEEKENDS">{t("donate.availOpts.weekends")}</option>
              <option value="WEEKDAYS">{t("donate.availOpts.weekdays")}</option>
            </select>
            <button onClick={() => search()} className="btn-pill">
              <Search size={16} /> {t("common.search")}
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex min-h-[36px] cursor-pointer items-center gap-2 font-semibold">
                <input type="checkbox" className="h-4 w-4 accent-[#C0161F]" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} />
                {t("donors.verifiedOnly")}
              </label>
              <button type="button" onClick={detectLocation} className="inline-flex min-h-[36px] items-center gap-1 font-bold text-crimson hover:underline">
                <LocateFixed size={14} /> {locLabel ? `Using GPS: ${locLabel}` : coords ? t("common.usingGps") : t("common.useLocation")}
              </button>
              <div className="flex items-center gap-1.5">
                <input
                  aria-label="6-digit Indian PIN code"
                  placeholder="PIN (e.g. 560001)"
                  maxLength={6}
                  inputMode="numeric"
                  className="field !min-h-[34px] !w-32 !py-1 !text-xs tabular-nums"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
                <button
                  type="button"
                  onClick={applyPinFilter}
                  disabled={pin.length !== 6}
                  className="min-h-[34px] rounded-full border px-3 py-1 text-xs font-bold hover:border-crimson disabled:opacity-50"
                  style={{ borderColor: "var(--border-strong)" }}
                >
                  Apply PIN
                </button>
              </div>
            </div>
            <Link to="/map" className="inline-flex min-h-[36px] items-center gap-1 font-bold text-crimson hover:underline">
              <MapPin size={14} /> {t("donors.viewMap")}
            </Link>
          </div>
          {locError && (
            <p className="mt-2 text-xs font-semibold text-amber-800 dark:text-amber-300">{locError}</p>
          )}
          {!user && (
            <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>
              Want to track requests or save donor contacts?{" "}
              <Link to={`/auth?next=${encodeURIComponent(bloodGroup ? `/donors?group=${bloodGroup}` : "/donors")}`} className="font-bold text-crimson hover:underline">
                {t("nav.login")}
              </Link>
            </p>
          )}
        </div>

        {disclaimer && (
          <p className="rounded-2xl border px-4 py-3 text-xs" style={{ borderColor: "var(--border)", background: "var(--brand-soft)" }}>
            {disclaimer}
          </p>
        )}

        {loading ? (
          <p className="py-8 text-center text-sm" style={{ color: "var(--muted)" }}>{t("donors.searching")}</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {donors.map((d) => (
              <div key={d.id} className="card flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="tabular-nums flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-crimson text-sm font-extrabold text-white">
                        {d.bloodGroup}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-extrabold">{d.fullName}</p>
                        <p className="truncate text-xs" style={{ color: "var(--muted)" }}>
                          <span className="tabular-nums">{d.donorCode}</span> · {d.city}, {d.district}
                        </p>
                      </div>
                    </div>
                    {d.verified && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                        <ShieldCheck size={12} /> {t("common.verified")}
                      </span>
                    )}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                    <span className="rounded-full bg-crimson-soft px-2.5 py-1 text-crimson">{d.availability}</span>
                    <span className="tabular-nums rounded-full border px-2.5 py-1" style={{ borderColor: "var(--border)" }}>
                      ~{d.distanceKm} {t("common.distance")}
                    </span>
                    <span className="tabular-nums rounded-full border px-2.5 py-1" style={{ borderColor: "var(--border)" }}>
                      {d.maskedPhone}
                    </span>
                  </div>
                </div>
                <Link to="/request" className="btn-secondary mt-4 !text-xs">
                  {t("donors.coordinate")}
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
