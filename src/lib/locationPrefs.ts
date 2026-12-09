export interface SavedUserLocation {
  city: string;
  district: string;
  state: string;
  label: string;
  lat: number;
  lng: number;
}

const KEY = "lifelink.preferredLocation.v1";

export function loadPreferredLocation(): SavedUserLocation | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedUserLocation>;
    if (typeof parsed.lat === "number" && typeof parsed.lng === "number" && parsed.city) {
      return parsed as SavedUserLocation;
    }
    return null;
  } catch {
    return null;
  }
}

export function savePreferredLocation(loc: SavedUserLocation) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(loc));
  } catch {
    /* ignore storage limits */
  }
}
