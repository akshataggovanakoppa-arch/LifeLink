import { Router } from "express";
import { asyncHandler, AppError } from "../middleware/error";
import { CITY_COORDS, resolveCityCoords } from "../config";

const router = Router();

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
const CACHE_TTL_MS = 15 * 60 * 1000;
const OSM_HEADERS = {
  Accept: "application/json",
  "User-Agent": "LifeLink-BloodConnect/1.0 (contact@lifelink.health)",
};

function getCached<T>(key: string): T | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    cache.delete(key);
    return null;
  }
  return hit.value as T;
}

function setCached<T>(key: string, value: T): T {
  if (cache.size > 400) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  return value;
}

async function fetchJson<T>(url: string, headers: Record<string, string> = OSM_HEADERS): Promise<T | null> {
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(2500) });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export interface PlaceSuggestion {
  label: string;
  city: string;
  district: string;
  state: string;
  pincode?: string;
  lat: number;
  lng: number;
  source: "photon" | "nominatim" | "local";
}

async function reverseGeocodeRaw(lat: number, lng: number) {
  const cacheKey = `rev:${lat.toFixed(4)},${lng.toFixed(4)}`;
  const cached = getCached<{
    lat: number;
    lng: number;
    state: string;
    district: string;
    city: string;
    area: string;
    pincode: string;
    displayName: string;
    source: string;
  }>(cacheKey);
  if (cached) return cached;

  const data = await fetchJson<{
    display_name?: string;
    address?: {
      suburb?: string;
      neighbourhood?: string;
      hamlet?: string;
      road?: string;
      city?: string;
      town?: string;
      village?: string;
      municipality?: string;
      city_district?: string;
      state_district?: string;
      county?: string;
      state?: string;
      postcode?: string;
    };
  }>(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1`);

  const addr = data?.address;
  const district = (addr?.state_district || addr?.county || "")
    .replace(/\s+district$/i, "")
    .replace(/\s+taluk(?:a)?$/i, "")
    .trim();
  const city = (
    addr?.city ||
    addr?.town ||
    addr?.municipality ||
    addr?.village ||
    addr?.city_district ||
    addr?.suburb ||
    district ||
    ""
  ).trim();
  const area = (addr?.suburb || addr?.neighbourhood || addr?.hamlet || addr?.road || city).trim();

  return setCached(cacheKey, {
    lat,
    lng,
    state: (addr?.state || "").trim(),
    district: district || city,
    city,
    area,
    pincode: addr?.postcode || "",
    displayName: data?.display_name || "",
    source: addr ? "nominatim" : "coords",
  });
}

// Public API 1 (from public-apis/public-apis): Nominatim OpenStreetMap Reverse Geocoding
router.get(
  "/reverse",
  asyncHandler(async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new AppError(400, "Valid latitude and longitude coordinates are required.");
    }
    const payload = await reverseGeocodeRaw(lat, lng);
    return res.json(payload);
  })
);

// Public API 2 (from public-apis/public-apis): Photon (Komoot OpenStreetMap) + Nominatim fallback
router.get(
  "/search",
  asyncHandler(async (req, res) => {
    const q = String(req.query.q || "").trim();
    if (q.length < 2) {
      return res.json({ results: [] });
    }

    const cacheKey = `search:${q.toLowerCase()}`;
    const cached = getCached<{ results: PlaceSuggestion[] }>(cacheKey);
    if (cached) return res.json(cached);

    const results: PlaceSuggestion[] = [];

    const [photon, nom] = await Promise.all([
      fetchJson<{
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: {
            name?: string;
            city?: string;
            town?: string;
            village?: string;
            county?: string;
            district?: string;
            state?: string;
            postcode?: string;
            countrycode?: string;
          };
        }>;
      }>(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&lat=20.5937&lon=78.9629`),
      fetchJson<
        Array<{
          display_name?: string;
          lat: string;
          lon: string;
          address?: {
            city?: string;
            town?: string;
            village?: string;
            state_district?: string;
            county?: string;
            state?: string;
            postcode?: string;
          };
        }>
      >(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&addressdetails=1&limit=5&q=${encodeURIComponent(
          q
        )}`
      ),
    ]);

    if (photon?.features?.length) {
      for (const f of photon.features) {
        const coords = f.geometry?.coordinates;
        const props = f.properties;
        if (!coords || !props) continue;
        const city = props.city || props.town || props.village || props.name || "";
        const district = (props.district || props.county || "").replace(/\s+district$/i, "");
        const state = props.state || "";
        const parts = [props.name, city && city !== props.name ? city : "", district, state].filter(Boolean);
        results.push({
          label: parts.join(", "),
          city,
          district: district || city,
          state,
          pincode: props.postcode,
          lat: Number(coords[1].toFixed(5)),
          lng: Number(coords[0].toFixed(5)),
          source: "photon",
        });
      }
    }

    if (results.length === 0 && nom?.length) {
      for (const item of nom) {
        const a = item.address;
        const city = a?.city || a?.town || a?.village || q;
        const district = (a?.state_district || a?.county || city).replace(/\s+district$/i, "");
        results.push({
          label: item.display_name || `${city}, ${district}`,
          city,
          district,
          state: a?.state || "",
          pincode: a?.postcode,
          lat: Number(Number(item.lat).toFixed(5)),
          lng: Number(Number(item.lon).toFixed(5)),
          source: "nominatim",
        });
      }
    }

    // Offline local Indian city fallback
    if (results.length === 0) {
      const lower = q.toLowerCase();
      for (const [key, coords] of Object.entries(CITY_COORDS)) {
        if (key.includes(lower)) {
          const proper = key.replace(/\b\w/g, (c) => c.toUpperCase());
          results.push({
            label: `${proper}, India`,
            city: proper,
            district: proper,
            state: "",
            lat: coords.lat,
            lng: coords.lng,
            source: "local",
          });
        }
      }
    }

    return res.json(setCached(cacheKey, { results: results.slice(0, 6) }));
  })
);

// Public API 3 (from public-apis/public-apis): Postal PIN Code (India) + Zippopotam.us + Nominatim coordinates
router.get(
  "/pincode/:pin",
  asyncHandler(async (req, res) => {
    const pin = String(req.params.pin || "").trim();
    if (!/^\d{6}$/.test(pin)) {
      throw new AppError(400, "Enter a valid 6-digit Indian PIN code.");
    }

    const cacheKey = `pin:${pin}`;
    const cached = getCached<Record<string, unknown>>(cacheKey);
    if (cached) return res.json(cached);

    const [postalRes, zipRes] = await Promise.all([
      fetchJson<
        Array<{
          Status?: string;
          PostOffice?: Array<{
            Name: string;
            District: string;
            State: string;
            Block?: string;
            Division?: string;
          }>;
        }>
      >(`https://api.postalpincode.in/pincode/${pin}`, { Accept: "application/json" }),
      fetchJson<{
        places?: Array<{
          "place name"?: string;
          state?: string;
          latitude?: string;
          longitude?: string;
        }>;
      }>(`https://api.zippopotam.us/IN/${pin}`, { Accept: "application/json" }),
    ]);

    const offices = postalRes?.[0]?.Status === "Success" ? postalRes[0].PostOffice || [] : [];
    const zipPlace = zipRes?.places?.[0];

    if (offices.length === 0 && !zipPlace) {
      throw new AppError(404, `No postal records found for PIN code ${pin}.`);
    }

    const firstOffice = offices[0];
    const state = firstOffice?.State || zipPlace?.state || "";
    const district = firstOffice?.District || "";
    const city =
      firstOffice?.Block && firstOffice.Block !== "NA"
        ? firstOffice.Block
        : district || zipPlace?.["place name"] || "";
    const area = firstOffice?.Name || zipPlace?.["place name"] || city;

    let lat = zipPlace?.latitude ? Number(zipPlace.latitude) : NaN;
    let lng = zipPlace?.longitude ? Number(zipPlace.longitude) : NaN;

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      const nom = await fetchJson<Array<{ lat: string; lon: string }>>(
        `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&postalcode=${pin}&limit=1`
      );
      if (nom?.[0]) {
        lat = Number(nom[0].lat);
        lng = Number(nom[0].lon);
      }
    }

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      const fallback = resolveCityCoords(city, undefined, undefined, district);
      lat = fallback.lat;
      lng = fallback.lng;
    }

    const payload = {
      pincode: pin,
      state,
      district,
      city,
      area,
      areas: offices.map((o) => o.Name).slice(0, 8),
      lat: Number(lat.toFixed(5)),
      lng: Number(lng.toFixed(5)),
      source: offices.length > 0 ? "postalpincode.in" : "zippopotam.us",
    };

    return res.json(setCached(cacheKey, payload));
  })
);

