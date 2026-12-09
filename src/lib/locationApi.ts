import { apiFetch } from "./api";

export interface ReverseGeocodeResult {
  lat: number;
  lng: number;
  state: string;
  district: string;
  city: string;
  area: string;
  pincode: string;
  displayName: string;
  source: string;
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

export interface PincodeLookupResult {
  pincode: string;
  state: string;
  district: string;
  city: string;
  area: string;
  areas: string[];
  lat: number;
  lng: number;
  source: string;
}

export interface IpLocationResult {
  city: string;
  district?: string;
  state: string;
  country: string;
  pincode?: string;
  lat: number;
  lng: number;
  approximate: boolean;
  source: string;
}

export function reverseGeocodeCoords(lat: number, lng: number) {
  return apiFetch<ReverseGeocodeResult>(`/api/location/reverse?lat=${lat}&lng=${lng}`);
}

export function searchPlaces(query: string) {
  return apiFetch<{ results: PlaceSuggestion[] }>(`/api/location/search?q=${encodeURIComponent(query)}`);
}

export function lookupIndianPincode(pin: string) {
  return apiFetch<PincodeLookupResult>(`/api/location/pincode/${encodeURIComponent(pin.trim())}`);
}

export function lookupApproximateIpLocation() {
  return apiFetch<IpLocationResult>("/api/location/ip");
}
