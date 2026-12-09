import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useTranslation } from "react-i18next";
import { LocateFixed, MapPin, Navigation, Search } from "lucide-react";
import PageBanner from "../components/PageBanner";
import { apiFetch } from "../lib/api";
import { BLOOD_GROUPS, BloodGroup } from "../lib/blood";
import {
  PlaceSuggestion,
  lookupApproximateIpLocation,
  lookupIndianPincode,
  reverseGeocodeCoords,
  searchPlaces,
} from "../lib/locationApi";
import { loadPreferredLocation, savePreferredLocation } from "../lib/locationPrefs";

interface MapItem {
  id: string;
  layer: "DONOR" | "BLOOD_BANK" | "HOSPITAL";
  label: string;
  address?: string;
  city: string;
  district: string;
  verified: boolean;
  distanceKm: number;
  lat: number;
  lng: number;
  bloodGroup?: string;
  totalUnits?: number;
}

interface MapLayersResponse {
  donors: MapItem[];
  bloodBanks: MapItem[];
  hospitals: MapItem[];
}

const CITY_HUBS = [
  { label: "Hubballi", city: "Hubballi", district: "Dharwad", state: "Karnataka", lat: 15.3647, lng: 75.124 },
  { label: "Dharwad", city: "Dharwad", district: "Dharwad", state: "Karnataka", lat: 15.4589, lng: 75.0078 },
  { label: "Bengaluru", city: "Bengaluru", district: "Bengaluru Urban", state: "Karnataka", lat: 12.9716, lng: 77.5946 },
] as const;