function extractPublicClientIp(req: import("express").Request): string {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  const candidate = fwd || req.ip || "";
  if (
    !candidate ||
    candidate === "::1" ||
    candidate.startsWith("127.") ||
    candidate.startsWith("10.") ||
    candidate.startsWith("192.168.") ||
    candidate.startsWith("::ffff:127.")
  ) {
    return "";
  }
  return candidate.replace(/^::ffff:/, "");
}

// Public API 4 (from public-apis/public-apis): ipwho.is + ipapi.co network geolocation enriched via Nominatim
router.get(
  "/ip",
  asyncHandler(async (req, res) => {
    const publicIp = extractPublicClientIp(req);
    const cacheKey = `ip:${publicIp || "self"}`;
    const cached = getCached<Record<string, unknown>>(cacheKey);
    if (cached) return res.json(cached);

    const ipWhoUrl = publicIp ? `https://ipwho.is/${encodeURIComponent(publicIp)}` : "https://ipwho.is/";
    const who = await fetchJson<{
      success?: boolean;
      city?: string;
      region?: string;
      country?: string;
      postal?: string;
      latitude?: number;
      longitude?: number;
    }>(ipWhoUrl, { Accept: "application/json" });

    if (who?.success !== false && Number.isFinite(who?.latitude) && Number.isFinite(who?.longitude)) {
      const lat = Number(Number(who!.latitude).toFixed(5));
      const lng = Number(Number(who!.longitude).toFixed(5));
      const rev = await reverseGeocodeRaw(lat, lng).catch(() => null);
      const payload = {
        city: who?.city || rev?.city || "Hubballi",
        district: rev?.district || who?.city || "Dharwad",
        state: who?.region || rev?.state || "Karnataka",
        country: who?.country || "India",
        pincode: who?.postal || rev?.pincode || "",
        lat,
        lng,
        approximate: true,
        source: "ipwho.is",
      };
      return res.json(setCached(cacheKey, payload));
    }

    const ipApiUrl = publicIp ? `https://ipapi.co/${encodeURIComponent(publicIp)}/json/` : "https://ipapi.co/json/";
    const ipData = await fetchJson<{
      city?: string;
      region?: string;
      country_name?: string;
      postal?: string;
      latitude?: number;
      longitude?: number;
    }>(ipApiUrl, { Accept: "application/json" });

    if (ipData && Number.isFinite(ipData.latitude) && Number.isFinite(ipData.longitude)) {
      const lat = Number(Number(ipData.latitude).toFixed(5));
      const lng = Number(Number(ipData.longitude).toFixed(5));
      const rev = await reverseGeocodeRaw(lat, lng).catch(() => null);
      const payload = {
        city: ipData.city || rev?.city || "Hubballi",
        district: rev?.district || ipData.city || "Dharwad",
        state: ipData.region || rev?.state || "Karnataka",
        country: ipData.country_name || "India",
        pincode: ipData.postal || rev?.pincode || "",
        lat,
        lng,
        approximate: true,
        source: "ipapi.co",
      };
      return res.json(setCached(cacheKey, payload));
    }

    return res.json({
      city: "Hubballi",
      district: "Dharwad",
      state: "Karnataka",
      country: "India",
      pincode: "580021",
      lat: 15.3647,
      lng: 75.124,
      approximate: true,
      source: "fallback",
    });
  })
);

export default router;