export default function LiveMap() {
  const { t } = useTranslation();
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const userMarkerRef = useRef<L.CircleMarker | null>(null);
  const onPinSelectedRef = useRef<(lat: number, lng: number, labelPrefix?: string) => void>(() => {});

  const savedInit = loadPreferredLocation();
  const [data, setData] = useState<MapLayersResponse>({ donors: [], bloodBanks: [], hospitals: [] });
  const [showDonors, setShowDonors] = useState(true);
  const [showBanks, setShowBanks] = useState(true);
  const [showHospitals, setShowHospitals] = useState(true);
  const [bloodGroup, setBloodGroup] = useState<BloodGroup | "">("");
  const [city, setCity] = useState(savedInit?.city || "");
  const [district, setDistrict] = useState(savedInit?.district || "");
  const [stateName, setStateName] = useState(savedInit?.state || "");
  const [maxKm, setMaxKm] = useState<number>(savedInit ? 60 : 0);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: savedInit?.lat ?? 15.3647,
    lng: savedInit?.lng ?? 75.124,
  });
  const [locating, setLocating] = useState(false);
  const [locNotice, setLocNotice] = useState<{ type: "ok" | "warn" | "err"; text: string } | null>(null);
  const [placeQuery, setPlaceQuery] = useState(savedInit?.label || "");
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [placeBusy, setPlaceBusy] = useState(false);

  const loadMap = async (lat = coords.lat, lng = coords.lng, ignorePlaceFilters = false, overrideMaxKm?: number) => {
    const activeRadius = overrideMaxKm !== undefined ? overrideMaxKm : maxKm;
    const params = new URLSearchParams({ lat: String(lat), lng: String(lng) });
    if (bloodGroup) params.set("bloodGroup", bloodGroup);
    if (activeRadius > 0) params.set("maxKm", String(activeRadius));
    if (!ignorePlaceFilters) {
      if (city) params.set("city", city);
      if (district) params.set("district", district);
      if (stateName) params.set("state", stateName);
    }
    const res = await apiFetch<MapLayersResponse>(`/api/blood-banks/map-layers?${params}`);
    setData(res);
    return res;
  };

  const placePinOnMap = (lat: number, lng: number, tooltipText: string, zoomLevel?: number) => {
    const map = mapRef.current;
    if (!map) return;
    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng([lat, lng]).setTooltipContent(tooltipText);
    } else {
      const marker = L.circleMarker([lat, lng], {
        radius: 10,
        color: "#1D4ED8",
        fillColor: "#3B82F6",
        fillOpacity: 0.92,
        weight: 3,
      })
        .bindTooltip(tooltipText)
        .addTo(map);
      marker.on("click", (ev) => {
        L.DomEvent.stopPropagation(ev);
        const ll = marker.getLatLng();
        onPinSelectedRef.current(ll.lat, ll.lng, "Exact location applied from pin");
      });
      userMarkerRef.current = marker;
    }
    const targetZoom = zoomLevel ?? Math.max(map.getZoom(), 12);
    map.flyTo([lat, lng], targetZoom, { duration: 0.6 });
  };

  // Resolves any GPS or clicked map coordinate -> auto-fills Place, State, District, City -> optimizes & auto-applies nearby results.
  const applyExactCoordinates = async (
    rawLat: number,
    rawLng: number,
    opts?: {
      accuracyMeters?: number;
      zoomLevel?: number;
      statusPrefix?: string;
      optimizeRadiusKm?: number;
      preFilled?: { state?: string; district?: string; city?: string; area?: string; label?: string };
    }
  ) => {
    const lat = Number(rawLat.toFixed(5));
    const lng = Number(rawLng.toFixed(5));
    setCoords({ lat, lng });

    if (opts?.preFilled) {
      if (opts.preFilled.state !== undefined) setStateName(opts.preFilled.state);
      if (opts.preFilled.district !== undefined) setDistrict(opts.preFilled.district);
      if (opts.preFilled.city !== undefined) setCity(opts.preFilled.city);
      if (opts.preFilled.label !== undefined) setPlaceQuery(opts.preFilled.label);
    }

    placePinOnMap(lat, lng, `Pinned (${lat}, ${lng}) · Click to apply`, opts?.zoomLevel);

    const rev = opts?.preFilled ? null : await reverseGeocodeCoords(lat, lng).catch(() => null);
    const resolvedState = opts?.preFilled?.state ?? rev?.state ?? "";
    const resolvedDistrict = opts?.preFilled?.district ?? rev?.district ?? "";
    const resolvedCity = opts?.preFilled?.city ?? rev?.city ?? "";
    const resolvedArea = opts?.preFilled?.area ?? rev?.area ?? "";

    if (!opts?.preFilled) {
      if (resolvedState) setStateName(resolvedState);
      if (resolvedDistrict) setDistrict(resolvedDistrict);
      if (resolvedCity) setCity(resolvedCity);
      const summaryParts = [
        resolvedArea,
        resolvedCity && resolvedCity !== resolvedArea ? resolvedCity : "",
        resolvedDistrict,
        resolvedState,
      ].filter(Boolean);
      setPlaceQuery(summaryParts.join(", ") || `${lat}, ${lng}`);
    }

    const displayPlace =
      [resolvedArea, resolvedCity && resolvedCity !== resolvedArea ? resolvedCity : "", resolvedDistrict, resolvedState]
        .filter(Boolean)
        .join(", ") || `${lat}, ${lng}`;

    placePinOnMap(lat, lng, `${resolvedCity || displayPlace} (${lat}, ${lng}) — Click to apply`, opts?.zoomLevel);

    const nextRadius = opts?.optimizeRadiusKm !== undefined ? opts.optimizeRadiusKm : maxKm;
    if (opts?.optimizeRadiusKm !== undefined) setMaxKm(opts.optimizeRadiusKm);
    await loadMap(lat, lng, true, nextRadius);

    const acc = opts?.accuracyMeters;
    if (typeof acc === "number" && acc > 1500) {
      const accKm = (acc / 1000).toFixed(1);
      setLocNotice({
        type: "warn",
        text: `Windows browser estimated ~${accKm} km via Wi-Fi/ISP (${displayPlace}) because this PC has no hardware GPS. Pick your exact city or click anywhere on the map to pin it:`,
      });
    } else {
      if (resolvedCity) {
        savePreferredLocation({
          city: resolvedCity,
          district: resolvedDistrict,
          state: resolvedState,
          label: displayPlace,
          lat,
          lng,
        });
      }
      const accTag = typeof acc === "number" ? ` (±${Math.round(acc)} m)` : "";
      setLocNotice({
        type: "ok",
        text: `${opts?.statusPrefix || "Location applied & saved"}: ${displayPlace}${accTag} · Nearby blood banks, hospitals & donors sorted closest-first.`,
      });
    }
  };

  onPinSelectedRef.current = (lat, lng, labelPrefix) => {
    void applyExactCoordinates(lat, lng, {
      statusPrefix: labelPrefix || "Pinned location applied",
      optimizeRadiusKm: maxKm || 60,
    });
  };

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return;
    const map = L.map(mapEl.current).setView([coords.lat, coords.lng], 8);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    map.on("click", (e: L.LeafletMouseEvent) => {
      onPinSelectedRef.current(e.latlng.lat, e.latlng.lng, "Exact map point applied");
    });
    mapRef.current = map;
    const timer = window.setTimeout(() => map.invalidateSize(), 150);

    return () => {
      window.clearTimeout(timer);
      userMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (savedInit) {
      placePinOnMap(savedInit.lat, savedInit.lng, `${savedInit.city} (${savedInit.lat}, ${savedInit.lng})`, 12);
    }
    loadMap(coords.lat, coords.lng, true, maxKm);
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    const addCircleMarker = (item: MapItem, color: string) => {
      const marker = L.circleMarker([item.lat, item.lng], {
        radius: item.layer === "DONOR" ? 7 : 10,
        color,
        fillColor: color,
        fillOpacity: 0.75,
        weight: 2,
      });
      const navLink =
        item.layer !== "DONOR"
          ? `<br/><a href="https://www.google.com/maps/dir/?api=1&destination=${item.lat},${item.lng}" target="_blank" rel="noreferrer">${t("common.directions")} &rarr;</a>`
          : "";
      marker.bindPopup(
        `<strong>${item.label}</strong><br/>${item.city}, ${item.district} (~${item.distanceKm} ${t("common.distance")})${
          typeof item.totalUnits === "number" ? `<br/>${t("common.units")}: ${item.totalUnits}` : ""
        }${navLink}`
      );
      marker.addTo(group);
    };

    if (showDonors) data.donors.forEach((d) => addCircleMarker(d, "#C0161F"));
    if (showBanks) data.bloodBanks.forEach((b) => addCircleMarker(b, "#0F766E"));
    if (showHospitals) data.hospitals.forEach((h) => addCircleMarker(h, "#1D4ED8"));
  }, [data, showDonors, showBanks, showHospitals, t]);

  // Sample geolocation briefly via watchPosition to select the lowest-accuracy (most precise) reading on desktop/mobile.
  const detectLocation = () => {
    setLocNotice(null);
    if (!("geolocation" in navigator)) {
      setLocNotice({ type: "err", text: "Geolocation is not supported in this browser." });
      return;
    }
    setLocating(true);
    let bestPos: GeolocationPosition | null = null;
    let settled = false;

    const finish = async (pos: GeolocationPosition | null, err?: GeolocationPositionError) => {
      if (settled) return;
      settled = true;
      navigator.geolocation.clearWatch(watchId);
      window.clearTimeout(cutoffTimer);
      if (!pos) {
        setLocating(false);
        setLocNotice({
          type: "err",
          text:
            err?.code === 1
              ? "GPS access denied. Click your city below, search a 6-digit PIN, or click directly on the map."
              : "Could not read GPS coordinates. Click your city below or tap anywhere on the map.",
        });
        return;
      }
      try {
        const acc = pos.coords.accuracy;
        const saved = loadPreferredLocation();
        // Hardware GPS (mobile/Capacitor): accuracy <= 1000m uses exact browser coordinates directly.
        if (acc <= 1000) {
          await applyExactCoordinates(pos.coords.latitude, pos.coords.longitude, {
            accuracyMeters: acc,
            zoomLevel: 14,
            statusPrefix: "Exact GPS location applied",
            optimizeRadiusKm: 60,
          });
          return;
        }

        // Desktop/Brave Wi-Fi fallback (accuracy > 1000m often lands on ISP POP like Naganahalli):
        // Check saved location or live network IP geolocation (ipwho.is) first.
        if (saved) {
          placePinOnMap(saved.lat, saved.lng, `${saved.city} (${saved.lat}, ${saved.lng})`, 12);
          setCity(saved.city);
          setDistrict(saved.district);
          setStateName(saved.state);
          setPlaceQuery(saved.label);
          setCoords({ lat: saved.lat, lng: saved.lng });
          await loadMap(saved.lat, saved.lng, true, maxKm || 60);
          setLocNotice({
            type: "ok",
            text: `Using your confirmed ${saved.city}, ${saved.district} location (desktop browser GPS accuracy was ~${(
              acc / 1000
            ).toFixed(1)} km). Click anywhere on the map to adjust.`,
          });
          return;
        }

        const ipLoc = await lookupApproximateIpLocation().catch(() => null);
        if (ipLoc && ipLoc.city) {
          const distLabel = ipLoc.district || ipLoc.city;
          await applyExactCoordinates(ipLoc.lat, ipLoc.lng, {
            zoomLevel: 12,
            statusPrefix: "Detected your current city",
            optimizeRadiusKm: 60,
            preFilled: {
              state: ipLoc.state,
              district: distLabel,
              city: ipLoc.city,
              label: `${ipLoc.city}, ${distLabel}, ${ipLoc.state}`,
            },
          });
          return;
        }

        await applyExactCoordinates(pos.coords.latitude, pos.coords.longitude, {
          accuracyMeters: acc,
          zoomLevel: 11,
          statusPrefix: "Centered on estimated location",
          optimizeRadiusKm: 60,
        });
      } finally {
        setLocating(false);
      }
    };

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (!bestPos || pos.coords.accuracy < bestPos.coords.accuracy) {
          bestPos = pos;
        }
        if (pos.coords.accuracy <= 250) {
          void finish(pos);
        }
      },
      (err) => {
        if (bestPos) {
          void finish(bestPos);
        } else {
          void finish(null, err);
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );

    const cutoffTimer = window.setTimeout(() => {
      void finish(bestPos);
    }, 2200);
  };

  const selectCityHub = async (hub: (typeof CITY_HUBS)[number]) => {
    setSuggestions([]);
    await applyExactCoordinates(hub.lat, hub.lng, {
      zoomLevel: 12,
      statusPrefix: `Optimized for ${hub.city}`,
      optimizeRadiusKm: 60,
      preFilled: {
        state: hub.state,
        district: hub.district,
        city: hub.city,
        label: `${hub.city}, ${hub.district}, ${hub.state}`,
      },
    });
  };

  const useApproximateNetworkLocation = async () => {
    setLocating(true);
    setLocNotice(null);
    try {
      const ipLoc = await lookupApproximateIpLocation();
      await applyExactCoordinates(ipLoc.lat, ipLoc.lng, {
        zoomLevel: 11,
        statusPrefix: "Approximate network location",
        optimizeRadiusKm: 60,
        preFilled: {
          state: ipLoc.state,
          district: "",
          city: ipLoc.city,
          label: `${ipLoc.city}, ${ipLoc.state}`,
        },
      });
    } finally {
      setLocating(false);
    }
  };

  const handleApplyFilters = async () => {
    const res = await loadMap(coords.lat, coords.lng, false, maxKm);
    const nearest = res.bloodBanks[0] || res.hospitals[0] || res.donors[0];
    if (nearest && mapRef.current) {
      mapRef.current.flyTo([nearest.lat, nearest.lng], 12, { duration: 0.6 });
    }
  };

  const handlePlaceOrPinLookup = async () => {
    const trimmed = placeQuery.trim();
    if (!trimmed) return;
    setPlaceBusy(true);
    setLocNotice(null);
    try {
      if (/^\d{6}$/.test(trimmed)) {
        const pinData = await lookupIndianPincode(trimmed);
        setSuggestions([]);
        await applyExactCoordinates(pinData.lat, pinData.lng, {
          zoomLevel: 13,
          statusPrefix: `PIN ${pinData.pincode} applied`,
          optimizeRadiusKm: maxKm || 60,
          preFilled: {
            state: pinData.state,
            district: pinData.district,
            city: pinData.city,
            area: pinData.area,
            label: `${pinData.area}, ${pinData.city}, ${pinData.state}`,
          },
        });
      } else {
        const res = await searchPlaces(trimmed);
        setSuggestions(res.results);
        if (res.results.length === 1) {
          const only = res.results[0];
          setSuggestions([]);
          await applyExactCoordinates(only.lat, only.lng, {
            zoomLevel: 12,
            statusPrefix: "Location applied",
            optimizeRadiusKm: maxKm || 60,
            preFilled: {
              state: only.state,
              district: only.district,
              city: only.city,
              label: only.label,
            },
          });
        } else if (res.results.length === 0) {
          setLocNotice({ type: "err", text: `No place found for "${trimmed}". Try a 6-digit Indian PIN or city name.` });
        }
      }
    } catch (err) {
      setLocNotice({ type: "err", text: (err as Error).message || "Location lookup failed." });
    } finally {
      setPlaceBusy(false);
    }
  };

  const chooseSuggestion = async (s: PlaceSuggestion) => {
    setSuggestions([]);
    await applyExactCoordinates(s.lat, s.lng, {
      zoomLevel: 13,
      statusPrefix: "Selected place applied",
      optimizeRadiusKm: maxKm || 60,
      preFilled: {
        state: s.state,
        district: s.district,
        city: s.city,
        label: s.label,
      },
    });
  };

  const visibleList = [
    ...(showBanks ? data.bloodBanks : []),
    ...(showHospitals ? data.hospitals : []),
    ...(showDonors ? data.donors : []),
  ].sort((a, b) => a.distanceKm - b.distanceKm);

  return (
    <main>
      <PageBanner title={t("map.title")} subtitle={t("map.sub")} />

      <div className="mx-auto -mt-8 max-w-6xl space-y-5 px-6">
        <div className="card space-y-4 p-5">
          {/* Place / Indian 6-Digit PIN Quick Search + Quick Hub Snaps */}
          <div className="relative">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1">
                <MapPin size={15} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-crimson" aria-hidden />
                <input
                  type="text"
                  className="field !ps-10"
                  placeholder="Jump to city, town, or 6-digit Indian PIN (e.g., Hubballi or 580021)"
                  value={placeQuery}
                  onChange={(e) => setPlaceQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handlePlaceOrPinLookup();
                    }
                  }}
                />
              </div>
              <button
                type="button"
                onClick={handlePlaceOrPinLookup}
                disabled={placeBusy}
                className="btn-secondary !px-4 !text-xs"
              >
                <Search size={14} aria-hidden /> {placeBusy ? t("common.loading") : "Locate Place / PIN"}
              </button>
              <div className="flex flex-wrap items-center gap-1.5">
                {CITY_HUBS.map((hub) => {
                  const active = city.toLowerCase() === hub.city.toLowerCase();
                  return (
                    <button
                      key={hub.label}
                      type="button"
                      onClick={() => selectCityHub(hub)}
                      className={`min-h-[38px] rounded-full border px-3 py-1 text-xs font-bold transition-colors ${
                        active ? "border-crimson bg-crimson text-white" : "hover:border-crimson hover:bg-crimson-soft/50"
                      }`}
                      style={active ? undefined : { borderColor: "var(--border-strong)" }}
                    >
                      {hub.label}
                    </button>
                  );
                })}
              </div>
            </div>
            {suggestions.length > 0 && (
              <div
                className="card absolute start-0 top-12 z-30 w-full max-w-xl divide-y overflow-hidden p-1"
                style={{ borderColor: "var(--border-strong)" }}
              >
                {suggestions.map((s, idx) => (
                  <button
                    key={`${s.label}-${idx}`}
                    type="button"
                    onClick={() => chooseSuggestion(s)}
                    className="flex w-full items-center justify-between gap-2 rounded-[12px] px-3 py-2 text-start text-xs hover:bg-crimson-soft/60"
                  >
                    <span className="truncate font-semibold">{s.label}</span>
                    <span className="shrink-0 text-[10px] font-bold uppercase text-crimson">{s.source}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <select className="field" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value as BloodGroup | "")}>
              <option value="">{t("common.allBloodGroups")}</option>
              {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
            <input className="field" placeholder={t("common.state")} value={stateName} onChange={(e) => setStateName(e.target.value)} />
            <input className="field" placeholder={t("common.district")} value={district} onChange={(e) => setDistrict(e.target.value)} />
            <input className="field" placeholder={t("common.city")} value={city} onChange={(e) => setCity(e.target.value)} />
            <select
              aria-label="Search radius"
              className="field"
              value={maxKm}
              onChange={(e) => {
                const nextR = Number(e.target.value);
                setMaxKm(nextR);
                void loadMap(coords.lat, coords.lng, true, nextR);
              }}
            >
              <option value={0}>All Distances</option>
              <option value={25}>Within 25 km</option>
              <option value={60}>Within 60 km</option>
              <option value={150}>Within 150 km</option>
            </select>
            <button onClick={handleApplyFilters} className="btn-pill !py-2.5">
              <Search size={16} /> {t("common.applyFilters")}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-bold">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={showDonors} onChange={(e) => setShowDonors(e.target.checked)} className="accent-[#C0161F]" />
                <span className="inline-block h-3 w-3 rounded-full bg-[#C0161F]" /> {t("map.layerDonors")} ({data.donors.length})
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={showBanks} onChange={(e) => setShowBanks(e.target.checked)} className="accent-[#0F766E]" />
                <span className="inline-block h-3 w-3 rounded-full bg-[#0F766E]" /> {t("map.layerBanks")} ({data.bloodBanks.length})
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={showHospitals} onChange={(e) => setShowHospitals(e.target.checked)} className="accent-[#1D4ED8]" />
                <span className="inline-block h-3 w-3 rounded-full bg-[#1D4ED8]" /> {t("map.layerHospitals")} ({data.hospitals.length})
              </label>
            </div>
            <button
              type="button"
              onClick={detectLocation}
              disabled={locating}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-crimson-soft px-3.5 py-1 font-bold text-crimson transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              <LocateFixed size={14} aria-hidden /> {locating ? t("common.loading") : t("common.useLocation")}
            </button>
          </div>

          <p className="text-[11px] font-medium" style={{ color: "var(--muted)" }}>
            Tip: Click anywhere on the map, click your blue pin, or choose Hubballi / Dharwad / Bengaluru to auto-fill State, District &amp; City and optimize nearby results.
          </p>

          {locNotice && (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-[12px] px-3 py-2 text-xs font-semibold tabular-nums ${
                locNotice.type === "ok"
                  ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                  : "bg-amber-500/15 text-amber-900 dark:text-amber-300"
              }`}
            >
              <span>{locNotice.text}</span>
              <div className="flex flex-wrap items-center gap-2">
                {locNotice.type === "warn" &&
                  CITY_HUBS.map((hub) => (
                    <button
                      key={`warn-${hub.label}`}
                      type="button"
                      onClick={() => selectCityHub(hub)}
                      className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-extrabold text-crimson shadow-sm hover:bg-white dark:bg-black/30"
                    >
                      {hub.label}
                    </button>
                  ))}
                {locNotice.type === "err" && (
                  <button
                    type="button"
                    onClick={useApproximateNetworkLocation}
                    className="font-extrabold text-crimson underline"
                  >
                    Use Approximate Network Location
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <div className="card relative z-0 isolate overflow-hidden p-2">
            <div ref={mapEl} className="z-0 h-[440px] w-full cursor-crosshair overflow-hidden rounded-[22px]" />
          </div>

          <div className="card max-h-[460px] overflow-y-auto p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold">{t("map.nearby")} ({visibleList.length})</h2>
              {maxKm > 0 && (
                <span className="rounded-full bg-crimson-soft px-2.5 py-0.5 text-[10px] font-extrabold text-crimson tabular-nums">
                  &le; {maxKm} km
                </span>
              )}
            </div>
            <ul className="mt-3 space-y-2.5 text-xs">
              {visibleList.map((item) => (
                <li key={`${item.layer}-${item.id}`} className="rounded-2xl border p-3" style={{ borderColor: "var(--border)" }}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase text-crimson">{item.layer.replace("_", " ")}</span>
                      <p className="font-bold">{item.label}</p>
                      <p className="tabular-nums" style={{ color: "var(--muted)" }}>
                        {item.city}, {item.district} · ~{item.distanceKm} {t("common.distance")}
                      </p>
                    </div>
                    {item.layer !== "DONOR" && (
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${item.lat},${item.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-crimson-soft px-2.5 py-1 font-bold text-crimson"
                      >
                        <Navigation size={12} /> {t("map.go")}
                      </a>
                    )}
                  </div>
                </li>
              ))}
              {visibleList.length === 0 && (
                <li className="rounded-2xl border p-4 text-center" style={{ borderColor: "var(--border)", color: "var(--muted)" }}>
                  No sources match the active radius/filters. Select <strong>Within 150 km</strong> or <strong>All Distances</strong>.
                </li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </main>
  );
}
